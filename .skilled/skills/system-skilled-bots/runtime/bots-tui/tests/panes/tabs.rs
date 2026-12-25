// ───────────────────────────────────────────────────────────────────
// MODULE: Bot Tabs
// ───────────────────────────────────────────────────────────────────

//! The bots open as tabs in the state: opening, focusing, switching back to a page as it was left,
//! closing, a bot that leaves the board. No view draws the tabs above the page: the bots list
//! layer and the slash commands reach the other bots, so the layer's rows are what these sizes
//! and names draw at.

use bots_tui::ids::{BotId, Surface};
use bots_tui::keys::Key;
use bots_tui::model::{BoardRow, StatusRow, TimelinePayload};
use bots_tui::screens::bot_panel::{hit_at, Hit};
use bots_tui::state::{
    tab_order, ChatMode, ChatOk, ChatSending, Effect, Group, Msg, Payload, Read, Size, State,
};
use bots_tui::update::tabs::{close_tab, open_or_focus};
use bots_tui::update::update;
use bots_tui::Options;

use super::support::*;

/// One bot id.
fn bot(id: &str) -> BotId {
    BotId(id.to_string())
}

/// A state at one size with the status and inbox fixtures landed and the mouse captured.
fn world(cols: u16, rows: u16) -> State {
    let mut state = base(cols, rows);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    // These cases read the tabs and the page under them, so the operator closed the questions.
    state.closed_questions = inbox_fixture().into_iter().map(|item| item.id).collect();
    state.mouse = true;
    state
}

/// Opens the bots in order, the last one left active.
fn open_all(state: &mut State, bots: &[&str]) {
    for id in bots {
        open_or_focus(state, id);
    }
}

/// The ids of the open tabs, in order.
fn order(state: &State) -> Vec<String> {
    tab_order(state).into_iter().map(|bot| bot.0).collect()
}

/// The bot the page shows.
fn active(state: &State) -> Option<String> {
    state.chat_view.bot.as_ref().map(|bot| bot.0.clone())
}

/// Adds a status row naming one bot the test opens.
fn add_bot(state: &mut State, id: &str) {
    state.status.rows.rows.push(StatusRow {
        kind: "bot".to_string(),
        bot_id: id.to_string(),
        ..StatusRow::default()
    });
}

/// The frame with the bots list open over the page, opened by its own key.
fn list_at(state: &State, cols: u16, rows: u16, opts: Options) -> Vec<String> {
    let mut state = state.clone();
    press(&mut state, Key::Alt('s'));
    draw_frame(&state, cols, rows, opts)
}

/// A board read naming these bots, as `bots list --json` prints them.
fn board(ids: &[&str]) -> Vec<BoardRow> {
    ids.iter()
        .map(|id| BoardRow {
            id: (*id).to_string(),
            group: "done".to_string(),
            ..BoardRow::default()
        })
        .collect()
}

/// The three tiers every size draws in: colour, sixteen colours and mono.
fn tiers() -> Vec<(&'static str, Options)> {
    vec![
        (
            "dark",
            Options {
                tier: bots_tui::style::look::Tier::C256,
                ..Options::default()
            },
        ),
        (
            "16-colour",
            Options {
                tier: bots_tui::style::look::Tier::C16,
                ..Options::default()
            },
        ),
        (
            "mono",
            Options {
                mono: true,
                ..Options::default()
            },
        ),
    ]
}

/// Opening a bot that already has a tab focuses that tab, and its page comes back with the
/// draft, the caret, the window and the composer mode it was left with.
#[test]
fn tabs_open_focuses_the_existing_tab_and_restores_its_page() {
    let mut state = world(120, 32);
    open_all(&mut state, &["digest"]);
    press(&mut state, Key::Enter);
    for c in "half a line".chars() {
        press(&mut state, Key::Char(c));
    }
    state.chat_view.scroll_from_bottom = 2;
    assert_eq!(state.chat_view.mode, ChatMode::Typing);
    open_or_focus(&mut state, "hello");
    assert_eq!(active(&state).as_deref(), Some("hello"));
    assert!(state.chat_view.draft.is_empty(), "a new tab starts empty");
    assert_eq!(state.chat_view.mode, ChatMode::Main);
    open_or_focus(&mut state, "digest");
    assert_eq!(order(&state), vec!["digest", "hello"], "no third tab");
    assert_eq!(active(&state).as_deref(), Some("digest"));
    assert_eq!(state.chat_view.draft, "half a line");
    assert_eq!(state.chat_view.caret, "half a line".chars().count());
    assert_eq!(state.chat_view.scroll_from_bottom, 2);
    assert_eq!(state.chat_view.mode, ChatMode::Typing);
}

/// A tab that comes back keeps the transcript it had, so its first frame needs no read, and a
/// read is still issued to bring it up to date.
#[test]
fn tabs_open_restores_the_transcript_without_waiting_for_a_read() {
    let mut state = world(120, 32);
    open_all(&mut state, &["hello"]);
    land(&mut state, Payload::Chat(chat_fixture()));
    let messages = state.chat.rows.messages.len();
    assert!(messages > 0);
    open_or_focus(&mut state, "digest");
    assert!(state.chat.rows.messages.is_empty());
    let effects = open_or_focus(&mut state, "hello");
    assert_eq!(state.chat.rows.messages.len(), messages);
    assert!(state.chat.last_ok_at.is_some());
    assert!(effects.iter().any(|effect| matches!(
        effect,
        Effect::Fetch {
            surface: Surface::Chat,
            ..
        }
    )));
}

/// A send that lands after its tab went to the background stays that bot's: the shown page is
/// not touched, and its tab reads its conversation again when it comes back.
#[test]
fn tabs_open_send_landing_after_its_tab_is_backgrounded() {
    let mut state = world(120, 32);
    open_all(&mut state, &["digest"]);
    state.chat_view.sending = Some(ChatSending {
        bot: bot("digest"),
        text: "ship it".to_string(),
        removed: 0,
        started_at: 0,
    });
    open_or_focus(&mut state, "hello");
    land(&mut state, Payload::Chat(chat_fixture()));
    let shown = state.chat.rows.clone();
    let effects = update(
        &mut state,
        Msg::ChatSent {
            bot: bot("digest"),
            conversation: None,
            text: "ship it".to_string(),
            outcome: Ok(ChatOk {
                code: 0,
                warning: None,
            }),
        },
    );
    assert_eq!(active(&state).as_deref(), Some("hello"));
    assert_eq!(state.chat.rows, shown, "the shown page took no turn");
    assert!(
        !effects.iter().any(|effect| matches!(
            effect,
            Effect::Fetch {
                surface: Surface::Chat,
                ..
            }
        )),
        "no read of the shown page for another bot's send"
    );
    let back = open_or_focus(&mut state, "digest");
    assert!(back.iter().any(|effect| matches!(
        effect,
        Effect::Fetch {
            surface: Surface::Chat,
            ..
        }
    )));
}

/// A refused send whose tab went to the background puts its line back in that tab's draft,
/// never in the shown one.
#[test]
fn tabs_open_refused_send_returns_to_its_own_tab() {
    let mut state = world(120, 32);
    open_all(&mut state, &["digest"]);
    state.chat_view.sending = Some(ChatSending {
        bot: bot("digest"),
        text: "ship it".to_string(),
        removed: 0,
        started_at: 0,
    });
    open_or_focus(&mut state, "hello");
    update(
        &mut state,
        Msg::ChatSent {
            bot: bot("digest"),
            conversation: None,
            text: "ship it".to_string(),
            outcome: Ok(ChatOk {
                code: 1,
                warning: None,
            }),
        },
    );
    assert!(state.chat_view.draft.is_empty(), "the shown draft stays");
    open_or_focus(&mut state, "digest");
    assert_eq!(state.chat_view.draft, "ship it");
}

/// A refused background send leaves the shown tab's recalled history index alone.
#[test]
fn tabs_background_refusal_keeps_the_shown_history_index() {
    let mut state = world(120, 32);
    open_all(&mut state, &["digest"]);
    state.chat_view.sending = Some(ChatSending {
        bot: bot("digest"),
        text: "ship it".to_string(),
        removed: 0,
        started_at: 0,
    });
    open_or_focus(&mut state, "hello");
    state.chat_view.history = vec!["older".to_string(), "newer".to_string()];
    state.chat_view.history_index = Some(0);
    state.chat_view.draft = "older".to_string();
    update(
        &mut state,
        Msg::ChatSent {
            bot: bot("digest"),
            conversation: None,
            text: "ship it".to_string(),
            outcome: Ok(ChatOk {
                code: 1,
                warning: None,
            }),
        },
    );
    assert_eq!(
        state.chat_view.history_index,
        Some(0),
        "a background refusal wiped the shown tab's recalled history line"
    );
}

/// Closing the last tab leaves the choose-a-bot page, neither leaving the screen nor opening the
/// closed bot again, even after the next status read.
#[test]
fn tabs_close_last_leaves_the_choose_a_bot_page() {
    let mut state = world(120, 32);
    open_all(&mut state, &["digest"]);
    close_tab(&mut state, &bot("digest"));
    assert!(order(&state).is_empty());
    assert_eq!(active(&state), None);
    state.status.generation += 1;
    let generation = state.status.generation;
    let effects = update(
        &mut state,
        Msg::Fetched {
            surface: Surface::Status,
            generation,
            outcome: Ok(Read {
                payload: Payload::Status(status_fixture()),
                warning: None,
            }),
        },
    );
    assert!(!effects
        .iter()
        .any(|effect| matches!(effect, Effect::Quit { .. })));
    assert_eq!(active(&state), None, "nothing reopened");
    let drawn = draw_frame(&state, 120, 32, Options::default()).join("\n");
    assert!(drawn.contains("No bot chosen"), "{drawn}");
}

/// Each bot's age stands on the same row as its name in the list layer, at the row's right edge,
/// and a bot that is switched off is idle and says so.
#[test]
fn narrow_panel_keeps_each_age_beside_its_name() {
    let mut state = world(80, 24);
    open_all(&mut state, &["archive"]);
    state
        .aliases
        .insert("hello".into(), "hello-with-a-long-name".into());
    let drawn = list_at(&state, 80, 24, Options::default());
    for (name, age) in [
        ("hello-with-a-long-name", "2m"),
        ("digest", "9m"),
        ("nightly-report", "4m"),
        ("archive", "1h"),
    ] {
        let row = drawn
            .iter()
            .find(|row| row.contains(&format!(" {name}")))
            .unwrap_or_else(|| panic!("{name} is not listed: {drawn:#?}"));
        assert!(
            row.trim_end().ends_with(age),
            "{name} keeps no age beside its name: {row:?}"
        );
    }
    // A bot that is switched off reads idle in the layer, the group's own word beside its mark.
    let row = drawn
        .iter()
        .find(|row| row.contains(" archive"))
        .expect("archive is listed");
    assert!(
        row.contains("\u{25cb}") && row.contains("Idle"),
        "a switched-off bot does not read idle: {row:?}"
    );
}

/// The picked and the background bots both keep their question rows under their own row in the
/// list layer, the headings keep their counts, and each click lands on the row drawn there.
#[test]
fn panel_tab_active_row_keeps_its_subtitle() {
    let mut state = world(120, 32);
    open_all(&mut state, &["hello", "digest"]);
    let mut open = state.clone();
    press(&mut open, Key::Alt('s'));
    let drawn = draw_frame(&open, 120, 32, Options::default());
    // The page stays in view above the list and may name a bot too.
    let place = bots_tui::screens::bot_panel::list_place(&open).rows;
    let listed = usize::from(place.y)..usize::from(place.bottom());
    let digest_row = listed
        .clone()
        .find(|row| drawn[*row].contains(" digest"))
        .expect("the layer lists digest");
    assert!(
        drawn[digest_row + 1].contains("Which channel?"),
        "{:?}",
        drawn[digest_row + 1]
    );
    let hello_row = listed
        .clone()
        .find(|row| drawn[*row].contains(" hello"))
        .expect("the layer lists hello");
    assert!(
        drawn[hello_row + 1].contains("Ship the release?"),
        "{:?}",
        drawn[hello_row + 1]
    );
    assert!(
        drawn.iter().any(|row| row.contains("NEEDS YOU  2")),
        "the headings keep their counts: {drawn:#?}"
    );
    // Each row's click hit names what the row draws: a bot's row means that bot, a question row
    // means the bot it stands under, a folded quiet heading means its group, and any other row
    // means nothing.
    for (index, row) in drawn.iter().enumerate() {
        let hit = hit_at(&open, index as u16);
        if !listed.contains(&index) {
            assert_eq!(hit, None, "row {index} is no row of the list: {row:?}");
            continue;
        }
        let named = ["digest", "hello", "nightly-report", "archive"]
            .into_iter()
            .find(|bot| row.contains(&format!(" {bot}")));
        match (named, hit) {
            (Some(bot), Some(Hit::Bot(id))) => assert_eq!(id, bot, "row {index}: {row:?}"),
            (Some(bot), other) => panic!("row {index} names {bot} but hits {other:?}: {row:?}"),
            (None, Some(Hit::Bot(id))) => assert!(
                row.starts_with("    "),
                "row {index} hits {id} but draws neither a name nor a question row: {row:?}"
            ),
            (None, Some(Hit::Group(group, _))) => {
                // Only a quiet group's heading takes a click, to fold the group or open it again.
                let words = match group {
                    Group::Scheduled => "SCHEDULED",
                    Group::Done => "DONE",
                    Group::Idle => "IDLE",
                    other => panic!("row {index} hits the non-quiet group {other:?}: {row:?}"),
                };
                assert!(
                    row.contains(words),
                    "row {index} hits {group:?} but draws no heading: {row:?}"
                );
            }
            (None, Some(Hit::Elsewhere(_))) => {}
            (None, None) => {}
        }
    }
}

/// With three tabs open and the help panel docked at 120x150 and at 200x150, no row of the frame
/// holds a close mark (U+00D7): the page keeps its rows under the panel, and nothing names the
/// open bots above it.
#[test]
fn no_close_mark_on_any_row_with_three_tabs_and_help_open() {
    for (cols, rows) in [(120u16, 150u16), (200, 150)] {
        let at = format!("{cols}x{rows}");
        let mut state = world(cols, rows);
        open_all(&mut state, &["digest", "hello", "nightly-report"]);
        state.help = Some(bots_tui::state::Help::default());
        let drawn = draw_frame(&state, cols, rows, Options::default());
        for (y, row) in drawn.iter().enumerate() {
            assert!(
                !row.contains('\u{d7}'),
                "{at}: row {y} holds a close mark: {row:?}"
            );
        }
    }
}

/// A conversation carries no duplicated chrome at any size or tier: no list title, no state words
/// beside a bot's name and no key legend, and the waiting cue stands once, in the foot.
#[test]
fn deduped_chrome_at_every_size_and_tier() {
    for (cols, rows) in [(120u16, 32u16), (80, 24), (70, 16), (60, 14)] {
        for (tier, opts) in tiers() {
            let mut state = world(cols, rows);
            open_all(&mut state, &["hello"]);
            land(&mut state, Payload::Chat(chat_fixture()));
            land_show(&mut state, "hello");
            let drawn = draw_frame(&state, cols, rows, opts);
            let at = format!("{cols}x{rows} {tier}");
            let text = drawn.join("\n");
            assert!(!text.contains("BOTS  4"), "{at}: {text}");
            assert!(!text.contains("Bots \u{b7}"), "{at}: {text}");
            for row in &drawn {
                assert!(!row.contains("asks:"), "{at}: {row}");
                assert!(!row.contains("Alt+N"), "{at}: {row}");
                assert!(!row.contains("Ctrl+N"), "{at}: {row}");
                assert!(!row.contains("Needs you \u{b7}"), "{at}: {row}");
                assert!(!row.contains("hello  Needs you"), "{at}: {row}");
                assert!(!row.contains("\u{2500} hello \u{2500}"), "{at}: {row}");
            }
            // The schedule line of a bot stands at most once, in the words the line prints today.
            let schedules = drawn
                .iter()
                .filter(|row| row.contains("every day at 09:00"))
                .count();
            assert!(schedules <= 1, "{at}: {schedules} schedule lines");
            // The waiting cue stands once, on the foot's first line, with the way to the list.
            let cue = drawn.iter().filter(|row| row.contains("needs you")).count();
            assert_eq!(cue, 1, "{at}: {text}");
            assert!(
                drawn[usize::from(rows) - 2].contains("/bots"),
                "{at}: {}",
                drawn[usize::from(rows) - 2]
            );
        }
    }
}

/// Ctrl+Right reaches every open tab in turn, whatever width the terminal draws at.
#[test]
fn ctrl_right_reaches_every_open_tab() {
    let mut state = world(60, 14);
    open_all(&mut state, &["digest", "hello", "nightly-report"]);
    open_or_focus(&mut state, "digest");
    for expected in ["hello", "nightly-report", "digest"] {
        press(&mut state, Key::CtrlRight);
        assert_eq!(active(&state).as_deref(), Some(expected));
    }
}

/// From the floor to a wide terminal, in every tier, the page and the open list layer draw
/// without a panic, and an overlong or a wide-character name is cut with the ellipsis rather
/// than past the frame.
#[test]
fn list_layer_size_sweep() {
    let overlong = "o".repeat(160);
    let wide = "\u{65e5}\u{672c}\u{8a9e}\u{306e}\u{9577}\u{3044}\u{540d}\u{524d}".repeat(24);
    for (cols, rows) in [
        (80u16, 24u16),
        (70, 16),
        (60, 14),
        (59, 14),
        (24, 8),
        (200, 60),
    ] {
        for (tier, opts) in tiers() {
            let at = format!("{cols}x{rows} {tier}");
            let mut state = world(cols, rows);
            open_all(&mut state, &["digest", "hello", "nightly-report"]);
            let drawn = draw_frame(&state, cols, rows, opts);
            assert_eq!(drawn.len(), usize::from(rows), "{at}");
            let drawn = list_at(&state, cols, rows, opts);
            assert_eq!(drawn.len(), usize::from(rows), "{at}");
            for (label, name) in [("overlong", &overlong), ("wide", &wide)] {
                let mut state = world(cols, rows);
                add_bot(&mut state, name);
                let drawn = list_at(&state, cols, rows, opts);
                assert_eq!(drawn.len(), usize::from(rows), "{at} {label}");
                // A name too long for its row is cut with the ellipsis at the frame's edge; a row
                // below the fold waits behind the scroll cue the list counts at its foot. A wide
                // character fills two cells, so the rows are read with their spaces squashed out.
                let head: String = name.chars().take(6).collect();
                let squashed = |row: &String| row.chars().filter(|c| *c != ' ').collect::<String>();
                match drawn.iter().find(|row| squashed(row).contains(&head)) {
                    Some(row) if !squashed(row).contains(name.as_str()) => assert!(
                        row.contains('\u{2026}') || row.contains("..."),
                        "{at} {label}: a long name is cut without its ellipsis: {row:?}"
                    ),
                    Some(_) => {}
                    None => assert!(
                        drawn.iter().any(|row| row.contains("more")),
                        "{at} {label}: no row is cut and no scroll cue is drawn: {drawn:#?}"
                    ),
                }
            }
        }
    }
}

/// A board read that leaves a bot out closes its tab and gives the page to the right neighbour,
/// or the left one at the end; a failed read closes nothing; a restart opens no old tab.
#[test]
fn tabs_removed_when_a_board_read_leaves_the_bot_out() {
    let mut state = world(120, 32);
    open_all(&mut state, &["digest", "hello", "nightly-report"]);
    open_or_focus(&mut state, "hello");
    land(
        &mut state,
        Payload::Board(board(&["digest", "nightly-report", "archive"])),
    );
    assert_eq!(order(&state), vec!["digest", "nightly-report"]);
    assert_eq!(active(&state).as_deref(), Some("nightly-report"));
    land(&mut state, Payload::Board(board(&["digest", "archive"])));
    assert_eq!(order(&state), vec!["digest"]);
    assert_eq!(active(&state).as_deref(), Some("digest"));
    fail(&mut state, Surface::Board);
    assert_eq!(
        order(&state),
        vec!["digest"],
        "a failed read closes nothing"
    );
    // A bot that comes back does not bring its tab back.
    land(
        &mut state,
        Payload::Board(board(&["digest", "hello", "archive"])),
    );
    assert_eq!(order(&state), vec!["digest"]);
    // A restart starts with no tab and opens only the startup bot.
    let mut fresh = bots_tui::state::start_state(None);
    fresh.size = Size {
        cols: 120,
        rows: 32,
    };
    fresh.status.generation = 1;
    update(
        &mut fresh,
        Msg::Fetched {
            surface: Surface::Status,
            generation: 1,
            outcome: Ok(Read {
                payload: Payload::Status(status_fixture()),
                warning: None,
            }),
        },
    );
    assert_eq!(order(&fresh).len(), 1, "{:?}", order(&fresh));
}

/// The `b` key and its picker are gone; a first visit with several bots and no remembered one
/// starts on the page with the bot the rules pick first shown in its own tab and the list closed;
/// the palette lists the open tab's named conversations and no entry per bot.
#[test]
fn b_key_removal_keeps_conversations_and_the_first_visit_ask() {
    let mut state = bots_tui::state::start_state(Some("/r/mine".to_string()));
    state.size = Size {
        cols: 120,
        rows: 32,
    };
    state.mouse = true;
    let mut payload = status_fixture();
    payload.checkout = serde_json::from_str(
        r#"{"identity": null, "bots": ["archive", "digest", "hello", "nightly-report"], "lastBot": null}"#,
    )
    .expect("the scope parses");
    state.status.generation = 1;
    update(
        &mut state,
        Msg::Fetched {
            surface: Surface::Status,
            generation: 1,
            outcome: Ok(Read {
                payload: Payload::Status(payload),
                warning: None,
            }),
        },
    );
    // A first visit starts on the page: the bot the rules pick first is shown in its own tab, and
    // the list stays closed, one key away.
    let neediest = bots_tui::state::bots_by_attention(&state)
        .first()
        .map(|row| row.bot_id.clone())
        .expect("the status read lists a bot");
    assert_eq!(
        active(&state).as_deref(),
        Some(neediest.as_str()),
        "a first visit shows one bot"
    );
    assert_eq!(state.zone, bots_tui::state::Zone::Pane);
    assert!(!state.list_open, "a first visit opens no list");
    assert_eq!(
        order(&state),
        vec![neediest.clone()],
        "a first visit opens only the shown bot's tab"
    );
    press(&mut state, Key::Char('b'));
    assert!(!state.list_open, "b opens no list");
    assert_eq!(
        state.zone,
        bots_tui::state::Zone::Pane,
        "b leaves the keys on the page"
    );
    let frame = draw_frame(&state, 120, 32, Options::default()).join("\n");
    assert!(!frame.contains(" b bot "), "{frame}");
    open_or_focus(&mut state, "hello");
    land(
        &mut state,
        Payload::Conversations(
            serde_json::from_str::<bots_tui::model::ConversationList>(include_str!(
                "../fixtures/payloads/chat-list.json"
            ))
            .expect("the list parses")
            .conversations,
        ),
    );
    press(&mut state, Key::Ctrl('p'));
    let menu = draw_frame(&state, 120, 32, Options::default()).join("\n");
    // The shown bot's page is open, so the menu offers to copy its chat.
    assert!(menu.contains("copy chat to the shell"), "{menu}");
    for other in ["open digest", "open archive", "open nightly-report"] {
        assert!(!menu.contains(other), "{other}: {menu}");
    }
    press(&mut state, Key::Esc);
    press(&mut state, Key::Char('?'));
    let help = draw_frame(&state, 120, 32, Options::default()).join("\n");
    assert!(!help.contains(" b bot "), "{help}");
    assert_eq!(order(&state), vec![neediest, "hello".to_string()]);
}

/// Lands `bot`'s `show` read from the fixture payload, so the page draws its schedule line.
fn land_show(state: &mut State, id: &str) {
    let payload: TimelinePayload =
        serde_json::from_str(include_str!("../fixtures/payloads/show-hello.json"))
            .expect("the show fixture parses");
    state.timelines.generation += 1;
    let generation = state.timelines.generation;
    update(
        state,
        Msg::Shown {
            bot: bot(id),
            generation,
            outcome: Ok(Read {
                payload: Payload::Timeline(payload),
                warning: None,
            }),
        },
    );
}

/// Walking the bots panel previews each bot without opening a tab for it, so the open tabs stay
/// as they were, and the preview gains its tab once its page takes the keys.
#[test]
fn a_panel_walk_opens_no_tab_until_the_page_takes_the_keys() {
    let mut state = world(120, 32);
    open_all(&mut state, &["digest"]);
    state.zone = bots_tui::state::Zone::Panel;
    let open = |state: &State| -> Vec<String> {
        state.tabs.open.iter().map(|bot| bot.0.clone()).collect()
    };
    for _ in 0..2 {
        press(&mut state, Key::Down);
        assert_eq!(open(&state), vec!["digest"], "the walk opened a tab");
    }
    let previewed = active(&state).expect("the walk shows a bot");
    assert_ne!(previewed, "digest");
    press(&mut state, Key::Enter);
    assert_eq!(state.zone, bots_tui::state::Zone::Pane);
    assert_eq!(open(&state), vec!["digest".to_string(), previewed]);
}
