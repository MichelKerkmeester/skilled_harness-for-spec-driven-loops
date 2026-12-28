// ───────────────────────────────────────────────────────────────────
// MODULE: Page Pictures
// ───────────────────────────────────────────────────────────────────

//! Holds the page pictures of the design-system folder to the golden entries.
//!
//! One test reads `pages.json`, draws each named entry at its size in truecolour and writes the
//! frame beside the other picture frames, so the picture script draws each page picture from
//! the frames of today and a picture older than the code is found by its sum.
//!
//! Some pages and states have no entry in the recorded lists because no other test builds them.
//! Their entries stand here alone, built from the fixtures their own tests build them from, so
//! drawing them for a picture here records nothing in a golden file.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use ratatui::backend::TestBackend;
use ratatui::buffer::{Buffer, Cell};
use ratatui::style::{Color, Modifier};
use ratatui::Terminal;

use bots_tui::ids::{BotId, Surface};
use bots_tui::keys::Key;
use bots_tui::layout::palette::HelpRow;
use bots_tui::model::{
    parse_utc, ChangedFile, GrantTarget, ListenerRow, Message, Role, RunChange, RunDetail,
    StandingGrant, StatusPayload, StatusRow, Transcript, WaitingElsewhere,
};
use bots_tui::screens;
use bots_tui::state::permissions::{ElsewherePage, TakenBack};
use bots_tui::state::{
    AnswerError, Effect, FailKind, FollowEnd, Group, Health, Msg, PanelFilter, Payload, Read,
    ReadError, Size, State,
};
use bots_tui::update::update;

use super::{Entry, Mode};

use crate::live;
use crate::pane_support;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The sequence that ends a row, so no colour or weight runs past the row that set it.
const RESET: &str = "\u{1b}[0m";

/// The SGR code of each weight a printed row carries, in the order a terminal reads them.
const WEIGHTS: [(Modifier, &str); 5] = [
    (Modifier::BOLD, "1"),
    (Modifier::DIM, "2"),
    (Modifier::ITALIC, "3"),
    (Modifier::UNDERLINED, "4"),
    (Modifier::REVERSED, "7"),
];

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// One picture `pages.json` names: its page folder, its file and the entry that draws it.
struct Pic {
    /// The folder of the page under `design-system/pages`.
    folder: String,
    /// The picture file name in the page's `screenshots` folder.
    file: String,
    /// The entry name that draws the picture.
    entry: String,
    /// The columns the entry is drawn at.
    cols: u16,
    /// The rows the entry is drawn at.
    rows: u16,
}

impl Pic {
    /// The file name without `.png`, which the frame file takes.
    fn stem(&self) -> &str {
        self.file.strip_suffix(".png").unwrap_or(&self.file)
    }
}

// ───────────────────────────────────────────────────────────────────
// 4. PAGE STATES
// ───────────────────────────────────────────────────────────────────

/// A state at one size whose status read names the four bots the page tests draw.
fn listed_state(cols: u16, rows: u16) -> State {
    let mut state = State {
        now: parse_utc("2026-11-25T21:14:04.000Z").expect("the fixture instant parses"),
        size: Size { cols, rows },
        ..State::default()
    };
    state.status.rows.rows = ["hello", "digest", "builder", "archive"]
        .iter()
        .map(|bot| StatusRow {
            kind: "bot".to_string(),
            bot_id: (*bot).to_string(),
            ..StatusRow::default()
        })
        .collect();
    state
}

/// One permission of the drawing, with nobody having used it yet.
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

/// The four permissions the permissions page test draws with, in the order it lists them.
fn grants() -> Vec<StandingGrant> {
    let used = |grant: StandingGrant, uses: u32, at: &str, run: &str| StandingGrant {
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

/// Moves the open help panel so the named group stands near its top.
fn scroll_help_to(state: &mut State, heading: &str) {
    let width = usize::from(state.size.cols.saturating_sub(4));
    let rows = bots_tui::layout::palette::help_rows(state, width);
    let at = rows
        .iter()
        .position(|row| matches!(row, HelpRow::Section(name) if name == heading))
        .unwrap_or_else(|| panic!("the help panel names no group {heading}"));
    let help = state.help.as_mut().expect("the help panel is open");
    help.scroll = at.saturating_sub(2);
}

/// The help panel on the chat page while a question waits, scrolled to the answering keys.
fn page_help_answering(cols: u16, rows: u16) -> State {
    let mut state = pane_support::base(cols, rows);
    pane_support::land(&mut state, Payload::Inbox(pane_support::inbox_fixture()));
    state.chat_view.bot = Some(BotId("hello".to_string()));
    update(&mut state, Msg::Key(Key::Char('?')));
    assert!(state.help.is_some(), "the help panel did not open");
    scroll_help_to(&mut state, "Answering a question card");
    state
}

/// The help panel on the chat page with the mouse captured, scrolled to the mouse keys.
///
/// Its window is short enough to end above the link click, whose key has another name on a Mac than
/// on Linux, so one picture is right on both.
fn page_help_mouse(cols: u16, rows: u16) -> State {
    let mut state = pane_support::base(cols, rows);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state.mouse = true;
    update(&mut state, Msg::Key(Key::Char('?')));
    assert!(state.help.is_some(), "the help panel did not open");
    scroll_help_to(&mut state, "Mouse");
    state
}

/// The health page over the status fixture, with its first listener down, as the gallery draws it.
fn page_health(cols: u16, rows: u16) -> State {
    let mut state = pane_support::base(cols, rows);
    if let Some(listener) = state.status.rows.listeners.first_mut() {
        listener.state = "down".to_string();
    }
    state.health = Some(Health::default());
    state
}

/// The health page over a landed read with one calm bot and its listener up.
fn page_health_calm(cols: u16, rows: u16) -> State {
    let mut state = State {
        size: Size { cols, rows },
        now: pane_support::now(),
        ..State::default()
    };
    let calm = StatusRow {
        kind: "bot".to_string(),
        bot_id: "calm".to_string(),
        state: "ok".to_string(),
        flags: vec!["ok".to_string()],
        path: Some("/code/calm".to_string()),
        path_state: Some("present".to_string()),
        ..StatusRow::default()
    };
    pane_support::land(
        &mut state,
        Payload::Status(StatusPayload {
            rows: vec![calm],
            listeners: vec![ListenerRow {
                identity: "o/r".to_string(),
                channel: "telegram".to_string(),
                state: "up".to_string(),
                since: None,
            }],
            ..StatusPayload::default()
        }),
    );
    state.health = Some(Health::default());
    state
}

/// The health page before any status read has landed.
fn page_health_waiting(cols: u16, rows: u16) -> State {
    State {
        size: Size { cols, rows },
        now: pane_support::now(),
        health: Some(Health::default()),
        ..State::default()
    }
}

/// The health page after the first status read failed, with no rows kept.
fn page_health_failed(cols: u16, rows: u16) -> State {
    let mut state = State {
        size: Size { cols, rows },
        now: pane_support::now(),
        ..State::default()
    };
    pane_support::fail(&mut state, Surface::Status);
    state.health = Some(Health::default());
    state
}

/// The health page over the status fixture after a later read failed, so the older rows stand.
fn page_health_stale(cols: u16, rows: u16) -> State {
    let mut state = pane_support::base(cols, rows);
    pane_support::fail(&mut state, Surface::Status);
    state.health = Some(Health::default());
    state
}

/// The health page over the status fixture with the ids shown.
fn page_health_ids(cols: u16, rows: u16) -> State {
    let mut state = pane_support::base(cols, rows);
    state.health = Some(Health {
        ids: true,
        ..Health::default()
    });
    state
}

/// The settings page the command menu opens: the menu state with the settings entry typed and run.
fn page_settings(cols: u16, rows: u16) -> State {
    let mut state = super::palette_menu(cols, rows);
    for c in "settings".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    update(&mut state, Msg::Key(Key::Enter));
    assert!(
        state.health.as_ref().is_some_and(|health| health.settings),
        "the settings entry of the command menu opened no settings page"
    );
    state
}

/// The settings page at a narrow size, scrolled to the long editor words from the start flags.
fn page_settings_narrow(cols: u16, rows: u16) -> State {
    let mut state = page_settings(80, 24);
    state.size = Size { cols, rows };
    state.editor = Some(vec![
        "/opt/homebrew/bin/nvim".to_string(),
        "--clean".to_string(),
        "--listen".to_string(),
    ]);
    for _ in 0..2 {
        update(&mut state, Msg::Key(Key::PageDown));
    }
    state
}

/// The page of permissions with the given permissions landed.
fn permissions_with(cols: u16, rows: u16, grants: Vec<StandingGrant>) -> State {
    let mut state = listed_state(cols, rows);
    let effects = bots_tui::update::permissions::open(&mut state);
    let generation = effects
        .iter()
        .find_map(|effect| match effect {
            Effect::FetchPermissions { generation } => Some(*generation),
            _ => None,
        })
        .expect("the list is read");
    bots_tui::update::permissions::on_listed(
        &mut state,
        generation,
        Ok(Read {
            payload: Payload::Permissions(grants),
            warning: None,
        }),
    );
    state
}

/// The page of permissions with its four permissions landed, as the permissions tests draw it.
fn page_permissions(cols: u16, rows: u16) -> State {
    permissions_with(cols, rows, grants())
}

/// The page of permissions after a landed read that found none standing.
fn page_permissions_empty(cols: u16, rows: u16) -> State {
    permissions_with(cols, rows, Vec::new())
}

/// The page of permissions opened before its list read lands.
fn page_permissions_reading(cols: u16, rows: u16) -> State {
    let mut state = listed_state(cols, rows);
    bots_tui::update::permissions::open(&mut state);
    state
}

/// Fails the list read of the open permissions page with the given generation.
fn fail_permissions_read(state: &mut State, generation: u64) {
    bots_tui::update::permissions::on_listed(
        state,
        generation,
        Err(ReadError {
            kind: FailKind::Exit(1),
            line: "bots: permissions --json exited 1: index locked".to_string(),
        }),
    );
}

/// The page of permissions after its first list read failed.
fn page_permissions_failed(cols: u16, rows: u16) -> State {
    let mut state = listed_state(cols, rows);
    let effects = bots_tui::update::permissions::open(&mut state);
    let generation = effects
        .iter()
        .find_map(|effect| match effect {
            Effect::FetchPermissions { generation } => Some(*generation),
            _ => None,
        })
        .expect("the list is read");
    fail_permissions_read(&mut state, generation);
    state
}

/// The page of permissions after a later list read failed, so the landed blocks stand.
fn page_permissions_failed_kept(cols: u16, rows: u16) -> State {
    let mut state = page_permissions(cols, rows);
    let generation = state
        .permissions
        .as_ref()
        .expect("the permissions page is open")
        .list
        .generation;
    fail_permissions_read(&mut state, generation);
    state
}

/// The page of permissions while it asks to take the picked permission back.
fn page_permissions_asking(cols: u16, rows: u16) -> State {
    let mut state = page_permissions(cols, rows);
    update(&mut state, Msg::Key(Key::Char('x')));
    assert!(
        state
            .permissions
            .as_ref()
            .is_some_and(|page| page.asking.is_some()),
        "the take back key asked about no permission"
    );
    state
}

/// The page of permissions after taking the picked permission back failed.
fn page_permissions_take_back_failed(cols: u16, rows: u16) -> State {
    let mut state = page_permissions(cols, rows);
    bots_tui::update::permissions::on_taken(
        &mut state,
        "hello.delete",
        Err(AnswerError {
            kind: FailKind::Exit(1),
            refusal: None,
            rerun: None,
            line: "bots: permissions --revoke hello.delete exited 1: index locked".to_string(),
        }),
    );
    assert!(
        state
            .permissions
            .as_ref()
            .is_some_and(|page| page.outcome == Some(TakenBack::Failed)),
        "the failed take back left no outcome"
    );
    state
}

/// The page of another repository with two questions waiting there, as the permissions tests draw it.
fn page_elsewhere(cols: u16, rows: u16) -> State {
    let mut state = listed_state(cols, rows);
    state.status.rows.checkout = Some(bots_tui::model::CheckoutScope {
        waiting_elsewhere: vec![WaitingElsewhere {
            identity: "acme/shop".into(),
            waiting: 2,
            checkout: Some("/Users/me/code/shop".into()),
        }],
        ..bots_tui::model::CheckoutScope::default()
    });
    state.elsewhere = Some(ElsewherePage {
        identity: "acme/shop".into(),
        home: Some("/Users/me".into()),
    });
    state
}

/// The page of another repository once no question waits there any more.
fn page_elsewhere_gone(cols: u16, rows: u16) -> State {
    let mut state = listed_state(cols, rows);
    state.elsewhere = Some(ElsewherePage {
        identity: "acme/shop".into(),
        home: Some("/Users/me".into()),
    });
    state
}

/// The page of another repository with two questions waiting there and no folder known.
fn page_elsewhere_unknown(cols: u16, rows: u16) -> State {
    let mut state = listed_state(cols, rows);
    state.status.rows.checkout = Some(bots_tui::model::CheckoutScope {
        waiting_elsewhere: vec![WaitingElsewhere {
            identity: "acme/shop".into(),
            waiting: 2,
            checkout: None,
        }],
        ..bots_tui::model::CheckoutScope::default()
    });
    state.elsewhere = Some(ElsewherePage {
        identity: "acme/shop".into(),
        home: Some("/Users/me".into()),
    });
    state
}

/// The first run page over a landed read that names no bot, at the size the picture takes.
fn page_first_run_short(cols: u16, rows: u16) -> State {
    let mut state = State {
        size: Size { cols, rows },
        now: pane_support::now(),
        ..State::default()
    };
    pane_support::land(&mut state, Payload::Status(StatusPayload::default()));
    state
}

/// The page after the first status read failed, before any read has landed.
fn page_first_run_failed(cols: u16, rows: u16) -> State {
    let mut state = State {
        size: Size { cols, rows },
        now: pane_support::now(),
        ..State::default()
    };
    pane_support::fail(&mut state, Surface::Status);
    state
}

/// The transcript fixture with a search typed into it and jumped to its match.
fn page_transcript_search(cols: u16, rows: u16) -> State {
    let mut state = super::chat_state(cols, rows);
    update(&mut state, Msg::Key(Key::Ctrl('f')));
    for c in "changed".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    update(&mut state, Msg::Key(Key::Enter));
    assert!(
        state
            .transcript_search
            .as_ref()
            .is_some_and(|search| search.query == "changed" && !search.typing),
        "the transcript search did not open with the typed text"
    );
    state
}

/// The transcript fixture with the file list open over its input.
fn page_file_list(cols: u16, rows: u16) -> State {
    let mut state = super::chat_state(cols, rows);
    update(&mut state, Msg::Key(Key::Enter));
    for c in "see ".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    update(&mut state, Msg::Key(Key::Char('@')));
    let id = state
        .file_list
        .as_ref()
        .expect("the at sign opened no file list")
        .id;
    update(
        &mut state,
        Msg::FilesListed {
            id,
            files: [
                "src/app.rs",
                "src/lib.rs",
                "src/main.rs",
                "README.md",
                "tests/chat.rs",
            ]
            .iter()
            .map(|path| path.to_string())
            .collect(),
        },
    );
    assert!(
        !bots_tui::state::file_list_matches(&state).is_empty(),
        "the file list landed no matches"
    );
    state
}

/// The transcript fixture with a second line queued behind a send already out.
fn page_queued_line(cols: u16, rows: u16) -> State {
    let mut state = super::chat_state(cols, rows);
    state.inbox.rows.retain(|item| item.bot_id != "hello");
    update(&mut state, Msg::Key(Key::Enter));
    for c in "hi".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    update(&mut state, Msg::Key(Key::Enter));
    assert!(
        state.chat_view.sending.is_some(),
        "the first send did not go out"
    );
    for c in "next one".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    update(&mut state, Msg::Key(Key::Enter));
    assert!(
        state
            .chat_view
            .queued
            .as_ref()
            .is_some_and(|queued| queued.text == "next one"),
        "the second line did not queue"
    );
    state
}

/// One full screen with a whole conversation on it, the picture the front pages open with.
///
/// A morning report, a request, the work on it with its change and its tests, and the box that asks
/// several questions with a tab for each.
fn page_full_screen(cols: u16, rows: u16) -> State {
    let mut state = live::page(cols, rows);
    state.checkout = Some("/tmp/storefront".to_string());
    state.branch = Some("main".to_string());
    let turn = |id: &str, role: Role, clock: &str, text: &str| Message {
        id: id.to_string(),
        bot_id: live::BOT.to_string(),
        run_id: (role == Role::Bot).then(|| format!("20261125T{}Z-{id}", clock.replace(':', ""))),
        role,
        text: text.to_string(),
        at: live::at(clock),
        ..Message::default()
    };
    let chat = Transcript {
        messages: vec![
            turn("h1", Role::Human, "12:21:00", "what came in overnight?"),
            turn(
                "b1",
                Role::Bot,
                "12:22:10",
                "**4 commits, 1 failing check**\n\n\
                 - `a41c9e2` keeps the cart after a login\n\
                 - `7be0d13` moves the postcode lookup to its own client\n\
                 - `c58f7a0` and `19d2b46` update the packages\n\n\
                 The **checkout** test fails since `7be0d13`: a slow lookup leaves the address form empty.",
            ),
            turn(
                "h2",
                Role::Human,
                "12:33:00",
                "fix the empty address form and show a retry button when the lookup times out",
            ),
        ],
        ..Transcript::default()
    };
    pane_support::land(&mut state, Payload::Chat(chat));
    let mut records = vec![live::run_record("cli-claude-code", "summary", true)];
    records.extend(live::reads(6));
    records.extend([live::thought(), live::edit(), live::lint(), live::tests()]);
    live::land_steps(&mut state, records);
    // The question ended the run, so no row says that this bot still works.
    live::land_end(&mut state, FollowEnd::Ended);
    let mut groups = state.activity.rows.clone();
    for group in &mut groups {
        group.rows.retain(|row| row.bot_id != live::BOT);
    }
    pane_support::land(&mut state, Payload::Activity(groups));
    live::land_page(&mut state, &[(live::RUN, "done")]);
    let ask = |id: &str, bot: &str, clock: &str, rest: serde_json::Value| {
        let mut item = serde_json::json!({
            "id": id, "botId": bot, "state": "open", "at": live::at(clock),
            "expiresAt": "2026-11-26T12:45:00.000Z",
        });
        for (key, value) in rest.as_object().expect("the fields are an object") {
            item[key] = value.clone();
        }
        serde_json::from_value(item).expect("a question of the fixture")
    };
    let choice = |id: &str, text: &str, options: [(&str, &str); 3]| {
        let options = options
            .iter()
            .filter(|(label, _)| !label.is_empty())
            .map(|(label, why)| serde_json::json!({"label": label, "description": why}))
            .collect::<Vec<_>>();
        serde_json::json!({
            "id": id, "text": text, "required": true, "options": options, "asks": "answer",
            "facts": {"asks": "answer", "asked": text, "yesNo": false},
        })
    };
    let first = "How many retries before the button shows?";
    pane_support::land(
        &mut state,
        Payload::Inbox(vec![
            ask(
                "q1",
                live::BOT,
                "12:45:20",
                serde_json::json!({
                    "asks": "answer", "asked": first, "question": first,
                    "options": ["Once", "Three times", "Never"],
                    "questions": [
                        choice("q1", first, [
                            ("Once", "One quiet retry after two seconds, then the button."),
                            ("Three times", "Covers a longer outage and keeps the visitor waiting."),
                            ("Never", "The visitor sees the button at once."),
                        ]),
                        choice("q2", "Which release?", [
                            ("Today", "A small release of its own."),
                            ("Thursday", "Together with the package updates."),
                            ("", ""),
                        ]),
                        choice("q3", "Who reviews it?", [
                            ("The frontend team", "They own the form."),
                            ("api-reviewer", "The review bot, in about five minutes."),
                            ("", ""),
                        ]),
                    ],
                }),
            ),
            ask(
                "q2",
                "release-notes",
                "12:40:00",
                serde_json::json!({"question": "Publish the notes for 2.8?"}),
            ),
        ]),
    );
    update(&mut state, Msg::Key(Key::Ctrl('n')));
    let asked = state
        .overlay
        .as_ref()
        .expect("the question opens")
        .item
        .id
        .0
        .clone();
    let detail = RunDetail {
        run_id: asked.clone(),
        ..RunDetail::default()
    };
    update(
        &mut state,
        Msg::RunShown {
            run_id: asked,
            outcome: Ok(Read {
                payload: Payload::Run(Box::new(detail)),
                warning: None,
            }),
        },
    );
    update(&mut state, Msg::Key(Key::Char('1')));
    state
}

/// The decision card with a change in its run and the evidence opened over the answers.
fn page_question_evidence_open(cols: u16, rows: u16) -> State {
    let mut state = super::panel_decision(cols, rows);
    let patch = "@@ -10,4 +10,7 @@\n export function toCsv(rows: string[][]): string {\n-  return rows.join(\",\");\n+  return rows.map(quote).join(\",\");\n+}\n+\n+function quote(cell: string): string {\n+  return cell.map(escape);\n+}";
    if let Some(detail) = state
        .overlay_view
        .run
        .as_mut()
        .and_then(|read| read.detail.as_mut())
    {
        detail.change = Some(RunChange {
            state: "read".to_string(),
            files: vec![ChangedFile {
                path: "src/export/csv.ts".to_string(),
                status: "changed".to_string(),
                added: Some(5),
                removed: Some(1),
                patch: Some(patch.to_string()),
                ..ChangedFile::default()
            }],
            added: Some(5),
            removed: Some(1),
            ..RunChange::default()
        });
    }
    let item = state
        .overlay
        .as_ref()
        .expect("the question is open")
        .item
        .clone();
    let facts = state.card_facts(&item);
    let card = state.card.as_mut().expect("the card is open");
    card.update(facts);
    card.toggle_evidence();
    assert!(card.is_opened(), "the evidence did not open");
    bots_tui::layout::chat::card_drawn(&mut state);
    state
}

/// The bots list with its heading in the words a failed questions read gives it.
fn page_may_need_you(cols: u16, rows: u16) -> State {
    let mut state = pane_support::base(cols, rows);
    state.chat_view.bot = Some(bots_tui::ids::BotId("hello".to_string()));
    pane_support::land(&mut state, Payload::Chat(pane_support::chat_fixture()));
    pane_support::fail(&mut state, bots_tui::ids::Surface::Inbox);
    bots_tui::state::open_list(&mut state);
    assert!(
        state.inbox.error.is_some() && state.list_open,
        "the failed questions read opened no list"
    );
    state
}

/// The open bots list narrowed to the bots that need you.
fn page_filtered_list(cols: u16, rows: u16) -> State {
    let mut state = super::bots_list(cols, rows);
    bots_tui::update::lists::set_filter(&mut state, Some(PanelFilter::Needs));
    assert!(
        state.list_open && state.panel_filter == Some(PanelFilter::Needs),
        "the filter is not on the open list"
    );
    state
}

/// The open bots list filtered down to no bot at all.
fn page_filtered_empty_list(cols: u16, rows: u16) -> State {
    let mut state = super::bots_list(cols, rows);
    state.inbox.rows.clear();
    bots_tui::update::lists::set_filter(&mut state, Some(PanelFilter::Needs));
    assert!(
        state.panel_filter == Some(PanelFilter::Needs)
            && bots_tui::state::panel_bots(&state).is_empty(),
        "a bot still passes the filter"
    );
    state
}

/// The open bots list with its quiet idle group folded to the heading.
fn page_folded_group(cols: u16, rows: u16) -> State {
    let mut state = super::bots_list(cols, rows);
    state.panel_folded = vec![Group::Idle];
    assert!(
        state.panel_folded.contains(&Group::Idle),
        "the idle group did not fold"
    );
    state
}

/// The open bots list with another repository waiting under Elsewhere.
fn page_elsewhere_rows(cols: u16, rows: u16) -> State {
    let mut state = super::bots_list(cols, rows);
    state.status.rows.checkout = Some(bots_tui::model::CheckoutScope {
        waiting_elsewhere: vec![WaitingElsewhere {
            identity: "acme/shop".into(),
            waiting: 2,
            checkout: Some("/Users/me/code/shop".into()),
        }],
        ..bots_tui::model::CheckoutScope::default()
    });
    assert!(
        state
            .status
            .rows
            .checkout
            .as_ref()
            .is_some_and(|scope| !scope.waiting_elsewhere.is_empty()),
        "no elsewhere row waits"
    );
    state
}

/// The live view at work with the stop question standing in its status row.
fn page_stop_question(cols: u16, rows: u16) -> State {
    let mut state = super::live::working(cols, rows);
    update(&mut state, Msg::Key(Key::Ctrl('c')));
    assert!(
        state.live.as_ref().is_some_and(|live| live.stopping),
        "the stop question did not stand"
    );
    state
}

/// The live view held on a picked step while newer steps came in.
fn page_held_view(cols: u16, rows: u16) -> State {
    let state = super::live::held(cols, rows);
    assert!(
        state
            .live
            .as_ref()
            .is_some_and(|live| matches!(&live.place, bots_tui::state::Place::Held { .. })),
        "the view does not hold its step"
    );
    state
}

/// The live view with a find typed into it that matches no step.
fn page_find_no_match(cols: u16, rows: u16) -> State {
    let mut state = super::live::working(cols, rows);
    super::live::press(&mut state, Key::Ctrl('f'));
    for c in "zzzz".chars() {
        super::live::press(&mut state, Key::Char(c));
    }
    assert!(
        state
            .live
            .as_ref()
            .and_then(|live| live.find.as_ref())
            .is_some_and(|find| find.query == "zzzz"),
        "the find did not take the typed text"
    );
    state
}

/// The run sheet still waiting for its first read to land.
fn page_reading_run(cols: u16, rows: u16) -> State {
    let mut state = super::mockup_run_detail(cols, rows);
    let read = state
        .health
        .as_mut()
        .and_then(|health| health.run.as_mut())
        .expect("the run sheet is open");
    read.detail = None;
    read.error = None;
    assert!(
        read.detail.is_none() && read.error.is_none(),
        "the run read stands landed"
    );
    state
}

/// The run sheet after its one read failed.
fn page_failed_run_read(cols: u16, rows: u16) -> State {
    let mut state = super::mockup_run_detail(cols, rows);
    let read = state
        .health
        .as_mut()
        .and_then(|health| health.run.as_mut())
        .expect("the run sheet is open");
    read.detail = None;
    read.error = Some("bots: run --show exited 1: index locked".to_string());
    assert!(
        read.detail.is_none() && read.error.is_some(),
        "the failed read holds a detail"
    );
    state
}

/// The run sheet of a run that finished clean.
fn page_done_run(cols: u16, rows: u16) -> State {
    let mut state = super::mockup_run_detail(cols, rows);
    let read = state
        .health
        .as_mut()
        .and_then(|health| health.run.as_mut())
        .expect("the run sheet is open");
    let detail = read.detail.as_mut().expect("the run detail landed");
    detail.exit.reason = "converged".to_string();
    detail.exit.class = None;
    detail.exit.detail = None;
    assert!(detail.exit.class.is_none(), "the run did not finish clean");
    state
}

/// The docked confirm whose long line the short panel cannot hold whole.
fn page_taller_confirm(cols: u16, rows: u16) -> State {
    let mut state = super::palette_long_confirm(cols, rows);
    bots_tui::state::open_list(&mut state);
    let placed = bots_tui::layout::palette::menu(
        &state,
        bots_tui::layout::palette::panels_main(
            &state,
            ratatui::layout::Rect::new(0, 0, cols, rows),
        ),
    );
    assert!(placed.taller, "the confirm line fits the view");
    assert!(
        state
            .palette
            .as_ref()
            .is_some_and(|palette| palette.confirming()),
        "no confirm line waits"
    );
    state
}

/// The docked menu over the open list with a row armed by moving to it.
fn page_armed_docked_entry(cols: u16, rows: u16) -> State {
    let mut state = super::bots_list(cols, rows);
    update(&mut state, Msg::Key(Key::Ctrl('p')));
    for c in "run".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    update(&mut state, Msg::Key(Key::Down));
    assert!(
        state.palette.is_some(),
        "the command menu did not open over the list"
    );
    assert!(bots_tui::state::palette_armed(&state), "no entry is armed");
    assert!(
        !bots_tui::layout::slash_list::rides_under_input(&state),
        "the menu rides under the input"
    );
    let placed = bots_tui::layout::palette::menu(
        &state,
        bots_tui::layout::palette::panels_main(
            &state,
            ratatui::layout::Rect::new(0, 0, cols, rows),
        ),
    );
    assert!(placed.command, "the panel keeps no command row");
    state
}

/// The page entries that stand for this test alone, each recorded at no shot.
fn picture_entries() -> Vec<Entry> {
    vec![
        Entry {
            name: "page: health".to_string(),
            build: Box::new(page_health),
            shots: Vec::new(),
        },
        Entry {
            name: "page: settings".to_string(),
            build: Box::new(page_settings),
            shots: Vec::new(),
        },
        Entry {
            name: "page: permissions".to_string(),
            build: Box::new(page_permissions),
            shots: Vec::new(),
        },
        Entry {
            name: "page: elsewhere".to_string(),
            build: Box::new(page_elsewhere),
            shots: Vec::new(),
        },
        Entry {
            name: "page: help answering group".to_string(),
            build: Box::new(page_help_answering),
            shots: Vec::new(),
        },
        Entry {
            name: "page: help mouse group".to_string(),
            build: Box::new(page_help_mouse),
            shots: Vec::new(),
        },
        Entry {
            name: "page: health calm".to_string(),
            build: Box::new(page_health_calm),
            shots: Vec::new(),
        },
        Entry {
            name: "page: health waiting".to_string(),
            build: Box::new(page_health_waiting),
            shots: Vec::new(),
        },
        Entry {
            name: "page: health read failed".to_string(),
            build: Box::new(page_health_failed),
            shots: Vec::new(),
        },
        Entry {
            name: "page: health stale".to_string(),
            build: Box::new(page_health_stale),
            shots: Vec::new(),
        },
        Entry {
            name: "page: health ids shown".to_string(),
            build: Box::new(page_health_ids),
            shots: Vec::new(),
        },
        Entry {
            name: "page: settings narrow".to_string(),
            build: Box::new(page_settings_narrow),
            shots: Vec::new(),
        },
        Entry {
            name: "page: permissions empty".to_string(),
            build: Box::new(page_permissions_empty),
            shots: Vec::new(),
        },
        Entry {
            name: "page: permissions reading".to_string(),
            build: Box::new(page_permissions_reading),
            shots: Vec::new(),
        },
        Entry {
            name: "page: permissions read failed".to_string(),
            build: Box::new(page_permissions_failed),
            shots: Vec::new(),
        },
        Entry {
            name: "page: permissions read failed, rows kept".to_string(),
            build: Box::new(page_permissions_failed_kept),
            shots: Vec::new(),
        },
        Entry {
            name: "page: permissions ask to take back".to_string(),
            build: Box::new(page_permissions_asking),
            shots: Vec::new(),
        },
        Entry {
            name: "page: permissions take back failed".to_string(),
            build: Box::new(page_permissions_take_back_failed),
            shots: Vec::new(),
        },
        Entry {
            name: "page: elsewhere no longer waiting".to_string(),
            build: Box::new(page_elsewhere_gone),
            shots: Vec::new(),
        },
        Entry {
            name: "page: elsewhere folder unknown".to_string(),
            build: Box::new(page_elsewhere_unknown),
            shots: Vec::new(),
        },
        Entry {
            name: "page: first run short body".to_string(),
            build: Box::new(page_first_run_short),
            shots: Vec::new(),
        },
        Entry {
            name: "page: first run read failed".to_string(),
            build: Box::new(page_first_run_failed),
            shots: Vec::new(),
        },
        Entry {
            name: "page: too small full line".to_string(),
            build: Box::new(super::below_the_floor),
            shots: Vec::new(),
        },
        Entry {
            name: "page: the transcript search".to_string(),
            build: Box::new(page_transcript_search),
            shots: Vec::new(),
        },
        Entry {
            name: "page: the file list".to_string(),
            build: Box::new(page_file_list),
            shots: Vec::new(),
        },
        Entry {
            name: "page: the queued line".to_string(),
            build: Box::new(page_queued_line),
            shots: Vec::new(),
        },
        Entry {
            name: "page: the full screen".to_string(),
            build: Box::new(page_full_screen),
            shots: Vec::new(),
        },
        Entry {
            name: "page: the opened evidence".to_string(),
            build: Box::new(page_question_evidence_open),
            shots: Vec::new(),
        },
        Entry {
            name: "page: may need you".to_string(),
            build: Box::new(page_may_need_you),
            shots: Vec::new(),
        },
        Entry {
            name: "page: the filtered list".to_string(),
            build: Box::new(page_filtered_list),
            shots: Vec::new(),
        },
        Entry {
            name: "page: the filtered empty list".to_string(),
            build: Box::new(page_filtered_empty_list),
            shots: Vec::new(),
        },
        Entry {
            name: "page: the folded group".to_string(),
            build: Box::new(page_folded_group),
            shots: Vec::new(),
        },
        Entry {
            name: "page: the elsewhere rows".to_string(),
            build: Box::new(page_elsewhere_rows),
            shots: Vec::new(),
        },
        Entry {
            name: "page: the stop question".to_string(),
            build: Box::new(page_stop_question),
            shots: Vec::new(),
        },
        Entry {
            name: "page: the held view".to_string(),
            build: Box::new(page_held_view),
            shots: Vec::new(),
        },
        Entry {
            name: "page: the find with no match".to_string(),
            build: Box::new(page_find_no_match),
            shots: Vec::new(),
        },
        Entry {
            name: "page: the reading run".to_string(),
            build: Box::new(page_reading_run),
            shots: Vec::new(),
        },
        Entry {
            name: "page: the failed run read".to_string(),
            build: Box::new(page_failed_run_read),
            shots: Vec::new(),
        },
        Entry {
            name: "page: the done run".to_string(),
            build: Box::new(page_done_run),
            shots: Vec::new(),
        },
        Entry {
            name: "page: the taller confirm".to_string(),
            build: Box::new(page_taller_confirm),
            shots: Vec::new(),
        },
        Entry {
            name: "page: the armed docked entry".to_string(),
            build: Box::new(page_armed_docked_entry),
            shots: Vec::new(),
        },
    ]
}

// ───────────────────────────────────────────────────────────────────
// 5. FRAMES
// ───────────────────────────────────────────────────────────────────

/// The SGR code of one colour, as a foreground or a background.
fn code(colour: Color, background: bool) -> String {
    let base: i32 = match colour {
        Color::Reset => 39,
        Color::Black => 30,
        Color::Red => 31,
        Color::Green => 32,
        Color::Yellow => 33,
        Color::Blue => 34,
        Color::Magenta => 35,
        Color::Cyan => 36,
        Color::Gray => 37,
        Color::DarkGray => 90,
        Color::LightRed => 91,
        Color::LightGreen => 92,
        Color::LightYellow => 93,
        Color::LightBlue => 94,
        Color::LightMagenta => 95,
        Color::LightCyan => 96,
        Color::White => 97,
        Color::Indexed(index) => return format!("{};5;{index}", if background { 48 } else { 38 }),
        Color::Rgb(red, green, blue) => {
            return format!(
                "{};2;{red};{green};{blue}",
                if background { 48 } else { 38 }
            );
        }
    };
    (base + if background { 10 } else { 0 }).to_string()
}

/// The sequence that sets one cell's colours and weights whole.
fn sgr(cell: &Cell) -> String {
    let mut codes = vec![code(cell.fg, false), code(cell.bg, true)];
    for (weight, number) in WEIGHTS {
        if cell.modifier.contains(weight) {
            codes.push(number.to_string());
        }
    }
    format!("\u{1b}[{}m", codes.join(";"))
}

/// One row of cells as ANSI, each change of style written once and a reset at the row's end.
fn ansi_row(buffer: &Buffer, y: u16, cols: u16) -> String {
    let mut row = String::new();
    let mut held = String::new();
    for x in 0..cols {
        let cell = &buffer[(x, y)];
        let style = sgr(cell);
        if style != held {
            row.push_str(&style);
            held = style;
        }
        row.push_str(cell.symbol());
    }
    row.push_str(RESET);
    row
}

/// One picture as the gallery writes a part: its name, one state line and its rows in truecolour.
///
/// A sign two columns wide stands in two cells and a terminal needs the first alone, so the
/// second is left out here, as the gallery leaves it out.
fn frame_text(pic: &Pic, entry: &Entry) -> String {
    let state = (entry.build)(pic.cols, pic.rows);
    let mut terminal =
        Terminal::new(TestBackend::new(pic.cols, pic.rows)).expect("the picture terminal opens");
    terminal
        .draw(|frame| {
            screens::draw(frame, &state, &Mode::Rgb.options());
        })
        .expect("the picture frame draws");
    let mut buffer = terminal.backend().buffer().clone();
    for y in 0..pic.rows {
        for x in 1..pic.cols {
            if ratatui::text::Span::raw(buffer[(x - 1, y)].symbol()).width() == 2 {
                buffer[(x, y)].set_symbol("");
            }
        }
    }
    let mut lines = vec![pic.stem().to_string(), format!("  {}", entry.name)];
    lines.extend((0..pic.rows).map(|y| ansi_row(&buffer, y, pic.cols)));
    let mut text = lines.join("\n");
    text.push('\n');
    text
}

/// The 64-bit FNV-1a sum of the drawn text, which the picture script writes into the picture.
fn stamp(text: &str) -> String {
    let sum = text.bytes().fold(0xcbf2_9ce4_8422_2325_u64, |sum, byte| {
        (sum ^ u64::from(byte)).wrapping_mul(0x0100_0000_01b3)
    });
    format!("{sum:016x}")
}

// ───────────────────────────────────────────────────────────────────
// 6. PAGES.JSON
// ───────────────────────────────────────────────────────────────────

/// One string field of one entry, absent where the entry holds no string there.
fn field(entry: &serde_json::Value, key: &str) -> Option<String> {
    entry.get(key)?.as_str().map(str::to_string)
}

/// Every picture `pages.json` names, with one problem line per picture it cannot name.
fn pictures(ds: &Path, problems: &mut Vec<String>) -> Vec<Pic> {
    let path = ds.join("pages/pages.json");
    let text = match std::fs::read_to_string(&path) {
        Ok(text) => text,
        Err(error) => {
            problems.push(format!(
                "design-system/pages/pages.json did not read: {error}"
            ));
            return Vec::new();
        }
    };
    let root: serde_json::Value = match serde_json::from_str(&text) {
        Ok(root) => root,
        Err(error) => {
            problems.push(format!(
                "design-system/pages/pages.json did not parse: {error}"
            ));
            return Vec::new();
        }
    };
    let Some(pages) = root.get("pages").and_then(serde_json::Value::as_array) else {
        problems.push("design-system/pages/pages.json holds no pages array".to_string());
        return Vec::new();
    };
    let mut pics = Vec::new();
    for page in pages {
        let Some(folder) = field(page, "folder") else {
            problems.push("a page of pages.json names no folder".to_string());
            continue;
        };
        let Some(shots) = page
            .get("screenshots")
            .and_then(serde_json::Value::as_array)
        else {
            problems.push(format!(
                "the page {folder} of pages.json holds no screenshots"
            ));
            continue;
        };
        for shot in shots {
            let (Some(file), Some(entry), Some(cols), Some(rows)) = (
                field(shot, "file"),
                field(shot, "entry"),
                shot.get("cols").and_then(serde_json::Value::as_u64),
                shot.get("rows").and_then(serde_json::Value::as_u64),
            ) else {
                problems.push(format!(
                    "a picture of the page {folder} in pages.json lacks a file, an entry, a size"
                ));
                continue;
            };
            let (Ok(cols), Ok(rows)) = (u16::try_from(cols), u16::try_from(rows)) else {
                problems.push(format!(
                    "the picture {file} of the page {folder} names a size no frame takes"
                ));
                continue;
            };
            pics.push(Pic {
                folder: folder.clone(),
                file,
                entry,
                cols,
                rows,
            });
        }
    }
    pics
}

/// The picture files of one screenshots folder, absent where the folder is absent.
fn screenshot_files(shot_folder: &Path) -> Vec<String> {
    let Ok(entries) = std::fs::read_dir(shot_folder) else {
        return Vec::new();
    };
    let mut files: Vec<String> = entries
        .filter_map(Result::ok)
        .filter(|entry| entry.path().extension().is_some_and(|ext| ext == "png"))
        .filter_map(|entry| entry.file_name().into_string().ok())
        .collect();
    files.sort();
    files
}

// ───────────────────────────────────────────────────────────────────
// 7. TESTS
// ───────────────────────────────────────────────────────────────────

/// Every picture of `pages.json` is drawn by the entry it names, its picture was drawn from the
/// frames of today, no page folder stands unnamed and no picture stands unlisted.
#[test]
fn page_pictures_match_pages_json_and_their_frames() {
    let crate_root = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let ds = crate_root.join("design-system");
    let pages_folder = ds.join("pages");
    let mut problems: Vec<String> = Vec::new();
    let pics = pictures(&ds, &mut problems);

    let mut entries: Vec<Entry> = Vec::new();
    for (_, list) in super::golden_files() {
        entries.extend(list);
    }
    entries.extend(picture_entries());
    let mut by_name: BTreeMap<&str, usize> = BTreeMap::new();
    for (index, entry) in entries.iter().enumerate() {
        if by_name.insert(entry.name.as_str(), index).is_some() {
            problems.push(format!(
                "the entry {:?} is built twice for the page pictures",
                entry.name
            ));
        }
    }

    let frames_folder = Path::new(env!("CARGO_TARGET_TMPDIR")).join("golden/pictures");
    std::fs::create_dir_all(&frames_folder)
        .expect("the picture frame folder is made under the target tmpdir");

    let mut stems: Vec<&str> = Vec::new();
    for pic in &pics {
        let stem = pic.stem();
        if stems.contains(&stem) {
            problems.push(format!(
                "the picture stem {stem} is named twice in pages.json"
            ));
        }
        stems.push(stem);
        let Some(&index) = by_name.get(pic.entry.as_str()) else {
            problems.push(format!(
                "pages.json names the entry {:?} for {} and no golden entry builds it",
                pic.entry, pic.file
            ));
            continue;
        };
        let text = frame_text(pic, &entries[index]);
        let frame_path = frames_folder.join(format!("{stem}.ans"));
        std::fs::write(&frame_path, &text).expect("the picture frame writes");
        let picture = pages_folder
            .join(&pic.folder)
            .join("screenshots")
            .join(&pic.file);
        match std::fs::read(&picture) {
            Ok(bytes) => {
                let sum = stamp(&text);
                if !bytes.windows(sum.len()).any(|part| part == sum.as_bytes()) {
                    problems.push(format!(
                        "the picture {} of the page {} was not drawn from the frames of today",
                        pic.file, pic.folder
                    ));
                }
            }
            Err(_) => problems.push(format!(
                "design-system/pages/{}/screenshots/{} is missing",
                pic.folder, pic.file
            )),
        }
    }

    let mut listed: BTreeMap<&str, Vec<&str>> = BTreeMap::new();
    for pic in &pics {
        listed
            .entry(pic.folder.as_str())
            .or_default()
            .push(pic.file.as_str());
    }
    if let Ok(entries) = std::fs::read_dir(&pages_folder) {
        for entry in entries.filter_map(Result::ok) {
            if !entry.path().is_dir() {
                continue;
            }
            let Ok(folder) = entry.file_name().into_string() else {
                continue;
            };
            let Some(files) = listed.get(folder.as_str()) else {
                problems.push(format!(
                    "design-system/pages/{folder} is not named in pages.json"
                ));
                continue;
            };
            for file in screenshot_files(&entry.path().join("screenshots")) {
                if !files.contains(&file.as_str()) {
                    problems.push(format!(
                        "design-system/pages/{folder}/screenshots/{file} is not listed in pages.json"
                    ));
                }
            }
        }
    }

    assert!(
        problems.is_empty(),
        "the page pictures:\n{}\nrun the gallery and golden tests, then run \
         component_pictures.py on the target tmp folder",
        problems.join("\n")
    );
}
