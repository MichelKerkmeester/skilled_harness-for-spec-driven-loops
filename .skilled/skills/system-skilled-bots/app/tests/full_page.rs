// ───────────────────────────────────────────────────────────────────
// MODULE: Full Page Tests
// ───────────────────────────────────────────────────────────────────

//! The conversation as the whole page: every view opens by its key and by its slash command, the
//! bots list opens over a half-written draft and gives it back, another bot's question names
//! itself in the footer and moves nothing, a long status stands whole in the list, the marks of
//! done, failed and waiting differ at both colour tiers, a long draft leaves the conversation in
//! sight, a click on take back lands on its drawn row, a held or doubled Enter on the composer
//! sends once and queues nothing, a click that slips acts nowhere, and a resize keeps the draft.

mod common;
#[path = "chat/support.rs"]
mod support;

use ratatui::backend::TestBackend;
use ratatui::Terminal;

use bots_tui::components::sidebar::{list_lead, LIST_MARK_COLUMNS};
use bots_tui::ids::{BotId, ItemId, Surface};
use bots_tui::keys::{Action, Key};
use bots_tui::model::{MessageEntry, Role, TimelineEntry, TimelinePayload};
use bots_tui::screens;
use bots_tui::screens::buttons::{button_at, buttons};
use bots_tui::state::{Button, ChatMode, Effect, Msg, Payload, Read, Size, State};
use bots_tui::style::look::{Look, Tier};
use bots_tui::style::metrics::composer_max_rows;
use bots_tui::style::sheet::SHEET;
use bots_tui::update::update;
use bots_tui::Options;

use support::{base, draw_frame, inbox_items, land, land_chat, now, status_fixture};

/// The read refusal that holds the composer, so no typed line can fix it and a letter on the page
/// is not text.
const HELD_READ: &str = "bots: chat --transcript --json exited 4: {\"version\":1,\"reason\":\"bot-unknown\",\"class\":null,\"detail\":\"hello\"}";

/// The page at one size: the fixtures landed, the shown bot's questions taken off the inbox and
/// its transcript read, so the conversation draws whole.
fn page_state(cols: u16, rows: u16) -> State {
    let mut state = base(cols, rows);
    state.inbox.rows.retain(|item| item.bot_id != "hello");
    land_chat(&mut state, "chat-transcript.json");
    state
}

/// A question too long for the question screen at every size the cases draw, so the card takes
/// the window instead and the page draws its footer hints to click there.
fn long_question() -> String {
    "Should the nightly report keep its seven small tables, or move every number into one wide chart that readers can sort by team and week? "
        .repeat(25)
        .trim_end()
        .to_string()
}

/// The question page at one size: the one waiting question left on the page opened with its
/// folded text, on a question long enough that the screen cannot hold it, so the card takes the
/// window.
fn question_page_state(cols: u16, rows: u16) -> State {
    let mut state = page_state(cols, rows);
    state.mouse = true;
    for item in &mut state.inbox.rows {
        if item.bot_id == "digest" {
            item.question = long_question();
        }
    }
    update(&mut state, Msg::Key(Key::Ctrl('n')));
    update(&mut state, Msg::Key(Key::Ctrl('o')));
    state
}

/// Types one slash command in the menu and presses Enter, as the loop does. The menu opens with
/// its own key because `/` is text while a draft holds words.
fn run_slash(state: &mut State, words: &str) {
    update(state, Msg::Key(Key::Ctrl('p')));
    assert!(state.palette.is_some(), "the menu opens for {words:?}");
    for c in words.chars() {
        update(state, Msg::Key(Key::Char(c)));
    }
    update(state, Msg::Key(Key::Enter));
    assert!(state.palette.is_none(), "the menu closes after {words:?}");
}

/// One view of the page in the table below: the key that opens it, the slash command that opens
/// the same, the state that says it is open, and the words only its frame draws. `key` is None
/// where no key opens the view from this page, and `action` is what a key row would have to
/// bind. `slash_only` says the view opens by its slash command alone, no key row binding its
/// action anywhere.
struct View {
    name: &'static str,
    key: Option<Key>,
    slash: &'static str,
    action: Action,
    open: fn(&State) -> bool,
    word: &'static str,
    /// A word of the view's own body, where the view draws more than its frame.
    body_word: Option<&'static str>,
    /// Whether the view opens by its slash command alone, with no key row for its action.
    slash_only: bool,
}

/// Every view of the page opens by its key and by its slash command, and draws a word only it
/// draws. A view with only one of the two ways is a fault and says so here, not silently.
#[test]
fn every_view_opens_by_key_and_by_slash_command() {
    let views = [
        View {
            name: "bots list",
            key: Some(Key::Alt('s')),
            slash: "bots",
            action: Action::ToggleBotsList,
            open: |state| state.list_open,
            word: "Needs you  ",
            body_word: None,
            slash_only: false,
        },
        View {
            name: "health",
            key: Some(Key::Alt('e')),
            slash: "health",
            action: Action::OpenHealth,
            open: |state| state.health.is_some(),
            word: "Waits for your answer",
            body_word: None,
            slash_only: false,
        },
        View {
            name: "help",
            key: Some(Key::Char('?')),
            slash: "help",
            action: Action::OpenHelp,
            open: |state| state.help.is_some(),
            word: "All keys here",
            body_word: None,
            slash_only: false,
        },
        View {
            name: "steps",
            key: Some(Key::Ctrl('t')),
            slash: "steps",
            action: Action::OpenLive,
            open: |state| state.live.is_some(),
            word: "Reading the steps.",
            body_word: None,
            slash_only: false,
        },
        View {
            name: "permissions",
            key: None,
            slash: "permissions",
            action: Action::OpenPermissions,
            open: |state| state.permissions.is_some(),
            word: "A permission skips a question",
            body_word: None,
            slash_only: false,
        },
        View {
            name: "fields",
            key: Some(Key::Char('d')),
            slash: "fields",
            action: Action::OpenDetail,
            open: |state| state.chat_detail,
            word: "default bot",
            body_word: None,
            slash_only: false,
        },
        View {
            name: "waiting questions",
            key: Some(Key::Ctrl('n')),
            slash: "answer",
            action: Action::NextNeedsYou,
            open: |state| state.overlay.is_some(),
            word: "digest asks",
            body_word: None,
            slash_only: false,
        },
        View {
            name: "viewer",
            // The transcript opens by its slash command only: no key row binds OpenViewer, and
            // the chord that once opened it toggles a tool output now.
            key: None,
            slash: "transcript",
            action: Action::OpenViewer,
            open: |state| state.viewer.is_some(),
            word: "Esc close",
            // The viewer reads the whole transcript full screen, so a turn of it must draw.
            body_word: Some("what changed on main"),
            slash_only: true,
        },
    ];
    let mut faults: Vec<String> = Vec::new();
    for view in &views {
        // A view with no key opens only by its slash command: the key table must say so, unless
        // the table declares the view slash-only, as it does the transcript.
        let bound = bots_tui::keys::rows().any(|row| row.action == view.action);
        if view.key.is_none() && !view.slash_only && !bound {
            faults.push(format!(
                "{}: no key row binds {:?}; only the menu entry /{} opens it",
                view.name, view.action, view.slash
            ));
        }
        // A view declared slash-only must stay so: no key row may bind its action.
        if view.slash_only && bound {
            faults.push(format!(
                "{}: a key row binds {:?} though the table says /{} alone opens it",
                view.name, view.action, view.slash
            ));
        }
        for (cols, rows) in [(120u16, 40u16), (80, 24)] {
            for way in ["key", "slash"] {
                let mut state = page_state(cols, rows);
                match (way, view.key) {
                    ("key", Some(key)) => {
                        if view.name == "fields" {
                            // A letter on the page is text, so the fields open by their key only
                            // where no message can be typed: the composer held by a refused read.
                            state.chat.error = Some(HELD_READ.to_string());
                        }
                        update(&mut state, Msg::Key(key));
                    }
                    ("key", None) => {
                        // A slash-only view opens by no key: the chord that once opened the
                        // transcript toggles a tool output now and must not open it.
                        if view.slash_only {
                            update(&mut state, Msg::Key(Key::Ctrl('o')));
                            if (view.open)(&state) {
                                faults.push(format!(
                                    "{}: {cols}x{rows}: Ctrl+O opened it though only /{} may",
                                    view.name, view.slash
                                ));
                            }
                        }
                        continue;
                    }
                    _ => run_slash(&mut state, view.slash),
                }
                if !(view.open)(&state) {
                    faults.push(format!(
                        "{}: {cols}x{rows}: the {way} way did not open it",
                        view.name
                    ));
                    continue;
                }
                let drawn = draw_frame(&state, cols, rows).join("\n");
                if !drawn.contains(view.word) {
                    faults.push(format!(
                        "{}: {cols}x{rows}: the {way} way opens it but no {:?} draws:\n{drawn}",
                        view.name, view.word
                    ));
                }
                if let Some(word) = view.body_word {
                    if !drawn.contains(word) {
                        faults.push(format!(
                            "{}: {cols}x{rows}: the {way} way opens it but its body draws no {word:?}:\n{drawn}",
                            view.name
                        ));
                    }
                }
            }
        }
    }
    assert!(
        faults.is_empty(),
        "views that do not open both ways or do not draw their own words:\n{}",
        faults.join("\n")
    );
}

/// The bots list opens over a half-written draft by Alt+S and by /bots, and Esc gives the draft,
/// the caret, the scroll and the typing mode back unchanged.
#[test]
fn the_list_opens_both_ways_over_a_draft_and_gives_it_back() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        for way in ["key", "slash"] {
            let mut state = page_state(cols, rows);
            update(&mut state, Msg::Key(Key::Enter));
            for c in "half a thought".chars() {
                update(&mut state, Msg::Key(Key::Char(c)));
            }
            // A scrolled window, so the scroll has a value that could be lost.
            state.chat_view.scroll_from_bottom = 2;
            let draft = state.chat_view.draft.clone();
            let caret = state.chat_view.caret;
            let mode = state.chat_view.mode;
            let scroll = state.chat_view.scroll_from_bottom;
            let zone = state.zone;
            match way {
                "key" => {
                    update(&mut state, Msg::Key(Key::Alt('s')));
                }
                _ => {
                    update(&mut state, Msg::Key(Key::Ctrl('p')));
                    assert!(state.palette.is_some(), "{cols}x{rows}: the menu opens");
                    // The menu keeps the half-written draft while it stands.
                    assert_eq!(
                        state.chat_view.draft, draft,
                        "{cols}x{rows}: the menu took the draft"
                    );
                    for c in "bots".chars() {
                        update(&mut state, Msg::Key(Key::Char(c)));
                    }
                    update(&mut state, Msg::Key(Key::Enter));
                    assert!(state.palette.is_none(), "{cols}x{rows}: the menu closes");
                }
            }
            assert!(
                state.list_open,
                "{cols}x{rows}: the {way} way did not open the list"
            );
            assert_eq!(
                state.chat_view.draft, draft,
                "{cols}x{rows}: the open list took the draft"
            );
            update(&mut state, Msg::Key(Key::Esc));
            assert!(
                !state.list_open,
                "{cols}x{rows}: Esc did not close the list"
            );
            assert_eq!(
                state.chat_view.draft, draft,
                "{cols}x{rows}: the draft changed"
            );
            assert_eq!(
                state.chat_view.caret, caret,
                "{cols}x{rows}: the caret moved"
            );
            assert_eq!(
                state.chat_view.mode, mode,
                "{cols}x{rows}: the mode changed"
            );
            assert_eq!(
                state.chat_view.scroll_from_bottom, scroll,
                "{cols}x{rows}: the scroll moved"
            );
            assert_eq!(state.zone, zone, "{cols}x{rows}: the zone changed");
        }
    }
}

/// A list that leaves the page rows to read draws over the lower part only: a rule above it and one
/// under it, the page's own rows unchanged above and the page's two footer rows under it. Only the
/// list's own rows take a click there, and Esc draws the page as it was.
#[test]
fn a_short_list_stands_over_the_lower_part_of_the_page() {
    use bots_tui::screens::bot_panel::{hit_at, list_place};

    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let mut state = page_state(cols, rows);
        state.mouse = true;
        // Nobody else waits, so the footer draws no cue that leaves it when the list opens.
        state.inbox.rows.retain(|item| item.bot_id != "digest");
        let page = draw_frame(&state, cols, rows);
        update(&mut state, Msg::Key(Key::Alt('s')));
        let place = list_place(&state);
        let listed = draw_frame(&state, cols, rows);
        let joined = listed.join("\n");
        let (top, end) = (
            usize::from(place.outer.y),
            usize::from(place.outer.bottom()),
        );
        assert!(top >= 3, "{cols}x{rows}: no page stays in view:\n{joined}");
        assert_eq!(end, usize::from(rows) - 2, "{cols}x{rows}:\n{joined}");
        assert_eq!(listed[..top], page[..top], "{cols}x{rows}: the page moved");
        assert_eq!(
            listed[end..],
            page[end..],
            "{cols}x{rows}: the footer moved"
        );
        for rule in [top, end - 1] {
            assert_eq!(
                listed[rule].trim_end(),
                "\u{2500}".repeat(usize::from(cols)),
                "{cols}x{rows}: row {rule} is no rule:\n{joined}"
            );
        }
        assert!(
            listed[top + 1].starts_with(" Bots "),
            "{cols}x{rows}:\n{joined}"
        );
        assert!(
            listed[end - 2].contains("Esc close"),
            "{cols}x{rows}:\n{joined}"
        );
        for row in (0..=place.outer.y).chain(place.outer.bottom() - 1..rows) {
            assert_eq!(hit_at(&state, row), None, "{cols}x{rows}: row {row}");
            let before = state.clone();
            let effects = update(&mut state, Msg::Click { column: 6, row });
            assert!(effects.is_empty(), "{cols}x{rows}: a click on row {row}");
            assert_eq!(state, before, "{cols}x{rows}: a click on row {row}");
        }
        update(&mut state, Msg::Key(Key::Esc));
        assert_eq!(
            draw_frame(&state, cols, rows),
            page,
            "{cols}x{rows}: Esc did not give the page back"
        );
    }
}

/// The page keeps three rows above the list or none: one terminal row fewer than that takes, and
/// the list draws from the first row to the last without a rule, so it loses no row to the page.
#[test]
fn a_list_that_leaves_no_page_takes_the_whole_terminal() {
    use bots_tui::screens::bot_panel::list_place;

    let mut state = page_state(80, 60);
    update(&mut state, Msg::Key(Key::Alt('s')));
    // Three page rows, the list between its two rules and the two footer rows.
    let least = list_place(&state).outer.height + 5;
    update(
        &mut state,
        Msg::Resize {
            cols: 80,
            rows: least,
        },
    );
    assert_eq!(list_place(&state).outer.y, 3);
    update(
        &mut state,
        Msg::Resize {
            cols: 80,
            rows: least - 1,
        },
    );
    let place = list_place(&state);
    assert_eq!(place.outer, place.rows);
    assert_eq!((place.rows.y, place.rows.height), (0, least - 1));
    let drawn = draw_frame(&state, 80, least - 1);
    assert!(drawn[0].starts_with(" Bots "), "{}", drawn.join("\n"));
    assert!(state.list_open, "a resize closed the list");
}

/// A question of another bot lands while a draft is half written: the footer names that bot with
/// /bots and its Option key, and the draft, caret, mode, zone and shown bot do not move. While
/// the list is open the cue is not drawn.
#[test]
fn another_bots_question_shows_in_the_footer_and_moves_nothing() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let mut state = page_state(cols, rows);
        // Nobody else waits yet.
        state.inbox.rows.retain(|item| item.bot_id != "digest");
        update(&mut state, Msg::Key(Key::Enter));
        for c in "half a thought".chars() {
            update(&mut state, Msg::Key(Key::Char(c)));
        }
        let before = draw_frame(&state, cols, rows);
        assert!(
            !before.iter().any(|row| row.contains("/bots or")),
            "{cols}x{rows}: a cue draws before any other bot waits:\n{}",
            before.join("\n")
        );
        let draft = state.chat_view.draft.clone();
        let caret = state.chat_view.caret;
        let mode = state.chat_view.mode;
        let zone = state.zone;
        let bot = state.chat_view.bot.clone();
        // The question of another bot lands, as the next read brings it.
        land(&mut state, Surface::Inbox, Payload::Inbox(inbox_items()));
        let after = draw_frame(&state, cols, rows);
        let line = after
            .iter()
            .find(|row| row.contains("/bots or"))
            .unwrap_or_else(|| {
                panic!(
                    "{cols}x{rows}: no footer line names the waiting bot:\n{}",
                    after.join("\n")
                )
            });
        assert!(
            line.contains("digest"),
            "{cols}x{rows}: the cue names no bot: {line:?}"
        );
        assert!(
            line.contains("needs you"),
            "{cols}x{rows}: the cue says no need: {line:?}"
        );
        assert!(
            line.contains("Option+N"),
            "{cols}x{rows}: the cue names no Option key: {line:?}"
        );
        assert_eq!(
            state.chat_view.draft, draft,
            "{cols}x{rows}: the draft changed"
        );
        assert_eq!(
            state.chat_view.caret, caret,
            "{cols}x{rows}: the caret moved"
        );
        assert_eq!(
            state.chat_view.mode, mode,
            "{cols}x{rows}: the mode changed"
        );
        assert_eq!(state.zone, zone, "{cols}x{rows}: the zone changed");
        assert_eq!(
            state.chat_view.bot, bot,
            "{cols}x{rows}: the shown bot changed"
        );
        // The open list names every bot that waits, so the footer draws no cue beside it.
        update(&mut state, Msg::Key(Key::Alt('s')));
        assert!(state.list_open, "{cols}x{rows}: the list did not open");
        let listed = draw_frame(&state, cols, rows);
        assert!(
            !listed.iter().any(|row| row.contains("/bots or")),
            "{cols}x{rows}: the cue draws while the list is open:\n{}",
            listed.join("\n")
        );
    }
}

/// A waiting bot whose question is long, a finished bot whose last reply opens with a long
/// sentence and a failed bot with a long reason: the list wraps each whole on the rows under
/// the bot's own row, the main rows keep the name, the status word and the age with no
/// ellipsis, every word stands on the screen, and the footer cue is not drawn while the list
/// is open.
#[test]
fn a_long_status_stands_whole_in_the_list() {
    const LONG: &str = "Which channel should the nightly report go to when the primary channel is down and the secondary channel has also failed?";
    /// The opening sentence of a finished bot's last reply, long enough to wrap at both sizes.
    const REPLY: &str = "The nightly report found the primary channel down and sent the summary to the secondary channel instead of waiting.";
    /// The reason a failed bot's last run ended with, long enough to wrap at both sizes.
    const REASON: &str = "The run could not write the summary because the disk filled up while the report was rendering and every retry hit the same wall.";
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let mut state = page_state(cols, rows);
        for item in state.inbox.rows.iter_mut() {
            if item.bot_id == "digest" {
                item.question = LONG.to_string();
            }
        }
        // A finished bot whose last reply opens with a long sentence: archive's last run ended
        // done, and its held timeline holds the reply that run wrote. The failed bot's last run
        // ends with a long reason.
        let mut reply_run = String::new();
        for row in state.status.rows.rows.iter_mut() {
            match row.bot_id.as_str() {
                "archive" => {
                    if let Some(run) = row.last_run.as_mut() {
                        run.exit_reason = Some("done".to_string());
                        run.exit_class = None;
                        reply_run = run.run_id.clone().unwrap_or_default();
                    }
                }
                "nightly-report" => {
                    if let Some(run) = row.last_run.as_mut() {
                        run.exit_reason = Some(REASON.to_string());
                    }
                }
                _ => {}
            }
        }
        state.timelines.generation += 1;
        let generation = state.timelines.generation;
        update(
            &mut state,
            Msg::Shown {
                bot: BotId("archive".to_string()),
                generation,
                outcome: Ok(Read {
                    payload: Payload::Timeline(TimelinePayload {
                        version: 1,
                        bot_id: "archive".to_string(),
                        transcript: "ok".to_string(),
                        runs: "ok".to_string(),
                        items: "ok".to_string(),
                        truncated: false,
                        entries: vec![TimelineEntry::Message(MessageEntry {
                            id: "m1".to_string(),
                            at: "2026-11-25T20:20:00.000Z".to_string(),
                            role: Role::Bot,
                            by: "bot".to_string(),
                            text: REPLY.to_string(),
                            run_id: Some(reply_run),
                        })],
                    }),
                    warning: None,
                }),
            },
        );
        update(&mut state, Msg::Key(Key::Alt('s')));
        assert!(state.list_open, "{cols}x{rows}: the list did not open");
        let drawn = draw_frame(&state, cols, rows);
        let joined = drawn.join("\n");
        // The bot's own row stands with its name, its status words and its age.
        let main = drawn
            .iter()
            .find(|row| row.contains("digest") && row.contains("Needs you"))
            .unwrap_or_else(|| panic!("{cols}x{rows}: no row holds the waiting bot:\n{joined}"));
        assert!(
            !main.contains('…') && !main.contains("..."),
            "{cols}x{rows}: the bot's row is cut: {main:?}"
        );
        // The question wraps to rows of its own and every word of it stands.
        let question_rows: Vec<&String> = drawn
            .iter()
            .filter(|row| {
                row.contains("channel") || row.contains("secondary") || row.contains("failed?")
            })
            .collect();
        assert!(
            question_rows.len() > 1,
            "{cols}x{rows}: the long question does not wrap to several rows:\n{joined}"
        );
        for row in &drawn {
            assert!(
                !row.contains('…') && !row.contains("..."),
                "{cols}x{rows}: a row cuts the status with an ellipsis: {row:?}"
            );
        }
        for word in [
            "Which",
            "channel",
            "nightly",
            "primary",
            "secondary",
            "failed?",
        ] {
            assert!(
                joined.contains(word),
                "{cols}x{rows}: the word {word:?} of the question is not drawn:\n{joined}"
            );
        }
        // The finished bot's main row keeps its name, the status word and the age, without the
        // reply; the reply wraps on the rows under the bot, whole.
        let finished = drawn
            .iter()
            .find(|row| row.contains("archive") && row.contains("Done"))
            .unwrap_or_else(|| panic!("{cols}x{rows}: no row holds the finished bot:\n{joined}"));
        assert!(finished.contains("1h"), "{cols}x{rows}: {finished:?}");
        assert!(
            !finished.contains("instead"),
            "{cols}x{rows}: the reply stands on the main row: {finished:?}"
        );
        assert!(
            drawn
                .iter()
                .any(|row| row.contains("instead") && !row.contains("archive")),
            "{cols}x{rows}: the reply wraps to no row under the bot:\n{joined}"
        );
        // The failed bot's main row keeps its name, the status word and the age, without the
        // reason; the reason wraps on the rows under the bot, whole.
        let failed = drawn
            .iter()
            .find(|row| row.contains("nightly-report") && row.contains("Run failed"))
            .unwrap_or_else(|| panic!("{cols}x{rows}: no row holds the failed bot:\n{joined}"));
        assert!(failed.contains("4m"), "{cols}x{rows}: {failed:?}");
        assert!(
            !failed.contains("disk"),
            "{cols}x{rows}: the reason stands on the main row: {failed:?}"
        );
        assert!(
            drawn
                .iter()
                .any(|row| row.contains("disk") && !row.contains("nightly-report")),
            "{cols}x{rows}: the reason wraps to no row under the bot:\n{joined}"
        );
        // Every word of both texts stands on the screen.
        for word in REPLY.split_whitespace().chain(REASON.split_whitespace()) {
            assert!(
                joined.contains(word),
                "{cols}x{rows}: the word {word:?} is not drawn:\n{joined}"
            );
        }
        // The footer cue is not drawn while the list is open.
        assert!(
            !joined.contains("/bots or"),
            "{cols}x{rows}: the cue draws while the list is open:\n{joined}"
        );
    }
}

/// A done, a failed and a waiting bot stand in one list, drawn at 256 colours and at 16: the
/// mark cell of each bot's row carries a different glyph and a different colour at both tiers,
/// so the three states never read as one.
#[test]
fn done_failed_and_waiting_differ_with_256_and_16_colours() {
    // Three bots: archive done (a benign exit), nightly-report failed, digest waiting.
    let mut status = status_fixture();
    status.rows.retain(|row| {
        row.kind == "bot" && ["archive", "digest", "nightly-report"].contains(&row.bot_id.as_str())
    });
    for row in status.rows.iter_mut() {
        if row.bot_id == "archive" {
            if let Some(run) = row.last_run.as_mut() {
                run.exit_reason = Some("success".to_string());
                run.exit_class = None;
            }
        }
    }
    let mut state = State {
        size: Size { cols: 80, rows: 24 },
        now: now(),
        ..State::default()
    };
    land(&mut state, Surface::Status, Payload::Status(status));
    land(&mut state, Surface::Inbox, Payload::Inbox(inbox_items()));
    state.chat_view.bot = Some(BotId("digest".to_string()));
    update(&mut state, Msg::Key(Key::Alt('s')));
    assert!(state.list_open, "the list did not open");
    for tier in [Tier::C256, Tier::C16] {
        let options = Options {
            tier,
            ..Options::default()
        };
        let mut terminal =
            Terminal::new(TestBackend::new(80, 24)).expect("the test terminal opens");
        terminal
            .draw(|frame| screens::draw(frame, &state, &options))
            .expect("the frame draws");
        let buffer = terminal.backend().buffer();
        let drawn: Vec<String> = (0..24)
            .map(|y| (0..80).map(|x| buffer[(x, y)].symbol()).collect())
            .collect();
        // The state mark stands in the mark columns of each bot's own row.
        let column =
            u16::try_from(list_lead(80) + LIST_MARK_COLUMNS - 2).expect("the mark column fits");
        let mut marks: Vec<(&str, String, ratatui::style::Color)> = Vec::new();
        for bot in ["archive", "digest", "nightly-report"] {
            let at = drawn
                .iter()
                .position(|row| row.contains(bot))
                .unwrap_or_else(|| panic!("{tier:?}: no row holds {bot}:\n{}", drawn.join("\n")));
            let cell = &buffer[(column, at as u16)];
            marks.push((bot, cell.symbol().to_string(), cell.fg));
        }
        // The glyphs differ pairwise, and so do the colours they draw in.
        for (index, (bot, glyph, colour)) in marks.iter().enumerate() {
            for (other, other_glyph, other_colour) in marks.iter().skip(index + 1) {
                assert_ne!(
                    glyph, other_glyph,
                    "{tier:?}: {bot} and {other} draw the same mark {glyph:?}"
                );
                assert_ne!(
                    colour, other_colour,
                    "{tier:?}: {bot} and {other} draw the same colour {colour:?}"
                );
            }
        }
    }
}

/// A draft of twenty lines grows the input to 30 percent of the terminal rows, twelve at 40 and
/// seven at 24, the caret's row is among them, and the transcript keeps its rows above the input.
#[test]
fn a_long_draft_leaves_the_conversation_in_sight() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        for caret_line in [1usize, 20] {
            let mut state = page_state(cols, rows);
            state.chat_view.mode = ChatMode::Typing;
            state.chat_view.draft = (1..=20)
                .map(|n| format!("line {n}"))
                .collect::<Vec<_>>()
                .join("\n");
            // The caret at the first cell of the given draft line.
            let mut caret = 0usize;
            for (at, part) in state.chat_view.draft.split('\n').enumerate() {
                if at == caret_line - 1 {
                    break;
                }
                caret += part.chars().count() + 1;
            }
            state.chat_view.caret = caret;
            let mut terminal =
                Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
            terminal
                .draw(|frame| screens::draw(frame, &state, &Options::default()))
                .expect("the frame draws");
            let backend = terminal.backend();
            let buffer = backend.buffer();
            let drawn: Vec<String> = (0..rows)
                .map(|y| (0..cols).map(|x| buffer[(x, y)].symbol()).collect())
                .collect();
            // The composer's own rows of the draft draw, 30 percent of the terminal rows.
            let draft_rows = drawn.iter().filter(|row| row.contains("line ")).count();
            assert_eq!(
                draft_rows,
                composer_max_rows(rows),
                "{cols}x{rows}: {draft_rows} draft rows draw, {} may:\n{}",
                composer_max_rows(rows),
                drawn.join("\n")
            );
            // The caret's row is among them.
            assert!(
                backend.cursor_visible(),
                "{cols}x{rows}: caret on line {caret_line}: the caret is hidden"
            );
            let position = backend.cursor_position();
            let row: String = (0..cols)
                .map(|x| buffer[(x, position.y)].symbol())
                .collect();
            assert!(
                row.trim_end().ends_with(&format!("line {caret_line}")),
                "{cols}x{rows}: caret on line {caret_line}: the cursor row reads {row:?}"
            );
            // The transcript keeps its rows above the input.
            let transcript_at = drawn
                .iter()
                .position(|row| row.contains("Three merges"))
                .unwrap_or_else(|| {
                    panic!(
                        "{cols}x{rows}: no transcript row draws above the input:\n{}",
                        drawn.join("\n")
                    )
                });
            let input_at = drawn
                .iter()
                .position(|row| row.contains("line "))
                .expect("a draft row draws");
            assert!(
                transcript_at < input_at,
                "{cols}x{rows}: the transcript stands below the input:\n{}",
                drawn.join("\n")
            );
        }
    }
}

/// A page with an answer whose run still waits draws its way back in words; the button list names
/// the TakeBack button on exactly the row and the cells those words stand in.
#[test]
fn a_click_on_take_back_lands_on_its_drawn_row() {
    // One answered question on the shown bot's timeline, answered by the operator a moment ago.
    let item = serde_json::json!({
        "at": "2026-11-25T21:12:04.000Z", "kind": "item", "itemKind": null, "id": "d",
        "state": "answered",
        "question": "Delete last year's build folders?",
        "asks": "approval", "asked": "Delete last year's build folders?",
        "args": {"command": "rm -r dist/2025-*"},
        "expiresAt": "2026-11-26T01:00:00.000Z",
        "answer": {"text": "approve", "by": "sam", "scope": "once", "surface": "terminal",
            "answeredAt": "2026-11-25T21:14:04.000Z"}
    });
    let entry: TimelineEntry = serde_json::from_value(item).expect("an answered item parses");
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let mut state = page_state(cols, rows);
        state.timelines.generation += 1;
        let generation = state.timelines.generation;
        update(
            &mut state,
            Msg::Shown {
                bot: BotId("hello".to_string()),
                generation,
                outcome: Ok(Read {
                    payload: Payload::Timeline(TimelinePayload {
                        version: 1,
                        bot_id: "hello".to_string(),
                        transcript: "ok".to_string(),
                        runs: "ok".to_string(),
                        items: "ok".to_string(),
                        truncated: false,
                        entries: vec![entry.clone()],
                    }),
                    warning: None,
                }),
            },
        );
        state.timelines.operator = Some("sam".to_string());
        // The run the answer waits for has not started, so the way back stands.
        for row in state.status.rows.rows.iter_mut() {
            if row.bot_id == "hello" {
                row.resume_pending = true;
            }
        }
        state.mouse = true;
        assert!(
            state.take_back_offer().is_some(),
            "{cols}x{rows}: no answer can be taken back"
        );
        let drawn = draw_frame(&state, cols, rows);
        // The drawn words of the way back.
        let (at, row) = drawn
            .iter()
            .enumerate()
            .find(|(_, row)| row.contains("Take back"))
            .unwrap_or_else(|| {
                panic!(
                    "{cols}x{rows}: no row draws the way back:\n{}",
                    drawn.join("\n")
                )
            });
        let cells: Vec<char> = row.chars().collect();
        // The button list names the TakeBack button on exactly that row and those cells.
        let found: Vec<(Button, ratatui::layout::Rect)> = buttons(&state)
            .into_iter()
            .filter(|(button, _)| matches!(button, Button::TakeBack(_)))
            .collect();
        assert_eq!(
            found.len(),
            1,
            "{cols}x{rows}: expected one TakeBack button, found {}",
            found.len()
        );
        let (button, rect) = &found[0];
        let Button::TakeBack(id) = button else {
            unreachable!()
        };
        assert_eq!(
            id,
            &ItemId("d".to_string()),
            "{cols}x{rows}: the button names another item"
        );
        assert_eq!(
            rect.y as usize, at,
            "{cols}x{rows}: the button stands on row {}, the words on row {at}",
            rect.y
        );
        let under: String = (rect.x..rect.x + rect.width)
            .map(|x| cells.get(x as usize).copied().unwrap_or(' '))
            .collect();
        assert!(
            under.contains("Take back"),
            "{cols}x{rows}: the cells under the button read {under:?}, not the drawn words"
        );
        // No cell outside the button carries the words, and the phrase starts at its first cell.
        let outside: String = cells
            .iter()
            .enumerate()
            .filter(|(x, _)| *x < rect.x as usize || *x >= (rect.x + rect.width) as usize)
            .map(|(_, c)| c)
            .collect();
        assert!(
            !outside.contains("Take back"),
            "{cols}x{rows}: the words stand outside the button's cells: {outside:?}"
        );
        if rect.x > 0 {
            assert_eq!(
                cells.get(rect.x as usize - 1),
                Some(&' '),
                "{cols}x{rows}: the words begin before the button's first cell"
            );
        }
        // A click on the first cell of the words lands on the button.
        assert_eq!(
            button_at(&state, rect.x, rect.y),
            Some(button.clone()),
            "{cols}x{rows}: a click on the words lands on nothing"
        );
    }
}

/// Types a half-written draft on the shown bot's page, so the message box holds the keys.
fn typing_draft(state: &mut State, words: &str) {
    update(state, Msg::Key(Key::Enter));
    for c in words.chars() {
        update(state, Msg::Key(Key::Char(c)));
    }
    assert_eq!(
        state.chat_view.mode,
        ChatMode::Typing,
        "the message box does not hold the keys"
    );
    assert_eq!(state.chat_view.draft, words);
}

/// Says a whole frame has drawn since the last key, which is what clears the `Enter` guard:
/// the loop drops the guard once a frame has shown what `Enter` does now.
fn drew_a_frame(state: &mut State) {
    state.footer_unseen = false;
}

/// An `Enter` that lands in the same frame as the key closing a layer over a half-written
/// draft sends nothing and keeps the draft: the frame still on the screen showed the layer,
/// so the `Enter` was meant for it and not for the page underneath. Once a whole frame has
/// drawn, the same `Enter` sends.
#[test]
fn an_enter_with_the_closing_key_in_one_frame_sends_nothing_until_a_frame_is_drawn() {
    // Each way a layer closes back onto the typing page: the list by Esc, by Tab and by
    // Alt+S, the menu by Esc, and the permissions page by Esc.
    let ways: [(&str, Key, Key); 5] = [
        ("the list by Esc", Key::Alt('s'), Key::Esc),
        ("the list by Tab", Key::Alt('s'), Key::Tab),
        ("the list by Alt+S", Key::Alt('s'), Key::Alt('s')),
        ("the menu by Esc", Key::Ctrl('p'), Key::Esc),
        ("the permissions page by Esc", Key::Alt('p'), Key::Esc),
    ];
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        for (name, open, close) in ways {
            let mut state = page_state(cols, rows);
            typing_draft(&mut state, "half a thought");
            update(&mut state, Msg::Key(open));
            // A whole frame draws between the open and the close, so only the close can be
            // what the `Enter` below waits on.
            drew_a_frame(&mut state);
            update(&mut state, Msg::Key(close));
            assert_eq!(
                state.chat_view.mode,
                ChatMode::Typing,
                "{cols}x{rows} {name} changed the mode"
            );
            let effects = update(&mut state, Msg::Key(Key::Enter));
            assert!(
                !effects.iter().any(|effect| matches!(
                    effect,
                    Effect::ChatSend { .. } | Effect::ChatSendTo { .. }
                )),
                "{cols}x{rows} {name}: the Enter sent the draft: {effects:?}"
            );
            assert!(
                state.chat_view.sending.is_none(),
                "{cols}x{rows} {name}: a send started"
            );
            assert!(
                state.chat_view.queued.is_none(),
                "{cols}x{rows} {name}: a line queued"
            );
            assert_eq!(
                state.chat_view.draft, "half a thought",
                "{cols}x{rows} {name}: the draft moved"
            );
            // Once a whole frame has drawn, the same `Enter` sends the draft.
            drew_a_frame(&mut state);
            let effects = update(&mut state, Msg::Key(Key::Enter));
            assert!(
                effects
                    .iter()
                    .any(|effect| matches!(effect, Effect::ChatSend { .. })),
                "{cols}x{rows} {name}: the Enter after a drawn frame did not send: {effects:?}"
            );
        }
    }
}

/// An `Enter` that lands in the same frame as the key opening the list over a half-written
/// draft acts on nothing: the frame still on the screen showed the message box, where the
/// `Enter` meant a send, so it drops until a whole frame has drawn and shown the list.
#[test]
fn an_enter_with_the_opening_key_in_one_frame_acts_on_nothing() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let mut state = page_state(cols, rows);
        typing_draft(&mut state, "half a thought");
        update(&mut state, Msg::Key(Key::Alt('s')));
        assert!(state.list_open, "{cols}x{rows}: the list did not open");
        let effects = update(&mut state, Msg::Key(Key::Enter));
        assert!(
            state.list_open,
            "{cols}x{rows}: the Enter left the list and opened a bot's page"
        );
        assert!(
            !effects.iter().any(|effect| matches!(
                effect,
                Effect::ChatSend { .. } | Effect::ChatSendTo { .. }
            )),
            "{cols}x{rows}: the Enter sent the draft: {effects:?}"
        );
        assert_eq!(
            state.chat_view.draft, "half a thought",
            "{cols}x{rows}: the draft moved"
        );
        // Once a whole frame has drawn, the same `Enter` opens the picked bot's page, as the
        // list's own key row labels it.
        drew_a_frame(&mut state);
        update(&mut state, Msg::Key(Key::Enter));
        assert!(
            !state.list_open,
            "{cols}x{rows}: the Enter after a drawn frame did not open the page"
        );
    }
}

/// A line held during a send waits for the same frame: an `Enter` that lands in the same
/// frame as the key closing the list over the typing page queues nothing, and once a whole
/// frame has drawn the same `Enter` queues the line.
#[test]
fn a_queued_line_waits_for_a_frame_after_the_list_closes() {
    let mut state = page_state(80, 24);
    typing_draft(&mut state, "first line");
    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert!(
        effects
            .iter()
            .any(|effect| matches!(effect, Effect::ChatSend { .. })),
        "the first line did not send: {effects:?}"
    );
    assert!(state.chat_view.sending.is_some(), "no send is out");
    // A second line typed while the first send is out.
    for c in "second line".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    assert_eq!(state.chat_view.draft, "second line");
    update(&mut state, Msg::Key(Key::Alt('s')));
    assert!(state.list_open, "the list did not open during the send");
    // A whole frame draws between the open and the close, so only the close guards.
    drew_a_frame(&mut state);
    update(&mut state, Msg::Key(Key::Esc));
    assert!(!state.list_open, "Esc did not close the list");
    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert!(
        state.chat_view.queued.is_none(),
        "the Enter queued the line in the same frame as the close: {effects:?}"
    );
    assert_eq!(state.chat_view.draft, "second line", "the draft moved");
    // Once a whole frame has drawn, the same `Enter` queues the line.
    drew_a_frame(&mut state);
    update(&mut state, Msg::Key(Key::Enter));
    assert_eq!(
        state
            .chat_view
            .queued
            .as_ref()
            .map(|queued| queued.text.as_str()),
        Some("second line"),
        "the Enter after a drawn frame did not queue the line"
    );
}

/// Walking the list over a page whose message box holds the keys is a preview: no tab opens
/// for a bot the walk passes, and the draft stays on the page it was written on, with its
/// typing mode.
#[test]
fn walking_the_list_over_a_typing_page_opens_no_tab_and_keeps_the_draft() {
    let mut state = page_state(80, 24);
    typing_draft(&mut state, "half a thought");
    let tabs_before = state.tabs.open.clone();
    let shown = state.chat_view.bot.clone();
    update(&mut state, Msg::Key(Key::Alt('s')));
    assert!(state.list_open, "the list did not open");
    update(&mut state, Msg::Key(Key::Down));
    assert_ne!(
        state.chat_view.bot, shown,
        "the first step did not move to another bot"
    );
    for step in 2..=3 {
        update(&mut state, Msg::Key(Key::Down));
        assert!(state.list_open, "step {step}: the walk closed the list");
        assert_eq!(
            state.tabs.open, tabs_before,
            "step {step}: the walk opened a tab for a bot passed"
        );
    }
    // The draft survives the walk: on the page it was written on, kept for its bot, or
    // back on the page if the walk returned to it.
    let kept = state
        .tabs
        .pages
        .iter()
        .find(|(bot, _)| bot.0 == "hello")
        .map(|(_, page)| (page.draft.as_str(), page.mode));
    let live = (state.chat_view.draft.as_str(), state.chat_view.mode);
    assert!(
        kept == Some(("half a thought", ChatMode::Typing))
            || live == ("half a thought", ChatMode::Typing),
        "the draft was lost: kept {kept:?}, live {live:?}"
    );
}

/// A click that closes a layer guards the page as a key does: the `Enter` pressed before the page
/// stood on the screen again sends nothing.
#[test]
fn an_enter_right_after_a_click_closed_the_menu_sends_nothing() {
    let mut state = page_state(120, 40);
    state.mouse = true;
    typing_draft(&mut state, "half a thought");
    update(&mut state, Msg::Key(Key::Ctrl('p')));
    drew_a_frame(&mut state);
    let panel = bots_tui::layout::palette::menu_panel(&state).expect("the menu draws a panel");
    assert!(panel.y > 0, "no row stands above the menu");
    let (column, row) = (panel.x, panel.y - 1);
    update(&mut state, Msg::Click { column, row });
    assert!(
        state.palette.is_none(),
        "the click beside the menu left it open"
    );
    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert!(effects.is_empty(), "the Enter acted: {effects:?}");
    assert_eq!(state.chat_view.draft, "half a thought");
    drew_a_frame(&mut state);
    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert!(
        effects
            .iter()
            .any(|effect| matches!(effect, Effect::ChatSend { .. })),
        "the Enter after a drawn frame did not send: {effects:?}"
    );
}

/// The texts of the sends among the effects, to the bot's own conversation or to a named one.
fn sent_texts(effects: &[Effect]) -> Vec<String> {
    effects
        .iter()
        .filter_map(|effect| match effect {
            Effect::ChatSend { text, .. } | Effect::ChatSendTo { text, .. } => Some(text.clone()),
            _ => None,
        })
        .collect()
}

/// A held Enter on the composer sends the draft once and queues nothing: the first press sends
/// the whole line, and every press after it finds an empty draft behind a send that is out, so
/// it sends nothing and holds no queued line.
#[test]
fn a_held_enter_on_the_composer_sends_once_and_queues_nothing() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let mut state = page_state(cols, rows);
        typing_draft(&mut state, "half a thought");
        let mut sent = Vec::new();
        for _ in 0..5 {
            drew_a_frame(&mut state);
            let effects = update(&mut state, Msg::Key(Key::Enter));
            sent.extend(sent_texts(&effects));
            assert!(
                state.chat_view.queued.is_none(),
                "{cols}x{rows}: a held Enter queued a line"
            );
        }
        assert_eq!(
            sent,
            vec!["half a thought".to_string()],
            "{cols}x{rows}: a held Enter sent {sent:?}"
        );
        assert_eq!(
            state
                .chat_view
                .sending
                .as_ref()
                .map(|sending| sending.text.as_str()),
            Some("half a thought"),
            "{cols}x{rows}: the one send does not hold the whole draft"
        );
        assert_eq!(
            state.chat_view.draft, "",
            "{cols}x{rows}: the draft did not leave with the send"
        );
        assert_eq!(
            state.chat_view.mode,
            ChatMode::Typing,
            "{cols}x{rows}: a held Enter moved the mode"
        );
    }
}

/// A double Enter on the composer sends the draft once and queues nothing, whether the two
/// presses land in one frame or a whole frame draws between them: the second press finds an
/// empty draft behind a send that is out.
#[test]
fn a_double_enter_on_the_composer_sends_once_and_queues_nothing() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        for frame_between in [false, true] {
            let mut state = page_state(cols, rows);
            typing_draft(&mut state, "half a thought");
            let mut effects = update(&mut state, Msg::Key(Key::Enter));
            if frame_between {
                drew_a_frame(&mut state);
            }
            effects.extend(update(&mut state, Msg::Key(Key::Enter)));
            let sent = sent_texts(&effects);
            assert_eq!(
                sent,
                vec!["half a thought".to_string()],
                "{cols}x{rows} frame_between={frame_between}: a double Enter sent {sent:?}"
            );
            assert!(
                state.chat_view.queued.is_none(),
                "{cols}x{rows} frame_between={frame_between}: the second Enter queued a line"
            );
            assert_eq!(
                state.chat_view.sending.as_ref().map(|sending| sending.text.as_str()),
                Some("half a thought"),
                "{cols}x{rows} frame_between={frame_between}: the send does not hold the whole draft"
            );
            assert_eq!(
                state.chat_view.draft, "",
                "{cols}x{rows} frame_between={frame_between}: the draft did not leave"
            );
        }
    }
}

/// A drawn word cell of the transcript and a cell of the composer's input row: the two cells a
/// hand that shakes moves between while the button is held.
fn page_cells(state: &State) -> ((u16, u16), (u16, u16)) {
    let area = bots_tui::layout::frame::body_rect(state);
    let look = Look::new(&SHEET, Tier::C256, false, false);
    let frame = bots_tui::selection::frame(state);
    let mut transcript = None;
    let mut composer = None;
    for row in area.y..area.bottom() {
        for column in area.x..area.right() {
            let symbol = frame[(column, row)].symbol();
            // An empty input holds no word, so its prompt stands for the input row.
            let word = !symbol.trim().is_empty() && symbol.chars().all(char::is_alphanumeric);
            if !word && symbol != "\u{276f}" {
                continue;
            }
            let on_composer =
                bots_tui::screens::bot_page::composer_index_at(state, &look, area, column, row)
                    .is_some();
            if on_composer {
                composer = composer.or(Some((column, row)));
            } else if word && button_at(state, column, row).is_none() {
                transcript = transcript.or(Some((column, row)));
            }
        }
    }
    (
        transcript.expect("a drawn word of the transcript"),
        composer.expect("a cell of the composer's input row"),
    )
}

/// A click that slips on the page acts nowhere. A press on a transcript row that is let go on
/// the composer's input row focuses nothing, moves no caret and selects nothing, at rest and
/// while a draft holds the keys. A press on a footer hint that is let go after a key pressed
/// with the other hand moved the hints under the pointer runs no key: a release acts only on
/// what the press armed, named by what it does and never by where it stands.
#[test]
fn a_click_that_slips_on_the_page_acts_nowhere() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        // A transcript row, at rest and while a draft holds the keys.
        for typing in [false, true] {
            let mut state = page_state(cols, rows);
            state.mouse = true;
            if typing {
                typing_draft(&mut state, "half a thought");
            }
            let (transcript, composer) = page_cells(&state);
            assert!(
                transcript.1 < composer.1,
                "{cols}x{rows}: the transcript cell does not stand above the composer"
            );
            let mode = state.chat_view.mode;
            let draft = state.chat_view.draft.clone();
            let caret = state.chat_view.caret;
            let scroll = state.chat_view.scroll_from_bottom;
            update(
                &mut state,
                Msg::Press {
                    column: transcript.0,
                    row: transcript.1,
                },
            );
            let effects = update(
                &mut state,
                Msg::Release {
                    column: composer.0,
                    row: composer.1,
                },
            );
            assert!(
                effects.is_empty(),
                "{cols}x{rows} typing={typing}: the slipped release acted: {effects:?}"
            );
            assert_eq!(
                state.chat_view.mode, mode,
                "{cols}x{rows} typing={typing}: the release moved the mode"
            );
            assert_eq!(
                state.chat_view.draft, draft,
                "{cols}x{rows} typing={typing}: the release moved the draft"
            );
            assert_eq!(
                state.chat_view.caret, caret,
                "{cols}x{rows} typing={typing}: the release moved the caret"
            );
            assert_eq!(
                state.chat_view.scroll_from_bottom, scroll,
                "{cols}x{rows} typing={typing}: the release scrolled the transcript"
            );
            assert!(
                state.selection.is_none(),
                "{cols}x{rows} typing={typing}: the release selected text"
            );
            // The cell the release landed on acts when it is clicked squarely, so it is the
            // slip that kept it from acting.
            let mut square = page_state(cols, rows);
            square.mouse = true;
            if typing {
                typing_draft(&mut square, "half a thought");
            }
            update(
                &mut square,
                Msg::Press {
                    column: composer.0,
                    row: composer.1,
                },
            );
            update(
                &mut square,
                Msg::Release {
                    column: composer.0,
                    row: composer.1,
                },
            );
            assert!(
                square.chat_view.mode != mode || square.chat_view.caret != caret,
                "{cols}x{rows} typing={typing}: a square click on the release cell acts on nothing"
            );
        }
        // A footer hint on the question page, the one page that draws hints to click.
        let opened = question_page_state(cols, rows);
        assert!(
            bots_tui::layout::chat::question_page(&opened),
            "{cols}x{rows}: the open question does not take the window"
        );
        let hints: Vec<_> = buttons(&opened)
            .into_iter()
            .filter(|(button, _)| matches!(button, Button::Footer(..)))
            .collect();
        assert!(
            !hints.is_empty(),
            "{cols}x{rows}: the question page draws no footer hint"
        );
        let mut checked = 0;
        for (armed, cells) in &hints {
            for column in cells.x..cells.x + cells.width {
                let row = cells.y;
                let mut state = question_page_state(cols, rows);
                assert_eq!(
                    button_at(&state, column, row),
                    Some(armed.clone()),
                    "{cols}x{rows}: the hint did not stand where it drew"
                );
                update(&mut state, Msg::Press { column, row });
                // A key pressed with the other hand changes the card, and the hints move
                // under the pointer before the button comes up.
                update(&mut state, Msg::Key(Key::Char('3')));
                if button_at(&state, column, row).as_ref() == Some(armed) {
                    // The same button still stands under the pointer, so the release may act.
                    continue;
                }
                checked += 1;
                let card = state.card.clone();
                let effects = update(&mut state, Msg::Release { column, row });
                assert!(
                    effects.is_empty(),
                    "{cols}x{rows} cell ({column},{row}): the release ran a key: {effects:?}"
                );
                assert_eq!(
                    state.card, card,
                    "{cols}x{rows} cell ({column},{row}): the release changed the card"
                );
                assert!(
                    state.overlay.is_some(),
                    "{cols}x{rows} cell ({column},{row}): the release closed the card"
                );
                assert!(
                    !state.list_open,
                    "{cols}x{rows} cell ({column},{row}): the release opened the list"
                );
            }
        }
        assert!(
            checked > 0,
            "{cols}x{rows}: no hint moved under the pointer, so the case proves nothing"
        );
    }
}

/// A resize on the typing page keeps the draft: before any frame draws at the new size the
/// draft stands whole with its caret and its mode, and an Enter sends that whole draft once at
/// most, never a part of it and never twice.
#[test]
fn a_resize_on_the_typing_page_keeps_the_draft() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let (new_cols, new_rows) = if cols == 120 { (80, 24) } else { (120, 40) };
        let mut state = page_state(cols, rows);
        typing_draft(&mut state, "half a thought");
        let caret = state.chat_view.caret;
        update(
            &mut state,
            Msg::Resize {
                cols: new_cols,
                rows: new_rows,
            },
        );
        assert_eq!(
            state.size,
            Size {
                cols: new_cols,
                rows: new_rows
            },
            "{cols}x{rows}: the resize did not take"
        );
        assert_eq!(
            state.chat_view.draft, "half a thought",
            "{cols}x{rows}: the resize cut the draft"
        );
        assert_eq!(
            state.chat_view.caret, caret,
            "{cols}x{rows}: the resize moved the caret"
        );
        assert_eq!(
            state.chat_view.mode,
            ChatMode::Typing,
            "{cols}x{rows}: the resize moved the mode"
        );
        // An Enter before a frame draws, and one after, send that whole draft once at most.
        let mut sent = sent_texts(&update(&mut state, Msg::Key(Key::Enter)));
        drew_a_frame(&mut state);
        sent.extend(sent_texts(&update(&mut state, Msg::Key(Key::Enter))));
        assert!(
            sent.len() <= 1,
            "{cols}x{rows}: an Enter after the resize sent {sent:?}"
        );
        for text in &sent {
            assert_eq!(
                text, "half a thought",
                "{cols}x{rows}: an Enter after the resize sent a part of the draft"
            );
        }
        assert!(
            state.chat_view.queued.is_none(),
            "{cols}x{rows}: an Enter after the resize queued a line"
        );
    }
}
