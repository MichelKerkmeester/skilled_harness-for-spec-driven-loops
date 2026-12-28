// ───────────────────────────────────────────────────────────────────
// MODULE: Permissions Page Tests
// ───────────────────────────────────────────────────────────────────

//! The page of standing permissions and the page of another repository: what they draw at each
//! width and what their keys do. The page may take a permission back and may never give one.

use ratatui::backend::TestBackend;
use ratatui::layout::Rect;
use ratatui::style::Modifier;
use ratatui::{Frame, Terminal};

use bots_tui::components::{elsewhere_page, permissions_page};
use bots_tui::ids::ItemId;
use bots_tui::keys::{resolve, Action, Cond, Context, Key};
use bots_tui::model::{
    parse_utc, ActivityGroup, ActivityRow, CheckoutScope, GrantTarget, RunState, StandingGrant,
    StatusLastRun, StatusRow, WaitingElsewhere,
};
use bots_tui::state::permissions::ElsewherePage;
use bots_tui::state::{
    AnswerError, Effect, FailKind, Payload, PermissionRevoked, Read, ReadError, Size, State,
};
use bots_tui::style::look::{Look, Tier};
use bots_tui::style::sheet::SHEET;
use bots_tui::update::permissions;

// ───────────────────────────────────────────────────────────────────
// FRAMES
// ───────────────────────────────────────────────────────────────────

// The page as the design draws it, without the blank column at its left edge. No bots column
// stands beside the page any more, so the page takes the whole width and its rows run wider.

const W120: &[&str] = &[
    "Permissions                                                                                                   3 active",
    "A permission skips a question. It does not check what the bot then does.",
    "",
    "❯ hello · this exact command                                                                      until tomorrow 21:14",
    "    rm -r tmp/cache",
    "    Used 3 of 20 times, last 14:10",
    "",
    "  digest · post to #releases                                                                               until 23:40",
    "    You do not see the text first.",
    "    Not used yet",
    "",
    "  builder · every question                                                                                 until 22:10",
    "    Pay, send, merge, deploy, secrets and questions without a yes still ask.",
    "    Used 5 of 20 times, last 21:02",
    "",
    "Ended",
    "  archive · this exact command                                                                         archive changed",
];

const W80: &[&str] = &[
    "Permissions                                                           3 active",
    "A permission skips a question. It does not check what the bot then does.",
    "",
    "❯ hello · this exact command                              until tomorrow 21:14",
    "    rm -r tmp/cache",
    "    Used 3 of 20 times, last 14:10",
    "",
    "  digest · post to #releases                                       until 23:40",
    "    You do not see the text first.",
    "    Not used yet",
    "",
    "  builder · every question                                         until 22:10",
    "    Pay, send, merge, deploy, secrets and questions without a yes still ask.",
    "    Used 5 of 20 times, last 21:02",
    "",
    "Ended",
    "  archive · this exact command                                 archive changed",
];

const W60: &[&str] = &[
    "Permissions                                       3 active",
    "A permission skips a question. It does not check what the",
    "bot then does.",
    "",
    "❯ hello · this exact command          until tomorrow 21:14",
    "    rm -r tmp/cache",
    "    Used 3 of 20 times, last 14:10",
    "",
    "  digest · post to #releases                   until 23:40",
    "    You do not see the text first.",
    "    Not used yet",
    "",
    "  builder · every question                     until 22:10",
    "    Pay, send, merge, deploy, secrets and questions",
    "    without a yes still ask.",
    "    Used 5 of 20 times, last 21:02",
    "",
    "Ended",
    "  archive · this exact command             archive changed",
];

const W46: &[&str] = &[
    "Permissions                         3 active",
    "A permission skips a question. It does not",
    "check what the bot then does.",
    "",
    "❯ hello · this exact command",
    "    until tomorrow 21:14",
    "    rm -r tmp/cache",
    "    Used 3 of 20 times, last 14:10",
    "",
    "  digest · post to #releases     until 23:40",
    "    You do not see the text first.",
    "    Not used yet",
    "",
    "  builder · every question       until 22:10",
    "    Pay, send, merge, deploy, secrets and",
    "    questions without a yes still ask.",
    "    Used 5 of 20 times, last 21:02",
    "",
    "Ended",
    "  archive · this exact command",
    "    archive changed",
];

const W32: &[&str] = &[
    "Permissions           3 active",
    "A permission skips a question.",
    "It does not check what the bot",
    "then does.",
    "",
    "❯ hello · this exact command",
    "    until tomorrow 21:14",
    "    rm -r tmp/cache",
    "    Used 3 of 20 times, last",
    "    14:10",
    "",
    "  digest · post to #releases",
    "    until 23:40",
    "    You do not see the text",
    "    first.",
    "    Not used yet",
    "",
    "  builder · every question",
    "    until 22:10",
    "    Pay, send, merge, deploy,",
    "    secrets and questions",
    "    without a yes still ask.",
    "    Used 5 of 20 times, last",
    "    21:02",
    "",
    "Ended",
    "  archive · this exact command",
    "    archive changed",
];

// ───────────────────────────────────────────────────────────────────
// HELPERS
// ───────────────────────────────────────────────────────────────────

fn grant(bot: &str, kind: &str, expires: &str) -> StandingGrant {
    StandingGrant {
        grant_id: format!("{bot}.{kind}"),
        bot_id: bot.into(),
        kind: kind.into(),
        expires_at: expires.into(),
        uses: Some(0),
        max_uses: Some(20),
        state: Some("active".into()),
        ..StandingGrant::default()
    }
}

/// The four permissions of the drawing, in an order the page has to sort.
fn grants() -> Vec<StandingGrant> {
    let used = |grant, uses, at: &str, run: &str| StandingGrant {
        uses: Some(uses),
        last_used_at: Some(at.into()),
        last_run_id: Some(run.into()),
        ..grant
    };
    vec![
        StandingGrant {
            covers: Some("action".into()),
            action: Some(r#"{"command":"npm test"}"#.into()),
            state: Some("ended".into()),
            ended_because: Some("bot-changed".into()),
            ..grant("archive", "delete", "2026-11-26T01:00:00.000Z")
        },
        used(
            grant("builder", "bypass", "2026-11-25T22:10:00.000Z"),
            5,
            "2026-11-25T21:02:00.000Z",
            "20261125T210200Z-b",
        ),
        StandingGrant {
            covers: Some("place".into()),
            target: Some(GrantTarget {
                place: "channel".into(),
                value: "#releases".into(),
            }),
            item_id: Some("20261125T200000Z-d".into()),
            ..grant("digest", "post", "2026-11-25T23:40:00.000Z")
        },
        used(
            StandingGrant {
                covers: Some("action".into()),
                action: Some(r#"{"command":"rm -r tmp/cache"}"#.into()),
                ..grant("hello", "delete", "2026-11-26T21:14:00.000Z")
            },
            3,
            "2026-11-25T14:10:00.000Z",
            "20261125T141000Z-h",
        ),
    ]
}

fn state(cols: u16, rows: u16) -> State {
    let mut state = State {
        now: parse_utc("2026-11-25T21:14:04.000Z").expect("the instant parses"),
        size: Size { cols, rows },
        ..State::default()
    };
    state.status.rows.rows = ["hello", "digest", "builder", "archive"]
        .iter()
        .map(|bot| StatusRow {
            kind: "bot".into(),
            bot_id: (*bot).into(),
            ..StatusRow::default()
        })
        .collect();
    state
}

/// Answers the read that opening or taking back sent.
fn land(state: &mut State, effects: &[Effect], rows: Vec<StandingGrant>) {
    let generation = effects
        .iter()
        .find_map(|effect| match effect {
            Effect::FetchPermissions { generation } => Some(*generation),
            _ => None,
        })
        .expect("the list is read");
    let read = Read {
        payload: Payload::Permissions(rows),
        warning: None,
    };
    permissions::on_listed(state, generation, Ok(read));
}

fn opened(cols: u16, rows: u16) -> State {
    let mut state = state(cols, rows);
    let effects = permissions::open(&mut state);
    land(&mut state, &effects, grants());
    state
}

/// One key through the key table and the reducer of the page.
fn press(state: &mut State, key: Key) -> Vec<Effect> {
    let context = match state.permissions.is_some() {
        true => Context::Permissions,
        false => Context::Elsewhere,
    };
    let action = resolve(&[context], &key, &Cond::default()).expect("the key is bound");
    permissions::on_action(state, action).unwrap_or_default()
}

fn paint(state: &State, ascii: bool) -> (ratatui::buffer::Buffer, Rect) {
    let area = permissions_page::page_rect(state);
    let look = Look::new(&SHEET, Tier::Rgb, false, ascii);
    let mut terminal = Terminal::new(TestBackend::new(state.size.cols, state.size.rows))
        .expect("the test terminal opens");
    let draw = |frame: &mut Frame| match state.permissions.is_some() {
        true => permissions_page::draw(frame, area, state, &look),
        false => elsewhere_page::draw(frame, area, state, &look),
    };
    terminal.draw(draw).expect("the page draws");
    (terminal.backend().buffer().clone(), area)
}

/// The rows of the page as text.
fn drawn(state: &State) -> Vec<String> {
    let (buffer, area) = paint(state, false);
    (area.y..area.bottom())
        .map(|y| {
            let row: String = (area.x..area.right())
                .map(|x| buffer[(x, y)].symbol())
                .collect();
            row.trim_end().to_string()
        })
        .collect()
}

fn footer(state: &State) -> Vec<&'static str> {
    let keys = permissions_page::page_keys(state).expect("a page is open");
    keys.keys.into_iter().map(|(words, _)| words).collect()
}

fn failed(rerun: Option<&str>) -> AnswerError {
    AnswerError {
        kind: FailKind::Exit(1),
        refusal: None,
        rerun: rerun.map(Into::into),
        line: "bots-ui: grants revoke exited 1".into(),
    }
}

fn taken(reopened: Option<&str>) -> PermissionRevoked {
    PermissionRevoked {
        reopened: reopened.map(|id| ItemId(id.into())),
    }
}

// ───────────────────────────────────────────────────────────────────
// THE PAGE OF PERMISSIONS
// ───────────────────────────────────────────────────────────────────

#[test]
fn the_page_is_drawn_as_designed_at_each_width() {
    for (cols, rows, want) in [
        (120, 24, W120),
        (80, 25, W80),
        (60, 26, W60),
        (46, 25, W46),
        (32, 32, W32),
    ] {
        let mut got = drawn(&opened(cols, rows));
        while got.len() > want.len() && got.last().is_some_and(String::is_empty) {
            got.pop();
        }
        assert_eq!(got.join("\n"), want.join("\n"), "at {cols} columns");
    }
}

#[test]
fn the_page_says_when_it_holds_none_or_does_not_know() {
    let mut state = state(80, 25);
    let effects = permissions::open(&mut state);
    let rows = drawn(&state);
    assert_eq!(rows[0], "Permissions", "no count before the read");
    assert!(
        rows.iter().any(|row| row == "Reading the permissions."),
        "the page says it is reading: {rows:?}"
    );

    land(&mut state, &effects, Vec::new());
    let rows = drawn(&state);
    assert!(rows[0].ends_with("0 active"), "{rows:?}");
    // The sentence takes one row at this width now that the page is the whole width.
    assert!(
        rows.iter()
            .any(|row| row == "None. A question offers one when it can be skipped safely."),
        "{rows:?}"
    );
    assert_eq!(footer(&state), ["Esc Back"]);

    let Some(Effect::FetchPermissions { generation }) = permissions::refresh(&mut state) else {
        panic!("an open page reads again");
    };
    let error = ReadError {
        kind: FailKind::Timeout,
        line: "bots-ui: grants list timed out".into(),
    };
    permissions::on_listed(&mut state, generation, Err(error));
    let text = drawn(&state).join(" ");
    assert!(
        text.contains("The permissions could not be read."),
        "{text}"
    );
    assert!(text.contains("proof that none stands."), "{text}");
    assert!(!text.contains("0 active"), "{text}");
    assert!(!text.contains("None. A question"), "{text}");
}

#[test]
fn a_reply_to_an_older_read_is_dropped() {
    let mut state = opened(80, 25);
    permissions::refresh(&mut state);
    permissions::on_listed(
        &mut state,
        1,
        Ok(Read {
            payload: Payload::Permissions(Vec::new()),
            warning: None,
        }),
    );
    assert!(drawn(&state)[0].ends_with("3 active"));
}

#[test]
fn a_permission_goes_only_after_the_question_in_its_row() {
    let mut state = opened(80, 27);
    assert_eq!(
        footer(&state),
        ["x Take back", "Enter Last use", "↑↓ Move", "Esc Back"]
    );
    assert!(press(&mut state, Key::Char('x')).is_empty(), "x only asks");
    let rows = drawn(&state);
    // The question must stand in the picked permission's own block, where its answer keys act.
    let picked = rows
        .iter()
        .position(|row| row.starts_with("❯ hello"))
        .unwrap_or_else(|| panic!("the picked row draws: {rows:?}"));
    let next = rows
        .iter()
        .position(|row| row.starts_with("  digest"))
        .unwrap_or_else(|| panic!("the next permission draws: {rows:?}"));
    let question = rows
        .iter()
        .position(|row| row.contains("Take this back?"))
        .unwrap_or_else(|| panic!("the question draws: {rows:?}"));
    assert!(
        picked < question && question < next,
        "the question stands inside the picked block: {rows:?}"
    );
    assert_eq!(
        rows[question],
        "    Take this back? hello asks again next time."
    );
    assert_eq!(footer(&state), ["Enter Take back", "Esc Keep"]);

    assert!(press(&mut state, Key::Esc).is_empty(), "Esc keeps it");
    assert!(state.permissions.is_some(), "and the page stays");
    assert_eq!(footer(&state)[0], "x Take back");

    press(&mut state, Key::Char('x'));
    let grant_id = "hello.delete".to_string();
    assert_eq!(
        press(&mut state, Key::Enter),
        [Effect::TakePermission { grant_id }]
    );
    assert!(press(&mut state, Key::Enter).is_empty(), "sent once");
    press(&mut state, Key::Char('x'));
    assert!(press(&mut state, Key::Enter).is_empty(), "and not again");

    press(&mut state, Key::Esc);
    assert!(state.permissions.is_none());
}

#[test]
fn a_question_about_a_permission_that_ended_takes_no_answer() {
    let mut state = opened(80, 25);
    press(&mut state, Key::Char('x'));
    state.now = parse_utc("2026-11-26T21:15:00.000Z").expect("the instant parses");
    assert!(press(&mut state, Key::Enter).is_empty());
    assert!(state.live.is_none(), "nor does it open the last use");
}

#[test]
fn the_page_says_what_taking_back_did() {
    let foot = |setup: &dyn Fn(&mut State), outcome| {
        let mut state = opened(80, 30);
        setup(&mut state);
        press(&mut state, Key::Char('x'));
        press(&mut state, Key::Enter);
        let effects = permissions::on_taken(&mut state, "hello.delete", outcome);
        assert!(
            matches!(effects[..], [Effect::FetchPermissions { .. }]),
            "{effects:?}"
        );
        let rows = drawn(&state);
        rows[rows.len() - 2..].to_vec()
    };
    let nothing = |_: &mut State| {};
    let works = |state: &mut State| {
        state.status.rows.rows[0].last_run = Some(StatusLastRun {
            run_id: Some("20261125T141000Z-h".into()),
            ..StatusLastRun::default()
        });
        state.activity.last_ok_at = Some(state.now);
        state.activity.rows = vec![ActivityGroup {
            rows: vec![ActivityRow {
                bot_id: "hello".into(),
                state: RunState::Working,
                run_id: Some("20261125T141005Z-n".into()),
                ..ActivityRow::default()
            }],
            ..ActivityGroup::default()
        }];
    };
    assert_eq!(
        foot(&nothing, Ok(taken(None)))[1],
        "✓ Taken back. hello asks again next time."
    );
    assert_eq!(
        foot(&works, Ok(taken(Some("20261125T141000Z-h"))))[1],
        "✓ Taken back. 1 question is open again."
    );
    assert_eq!(
        foot(&works, Ok(taken(None))),
        [
            "✓ Taken back. hello is already at work on it.",
            "  /stop ends the run."
        ]
    );
    assert_eq!(
        foot(&nothing, Err(failed(None)))[0],
        "× It could not be taken back."
    );
    assert_eq!(
        foot(&nothing, Err(failed(Some("bots grants revoke"))))[0],
        "× No answer came. It may be taken back."
    );
}

#[test]
fn a_permission_taken_back_ends_at_once_and_the_pick_stays_in_place() {
    let mut state = opened(80, 30);
    press(&mut state, Key::Char('x'));
    press(&mut state, Key::Enter);
    permissions::on_taken(&mut state, "hello.delete", Ok(taken(None)));
    let rows = drawn(&state);
    assert!(rows[0].ends_with("2 active"), "{rows:?}");
    assert!(
        rows.iter().any(|row| row.starts_with("❯ digest")),
        "the pick stays in view: {rows:?}"
    );
    let text = rows.join("\n");
    let at = text.find("Ended").expect("the ended ones have a heading");
    assert!(text[at..].contains("hello · this exact command"), "{text}");
    assert!(text[at..].contains("taken back"), "{text}");
}

#[test]
fn an_ended_permission_cannot_be_taken_back() {
    let mut state = opened(80, 25);
    for _ in 0..9 {
        press(&mut state, Key::Down);
    }
    let text = drawn(&state).join("\n");
    assert!(text.contains("❯ archive"), "{text}");
    assert_eq!(footer(&state), ["↑↓ Move", "Esc Back"]);
    press(&mut state, Key::Char('x'));
    assert!(press(&mut state, Key::Enter).is_empty());
}

#[test]
fn ended_ones_leave_after_a_day_and_five_are_listed_at_most() {
    let mut state = state(80, 40);
    let effects = permissions::open(&mut state);
    let ended = |at: usize, expires: &str, because: &str| StandingGrant {
        state: Some("ended".into()),
        ended_because: Some(because.into()),
        ..grant(&format!("bot{at}"), "delete", expires)
    };
    let mut rows: Vec<StandingGrant> = ["expired", "used-up", "taken-back", "other-checkout"]
        .iter()
        .enumerate()
        .map(|(at, because)| ended(at, &format!("2026-11-25T2{}:00:00.000Z", 3 - at), because))
        .collect();
    rows.push(ended(4, "2026-11-25T12:00:00.000Z", "a-new-word"));
    rows.push(ended(5, "2026-11-25T11:00:00.000Z", "expired"));
    rows.push(ended(6, "2026-11-24T21:00:00.000Z", "expired"));
    land(&mut state, &effects, rows);
    let text = drawn(&state).join("\n");
    for words in [
        "time was up",
        "used 20 times",
        "taken back",
        "another checkout",
    ] {
        assert!(text.contains(words), "{words}: {text}");
    }
    assert!(!text.contains("a-new-word"), "no code word: {text}");
    assert!(text.contains("bot4") && !text.contains("bot5") && !text.contains("bot6"));
}

#[test]
fn the_picked_permission_and_its_question_stay_in_view() {
    for rows in 8..30 {
        let mut state = opened(32, rows);
        for name in ["hello", "digest", "builder"] {
            press(&mut state, Key::Char('x'));
            let text = drawn(&state).join(" ");
            assert!(text.contains("next time."), "{name} at {rows} rows: {text}");
            press(&mut state, Key::Esc);
            assert!(
                drawn(&state).join(" ").contains(&format!("❯ {name}")),
                "{name} at {rows} rows"
            );
            press(&mut state, Key::Down);
        }
    }
}

#[test]
fn last_use_opens_the_steps_or_the_question() {
    let mut state = opened(80, 25);
    press(&mut state, Key::Enter);
    let live = state.live.as_ref().expect("the steps are open");
    assert_eq!(live.run.as_deref(), Some("20261125T141000Z-h"));
    assert_eq!(
        state.chat_view.bot.as_ref().map(|bot| bot.0.as_str()),
        Some("hello")
    );
    assert!(state.permissions.is_some(), "the way back leads here");
    // The steps stand over the page, so its keys rest.
    assert!(permissions::on_action(&mut state, Action::AskTakeBack).is_none());

    let mut state = opened(80, 25);
    press(&mut state, Key::Down);
    press(&mut state, Key::Enter);
    assert!(state.live.is_none());
    assert!(state.permissions.is_none());
    assert_eq!(
        state.chat_view.bot.as_ref().map(|bot| bot.0.as_str()),
        Some("digest")
    );
}

#[test]
fn hidden_characters_and_more_lines_of_an_action_are_seen() {
    let mut state = state(80, 25);
    let effects = permissions::open(&mut state);
    let action = "{\"command\":\"rm\u{200b} -r tmp\\ncat rules\"}";
    let long = format!("{{\"command\":\"{}\"}}", "echo ".repeat(40));
    let with = |bot: &str, action: &str| StandingGrant {
        covers: Some("action".into()),
        action: Some(action.into()),
        ..grant(bot, "delete", "2026-11-25T23:00:00.000Z")
    };
    land(
        &mut state,
        &effects,
        vec![with("a", action), with("b", &long)],
    );
    let rows = drawn(&state);
    let hidden = rows
        .iter()
        .position(|row| row.contains("rm<U+200B>"))
        .unwrap_or_else(|| panic!("the hidden character is named: {rows:?}"));
    assert_eq!(rows[hidden], "    rm<U+200B> -r tmp …");
    let long = rows
        .iter()
        .position(|row| row.contains("echo echo"))
        .unwrap_or_else(|| panic!("the long action draws: {rows:?}"));
    assert!(rows[long].ends_with('…'), "{rows:?}");
}

#[test]
fn the_picked_row_is_bold_on_the_band_and_ascii_has_its_marks() {
    let state = opened(80, 25);
    // The picked row is found by its name, not by a row number the page's width could move.
    let picked_row = |buffer: &ratatui::buffer::Buffer, area: Rect| {
        (area.y..area.bottom())
            .find(|y| {
                (area.x..area.right())
                    .map(|x| buffer[(x, *y)].symbol())
                    .collect::<String>()
                    .contains("hello")
            })
            .expect("the picked permission draws")
    };
    let (buffer, area) = paint(&state, false);
    let picked = picked_row(&buffer, area);
    let name = &buffer[(area.x + 2, picked)];
    assert!(name.modifier.contains(Modifier::BOLD));
    let blank = &buffer[(area.right() - 1, picked + 1)];
    assert_eq!(blank.bg, name.bg, "the band runs to the edge");
    assert_ne!(name.bg, buffer[(area.x, area.y)].bg);
    let (buffer, area) = paint(&state, true);
    let picked = picked_row(&buffer, area);
    assert_eq!(buffer[(area.x, picked)].symbol(), ">");
}

#[test]
fn a_click_picks_and_closes_the_question_about_another() {
    let mut state = opened(80, 25);
    press(&mut state, Key::Char('x'));
    let area = permissions_page::page_rect(&state);
    // The question took one more row, so the next permission starts at the tenth.
    permissions::on_click(&mut state, area.x + 3, area.y + 9);
    assert!(drawn(&state).join("\n").contains("❯ digest"));
    assert_eq!(footer(&state)[0], "x Take back");
}

// ───────────────────────────────────────────────────────────────────
// THE PAGE OF ANOTHER REPOSITORY
// ───────────────────────────────────────────────────────────────────

fn elsewhere(checkout: Option<&str>, waiting: u64) -> State {
    let mut state = state(80, 25);
    state.status.rows.checkout = Some(CheckoutScope {
        waiting_elsewhere: vec![WaitingElsewhere {
            identity: "acme/shop".into(),
            waiting,
            checkout: checkout.map(Into::into),
        }],
        ..CheckoutScope::default()
    });
    state.elsewhere = Some(ElsewherePage {
        identity: "acme/shop".into(),
        home: Some("/Users/me".into()),
    });
    state
}

#[test]
fn another_repository_says_where_to_answer() {
    let state = elsewhere(Some("/Users/me/code/shop"), 1);
    assert_eq!(
        drawn(&state)[..5],
        [
            "1 question waits in acme/shop",
            "",
            "Answer it in that repository:",
            "cd ~/code/shop",
            "node .skilled/bin/bots.cjs ui",
        ]
    );
    assert_eq!(footer(&state), ["c Copy", "Esc Bots"]);
    let state = elsewhere(Some("/Users/median/shop"), 2);
    let rows = drawn(&state);
    assert_eq!(rows[0], "2 questions wait in acme/shop");
    assert_eq!(rows[2], "Answer them in that repository:");
    assert_eq!(rows[3], "cd /Users/median/shop");
}

#[test]
fn the_copied_command_runs_nothing_from_a_folder_name() {
    let copied = |path: Option<&str>| press(&mut elsewhere(path, 1), Key::Char('c'));
    let copy = |text: &str| vec![Effect::Copy { text: text.into() }];
    assert_eq!(
        copied(Some("/Users/me/$(x) it's")),
        copy("cd '/Users/me/$(x) it'\\''s'\nnode .skilled/bin/bots.cjs ui")
    );
    assert_eq!(copied(None), copy("node .skilled/bin/bots.cjs ui"));
    assert!(copied(Some("/Users/me/a\nrm -r b")).is_empty());

    let state = elsewhere(Some("/Users/me/a\nrm -r b"), 1);
    assert_eq!(footer(&state), ["Esc Bots"]);
    let rows = drawn(&state);
    assert_eq!(rows[2], "Answer it in that repository, in its own folder:");
    assert!(!rows.join("\n").contains("rm -r b"));
}

#[test]
fn the_page_ends_when_nothing_waits_there() {
    let mut state = elsewhere(Some("/Users/me/code/shop"), 0);
    assert_eq!(drawn(&state)[0], "No question waits in acme/shop any more");
    assert!(press(&mut state, Key::Char('c')).is_empty());
    press(&mut state, Key::Esc);
    assert!(state.elsewhere.is_none());
}
