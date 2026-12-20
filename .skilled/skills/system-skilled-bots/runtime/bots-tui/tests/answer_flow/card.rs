// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Flow Card Tests
// ───────────────────────────────────────────────────────────────────

//! The answer given on the bot page's card: an arrow rests the cursor on a row, the first `Enter`
//! arms it and writes nothing, the second writes one answer keyed to the card's own item, and the
//! receipt names the bot that received it.

use super::support::*;
use bots_tui::app::App;
use bots_tui::ids::{BotId, ItemId};
use bots_tui::keys::Key;
use bots_tui::model::{Grant, ItemState};
use bots_tui::state::{Msg, Phase, Read};
use ratatui::backend::TestBackend;

/// Walks the next-waiting key to one item's card and checks the cursor landed there with nothing
/// armed.
fn land(app: &mut App<'_, TestBackend>, id: &str) {
    select(app, id);
    assert!(app.settle(SETTLE), "the page reads land");
    let open = app
        .state
        .overlay
        .as_ref()
        .expect("the card holds the prompt");
    assert_eq!(open.item_id, ItemId(id.to_string()));
    assert!(app.state.overlay_view.on_card);
    assert_eq!(app.state.overlay_view.armed, None);
}

/// The item the card's `Enter` armed, absent while nothing is armed.
fn armed(app: &App<'_, TestBackend>) -> Option<String> {
    app.state.overlay_view.armed.as_ref().map(|id| id.0.clone())
}

/// An arrow rests the cursor on `Approve once`, the first `Enter` arms it and writes nothing; the
/// second writes that one answer, and every answer key while it is out writes nothing more.
#[test]
fn enter_twice_arms_then_sends_one_approval() {
    flow("af-card-enter-twice", "ok", |app, fx| {
        land(app, HELLO);
        assert_eq!(press(app, Key::Down), None);
        assert!(
            frame_text(&draw(app)).contains("❯ 1 Approve once"),
            "{:#?}",
            draw(app)
        );

        assert_eq!(press(app, Key::Enter), None);
        assert!(app.settle(SETTLE));
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
        assert_eq!(armed(app).as_deref(), Some(HELLO));
        assert!(
            frame_text(&draw(app)).contains("REVIEW Approve once"),
            "{:#?}",
            draw(app)
        );

        assert_eq!(press(app, Key::Enter), None);
        assert_eq!(phase(app), Some(Phase::Sending));
        for key in [Key::Enter, Key::Char('y'), Key::Char('n'), Key::Char('1')] {
            assert_eq!(press(app, key), None, "{key:?} sends nothing");
        }
        assert!(app.settle(SETTLE), "the answer lands");
        assert_eq!(answers(fx), vec![answer_line(fx, "once", HELLO, "approve")]);
    });
}

/// An item whose expiry has passed while the list still shows it open takes no answer: neither
/// `Enter` nor a digit arms it, nothing is written and the card says why.
#[test]
fn an_expired_item_never_arms() {
    flow("af-card-expired", "ok", |app, fx| {
        land(app, HELLO);
        let until = app
            .state
            .overlay
            .as_ref()
            .map(|open| open.item.expires_at.clone())
            .expect("the card holds the prompt");
        let past = bots_tui::model::parse_utc(&until).expect("the fixture's expiry parses") + 1;
        app.handle(Msg::Tick { now: past });
        for key in [Key::Enter, Key::Char('1'), Key::Enter] {
            assert_eq!(press(app, key), None, "{key:?} sends nothing");
        }
        assert_eq!(armed(app), None);
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
        let drawn = draw(app);
        assert!(frame_text(&drawn).contains("takes no answer"), "{drawn:#?}");
        // The status bar offers no key that would arm or send on it.
        let bar = drawn.last().cloned().unwrap_or_default();
        for label in ["Enter arm", "1-9 pick", "t type", "n deny"] {
            assert!(
                !bar.contains(label),
                "{label} offered on an expired item: {bar:?}"
            );
        }
    });
}

/// A withdrawn question card draws its state word and cause, never arms, and offers only Esc; an
/// `item-withdrawn` refusal on an open card takes it to gone with the cause named.
#[test]
fn a_withdrawn_item_never_arms() {
    flow("af-card-withdrawn", "ok", |app, fx| {
        land(app, HELLO);
        let mut rows = app.state.inbox.rows.clone();
        for item in &mut rows {
            if item.id == ItemId(HELLO.to_string()) {
                item.state = ItemState::Withdrawn;
                item.withdrawn_cause = Some("approval-changed".to_string());
            }
        }
        inject_inbox(app, rows);
        assert_eq!(phase(app), Some(Phase::Gone));
        assert_eq!(armed(app), None);
        for key in [Key::Enter, Key::Char('1'), Key::Char('t'), Key::Enter] {
            assert_eq!(press(app, key), None, "{key:?} sends nothing");
        }
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
        let drawn = draw(app);
        let text = frame_text(&drawn);
        assert!(text.contains("Withdrawn"), "{drawn:#?}");
        assert!(text.contains("approval changed"), "{drawn:#?}");
        assert!(text.contains("Esc leaves the card"), "{drawn:#?}");
        let bar = drawn.last().cloned().unwrap_or_default();
        for label in ["Enter arm", "Enter Send", "1-9 pick", "t type", "n deny"] {
            assert!(
                !bar.contains(label),
                "{label} offered on a withdrawn item: {bar:?}"
            );
        }
    });

    flow(
        "af-card-withdrawn-refusal",
        "refuse-item-withdrawn",
        |app, fx| {
            land(app, HELLO);
            assert_eq!(press(app, Key::Down), None);
            assert_eq!(press(app, Key::Enter), None);
            assert_eq!(armed(app).as_deref(), Some(HELLO));
            assert_eq!(press(app, Key::Enter), None);
            assert!(app.settle(SETTLE), "the refusal lands");
            assert_eq!(phase(app), Some(Phase::Gone));
            assert_eq!(answers(fx), vec![answer_line(fx, "once", HELLO, "approve")]);
            let drawn = draw(app);
            let text = frame_text(&drawn);
            assert!(text.contains("Withdrawn"), "{drawn:#?}");
            assert!(text.contains("approval changed"), "{drawn:#?}");
            assert_eq!(press(app, Key::Enter), None);
            assert!(app.settle(SETTLE));
            assert_eq!(answers(fx).len(), 1);
        },
    );
}

/// A refresh between the two presses that moves the inbox and its selection to another item still
/// sends the armed answer to the card's own item, and one that closes the item sends nothing.
#[test]
fn refresh_between_presses_never_answers_another_item() {
    flow("af-card-refresh-reorders", "ok", |app, fx| {
        land(app, HELLO);
        assert_eq!(press(app, Key::Down), None);
        assert_eq!(press(app, Key::Enter), None);
        assert_eq!(armed(app).as_deref(), Some(HELLO));
        let mut rows = rows_without(app, HELLO);
        let hello = app
            .state
            .inbox
            .rows
            .iter()
            .find(|item| item.id == ItemId(HELLO.to_string()))
            .cloned()
            .expect("the fixture lists the item");
        rows.push(hello);
        inject_inbox(app, rows);
        app.state.chat_view.scroll_from_bottom = 0;

        assert_eq!(press(app, Key::Enter), None);
        assert!(app.settle(SETTLE), "the answer lands");
        assert_eq!(answers(fx), vec![answer_line(fx, "once", HELLO, "approve")]);
    });

    flow("af-card-refresh-closes", "ok", |app, fx| {
        land(app, HELLO);
        assert_eq!(press(app, Key::Down), None);
        assert_eq!(press(app, Key::Enter), None);
        let rows = rows_without(app, HELLO);
        inject_inbox(app, rows);
        assert_eq!(phase(app), Some(Phase::Gone));
        assert_eq!(armed(app), None, "a closed item stays armed nowhere");
        assert!(
            frame_text(&draw(app)).contains("Answered elsewhere"),
            "{:#?}",
            draw(app)
        );

        assert_eq!(press(app, Key::Enter), None);
        assert!(app.settle(SETTLE));
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
    });
}

/// An item that expires while armed takes back the arming and says it expired, and the second
/// `Enter` writes nothing.
#[test]
fn expired_while_armed_writes_nothing() {
    flow("af-card-expired-while-armed", "ok", |app, fx| {
        land(app, HELLO);
        assert_eq!(press(app, Key::Down), None);
        assert_eq!(press(app, Key::Enter), None);
        assert_eq!(armed(app).as_deref(), Some(HELLO));
        let mut rows = app.state.inbox.rows.clone();
        for item in &mut rows {
            if item.id == ItemId(HELLO.to_string()) {
                item.state = ItemState::Expired;
            }
        }
        inject_inbox(app, rows);
        assert_eq!(armed(app), None);
        assert!(
            frame_text(&draw(app)).contains("Expired"),
            "{:#?}",
            draw(app)
        );

        assert_eq!(press(app, Key::Enter), None);
        assert!(app.settle(SETTLE));
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
    });
}

/// An `Enter` that reaches the composer types or sends chat, never an answer, while the bot's
/// question stands on the page above it.
#[test]
fn composer_never_answers() {
    flow("af-card-composer-never-answers", "ok", |app, fx| {
        land(app, HELLO);
        assert_eq!(press(app, Key::Esc), None, "Esc leaves the card");
        assert!(app.state.overlay.is_none());
        // The fake CLI's own `show` read lists no question, so the page reads the fixture
        // timeline that holds this one, as a real read would.
        let bot = BotId("hello".to_string());
        let shown = include_str!("../fixtures/payloads/show-hello.json");
        let payload = bots_tui::cli::parse_timeline(&bot, shown).expect("the fixture parses");
        let generation = app.state.timelines.generation;
        app.handle(Msg::Shown {
            bot,
            generation,
            outcome: Ok(Read {
                payload,
                warning: None,
            }),
        });
        assert!(
            frame_text(&draw(app)).contains("Ship the release?"),
            "the read-only card stays on the page: {:#?}",
            draw(app)
        );

        assert_eq!(press(app, Key::Enter), None, "Enter opens the composer");
        assert_eq!(press(app, Key::Enter), None, "an empty draft sends nothing");
        type_text(app, "y");
        assert_eq!(press(app, Key::Enter), None, "the draft goes to the chat");
        assert!(app.settle(SETTLE));
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
        assert!(
            fx.logged().iter().any(|line| line.starts_with("chat")),
            "{:?}",
            fx.logged()
        );
    });
}

/// A landed answer leaves a receipt naming the answered bot, and that bot stays
/// shown, so the selection follows it out of the group of bots that need you.
#[test]
fn receipt_names_the_bot_and_keeps_the_next_question() {
    flow("af-card-receipt", "ok", |app, fx| {
        land(app, HELLO);
        press(app, Key::Down);
        press(app, Key::Enter);
        press(app, Key::Enter);
        assert!(app.settle(SETTLE), "the answer lands");
        assert_eq!(answers(fx), vec![answer_line(fx, "once", HELLO, "approve")]);

        assert!(app.state.overlay.is_none());
        assert_eq!(app.state.chat_view.bot, Some(BotId("hello".to_string())));
        let receipt = app
            .state
            .receipt
            .as_ref()
            .expect("the answer left a receipt");
        assert_eq!(receipt.words, "Approved once");
        assert_eq!(
            receipt.next.as_ref().map(|(bot, _)| bot.as_str()),
            Some("digest")
        );
        let text = frame_text(&draw(app));
        assert!(text.contains("✓ Approved once for hello"), "{text}");

        // The next-waiting key goes there.
        land(app, DIGEST);
    });
}

/// On a choice the first `Enter` arms nothing, a digit arms that reply, and `Enter` sends it.
#[test]
fn a_digit_arms_a_choice_and_enter_sends_it() {
    flow("af-card-choice", "ok", |app, fx| {
        land(app, HELLO);
        press(app, Key::Alt('n'));
        assert!(app.settle(SETTLE));
        assert_eq!(
            app.state
                .overlay
                .as_ref()
                .map(|open| open.item_id.0.as_str()),
            Some(DIGEST)
        );
        assert_eq!(press(app, Key::Enter), None);
        assert_eq!(armed(app), None, "a choice arms nothing by itself");
        assert_eq!(press(app, Key::Char('2')), None);
        assert!(app.settle(SETTLE));
        assert!(
            answers(fx).is_empty(),
            "a digit only arms: {:?}",
            answers(fx)
        );
        assert_eq!(armed(app).as_deref(), Some(DIGEST));
        assert_eq!(press(app, Key::Enter), None);
        assert!(app.settle(SETTLE), "the answer lands");
        assert_eq!(answers(fx), vec![answer_line(fx, "once", DIGEST, "chat")]);
    });
}

/// The grant is armed only when picked, its armed `Enter` opens the confirm line and writes
/// nothing, and only the confirm writes the standing approval.
#[test]
fn a_grant_on_the_card_keeps_its_confirm_step() {
    flow("af-card-grant", "ok", |app, fx| {
        let mut rows = app.state.inbox.rows.clone();
        for item in &mut rows {
            if item.id == ItemId(HELLO.to_string()) {
                item.grants = Some(Grant {
                    kind: "send".to_string(),
                    rung: "kind".to_string(),
                });
            }
        }
        inject_inbox(app, rows);
        land(app, HELLO);
        assert!(app
            .state
            .overlay
            .as_ref()
            .is_some_and(|open| open.item.grants.is_some()));
        assert_eq!(press(app, Key::Char('2')), None);
        assert_eq!(armed(app).as_deref(), Some(HELLO));
        assert_eq!(press(app, Key::Enter), None);
        assert!(app.state.overlay_view.confirm, "the confirm line opens");
        assert!(app.settle(SETTLE));
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
        assert_eq!(press(app, Key::Enter), None);
        assert!(app.settle(SETTLE), "the grant lands");
        assert_eq!(
            answers(fx),
            vec![format!(
                "answer --scope always --expires 1 --repo {} -- {HELLO} approve",
                fx.dir.display()
            )]
        );
    });
}

/// The next-waiting key opens a question on another bot's page before that bot's conversation has
/// loaded. When a conversation newer than the question lands, the card stays in view and the
/// footer offers its keys. Paged off the card to the newest turn, the footer stops offering them
/// and `Enter` brings the card back rather than arming a reply the operator cannot see.
fn the_card_outlasts_a_conversation_that_lands_after_it(cols: u16, rows: u16) {
    flow(
        &format!("af-card-outlasts-the-conversation-{cols}x{rows}"),
        "ok",
        |app, _fx| {
            app.handle(Msg::Resize { cols, rows });
            select(app, DIGEST);
            assert!(app.settle(SETTLE), "digest's page reads land");
            select(app, HELLO);
            land_conversation_past_the_question(app);
            let drawn = draw_at(app, cols, rows);
            let text = frame_text(&drawn);
            let footer = drawn.last().expect("the frame has rows");
            assert!(
                !bots_tui::layout::chat::card_lines_shown(&app.state).is_empty()
                    && text.contains("Ship the release?"),
                "the pinned card draws at {cols}x{rows}: {drawn:#?}"
            );
            assert!(
                text.contains("hello asks"),
                "the card's head draws at {cols}x{rows}: {drawn:#?}"
            );
            assert!(
                footer.contains("Enter arm"),
                "the footer offers the drawn card's keys: {footer:?}"
            );

            // Paged down to the newest turn, the pinned card stays at the foot of the page, drawn
            // once, and the newer turns stand above it.
            for _ in 0..500 {
                if app.state.chat_view.scroll_from_bottom == 0 {
                    break;
                }
                press(app, Key::PageDown);
            }
            assert_eq!(app.state.chat_view.scroll_from_bottom, 0);
            let drawn = draw_at(app, cols, rows);
            let text = frame_text(&drawn);
            let footer = drawn.last().expect("the frame has rows");
            assert_eq!(
                text.matches("Ship the release?").count(),
                1,
                "the pinned card draws once at {cols}x{rows}: {drawn:#?}"
            );
            assert!(
                !bots_tui::layout::chat::card_lines_shown(&app.state).is_empty(),
                "the pinned card stays at the foot at {cols}x{rows}: {drawn:#?}"
            );
            assert!(footer.contains("Enter arm"), "{footer:?}");

            // Scrolled up off the card, the footer stops offering its keys and Enter brings the
            // card back rather than arming a reply the operator cannot see.
            for _ in 0..500 {
                if bots_tui::layout::chat::card_lines_shown(&app.state).is_empty() {
                    break;
                }
                press(app, Key::PageUp);
            }
            assert!(
                bots_tui::layout::chat::card_lines_shown(&app.state).is_empty(),
                "the page moved off the card at {cols}x{rows}: {:#?}",
                draw_at(app, cols, rows)
            );
            let off = draw_at(app, cols, rows);
            let off_footer = off.last().cloned().unwrap_or_default();
            assert!(!off_footer.contains("Enter arm"), "{off_footer:?}");
            assert_eq!(press(app, Key::Enter), None);
            assert_eq!(armed(app), None, "Enter armed a reply off the screen");
            let drawn = draw_at(app, cols, rows);
            assert!(
                frame_text(&drawn).contains("Ship the release?"),
                "Enter brings the card back: {drawn:#?}"
            );
        },
    );
}
#[test]
fn the_card_outlasts_a_newer_conversation_on_a_short_screen() {
    the_card_outlasts_a_conversation_that_lands_after_it(60, 14);
}

#[test]
fn the_card_outlasts_a_newer_conversation_at_the_reference_size() {
    the_card_outlasts_a_conversation_that_lands_after_it(80, 24);
}

/// On a screen too short for the whole card, each arrow brings the reply the cursor lands on into
/// view, the arming Enter draws what it armed, and the second Enter writes that reply once. The
/// footer never offers a send while nothing it would send is drawn.
fn the_cursor_stays_in_view_on_a_short_card(cols: u16, rows: u16) {
    flow(
        &format!("af-card-cursor-in-view-{cols}x{rows}"),
        "ok",
        |app, fx| {
            app.handle(Msg::Resize { cols, rows });
            land(app, HELLO);
            let footer = |app: &App<'_, TestBackend>| {
                draw_at(app, cols, rows).last().cloned().unwrap_or_default()
            };
            for _ in 0..2 {
                assert_eq!(press(app, Key::Down), None);
                let cursor = app.state.overlay_view.cursor;
                assert!(
                    bots_tui::layout::chat::card_shows(&app.state, cursor, false),
                    "the reply at {cursor:?} and the question draw at {cols}x{rows}: {:#?}",
                    draw_at(app, cols, rows)
                );
            }
            let drawn = draw_at(app, cols, rows);
            assert!(
                drawn.iter().any(|row| row.contains("\u{276f} 2  Deny")),
                "the cursor row draws at {cols}x{rows}: {drawn:#?}"
            );

            assert_eq!(press(app, Key::Enter), None);
            assert_eq!(armed(app).as_deref(), Some(HELLO));
            assert!(answers(fx).is_empty(), "{:?}", answers(fx));
            let drawn = draw_at(app, cols, rows);
            let footer_row = drawn.last().cloned().unwrap_or_default();
            assert!(
                drawn
                    .iter()
                    .any(|row| pane_part(row).contains("\u{276f} 2  Deny")),
                "the armed reply draws at {cols}x{rows}: {drawn:#?}"
            );
            if rows >= 16 {
                assert!(
                    frame_text(&drawn).contains("REVIEW Deny"),
                    "the armed status draws at {cols}x{rows}: {drawn:#?}"
                );
            }
            assert!(footer_row.contains("Enter Send denial"), "{footer_row:?}");

            // Paged away from the armed reply, the footer stops offering the send, and Enter
            // brings the reply back rather than send what the operator cannot see.
            assert_eq!(press(app, Key::PageUp), None);
            let cursor = app.state.overlay_view.cursor;
            assert!(
                !bots_tui::layout::chat::card_shows(&app.state, cursor, false),
                "the page moved off the armed reply at {cols}x{rows}: {:#?}",
                draw_at(app, cols, rows)
            );
            assert!(!footer(app).contains("Enter Send"), "{:?}", footer(app));
            assert_eq!(press(app, Key::Enter), None);
            assert!(answers(fx).is_empty(), "{:?}", answers(fx));
            assert_eq!(armed(app).as_deref(), Some(HELLO));
            assert!(
                bots_tui::layout::chat::card_shows(&app.state, cursor, false),
                "Enter brought the armed reply back at {cols}x{rows}: {:#?}",
                draw_at(app, cols, rows)
            );
            assert!(footer(app).contains("Enter Send"), "{:?}", footer(app));

            assert_eq!(press(app, Key::Enter), None);
            assert!(app.settle(SETTLE), "the answer lands");
            assert_eq!(answers(fx), vec![answer_line(fx, "deny", HELLO, "deny")]);
        },
    );
}

#[test]
fn the_cursor_stays_in_view_at_60x14() {
    the_cursor_stays_in_view_on_a_short_card(60, 14);
}

#[test]
fn the_cursor_stays_in_view_at_70x16() {
    the_cursor_stays_in_view_on_a_short_card(70, 16);
}

/// The page rows of one frame as one text, the sidebar and wrapped rows joined with one space, so
/// a phrase can be looked for wherever it is drawn.
fn frame_text(drawn: &[String]) -> String {
    let joined: String = drawn
        .iter()
        .map(|row| pane_part(row).to_string())
        .collect::<Vec<_>>()
        .join(" ");
    joined.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// One open question of `hello`, asked at `at`.
fn hello_item(id: &str, at: &str, question: &str) -> bots_tui::model::InboxItem {
    bots_tui::model::InboxItem {
        id: ItemId(id.to_string()),
        bot_id: "hello".to_string(),
        question: question.to_string(),
        state: ItemState::Open,
        at: at.to_string(),
        options: vec!["yes".to_string(), "no".to_string()],
        expires_at: "2099-01-01T00:00:00.000Z".to_string(),
        ..bots_tui::model::InboxItem::default()
    }
}

/// A bot with two open questions pins the older one as one numbered card at the bottom of its
/// conversation and keeps the newer one in the timeline, each drawn once; Alt+N pressed on
/// another tab focuses the owning tab on that card.
#[test]
fn card_pinned_once_at_the_bottom_and_alt_n_focuses_its_tab() {
    use bots_tui::ids::Surface;
    use bots_tui::model::{ItemEntry, StatusPayload, TimelineEntry, TimelinePayload};
    use bots_tui::state::{Payload, Size, State};
    use bots_tui::update::tabs::open_or_focus;
    use bots_tui::update::update;

    let now = bots_tui::model::parse_utc("2026-11-25T21:14:04.000Z").expect("the instant parses");
    let mut state = State {
        size: Size {
            cols: 120,
            rows: 32,
        },
        now,
        ..State::default()
    };
    state.chat.last_ok_at = Some(now);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    let status: StatusPayload =
        serde_json::from_str(include_str!("../fixtures/payloads/status.json"))
            .expect("the status fixture parses");
    let older = hello_item("i-old", "2026-11-25T21:00:00.000Z", "Ship the release?");
    let newer = hello_item("i-new", "2026-11-25T21:10:00.000Z", "Tag it as stable?");
    for (surface, payload) in [
        (Surface::Status, Payload::Status(status)),
        (
            Surface::Inbox,
            Payload::Inbox(vec![older.clone(), newer.clone()]),
        ),
    ] {
        let generation = match surface {
            Surface::Status => {
                state.status.generation += 1;
                state.status.generation
            }
            _ => {
                state.inbox.generation += 1;
                state.inbox.generation
            }
        };
        bots_tui::update::reads::on_fetched(
            &mut state,
            surface,
            generation,
            Ok(Read {
                payload,
                warning: None,
            }),
        );
    }
    open_or_focus(&mut state, "hello");
    let entry = |item: &bots_tui::model::InboxItem| {
        TimelineEntry::Item(ItemEntry {
            id: item.id.clone(),
            at: item.at.clone(),
            question: item.question.clone(),
            state: ItemState::Open,
            options: item.options.clone(),
            expires_at: item.expires_at.clone(),
            ..ItemEntry::default()
        })
    };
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
                    entries: vec![entry(&older), entry(&newer)],
                }),
                warning: None,
            }),
        },
    );
    let drawn = frame_lines(&state, 120, 32);
    let rows_with = |needle: &str| -> Vec<usize> {
        drawn
            .iter()
            .enumerate()
            .filter(|(_, row)| {
                row.split_once('│')
                    .is_some_and(|(_, page)| page.contains(needle))
            })
            .map(|(at, _)| at)
            .collect()
    };
    let pinned = rows_with("Ship the release?");
    let other = rows_with("Tag it as stable?");
    assert_eq!(
        pinned.len(),
        1,
        "the pinned question draws once: {drawn:#?}"
    );
    assert_eq!(other.len(), 1, "the other question draws once: {drawn:#?}");
    assert!(
        pinned[0] > other[0],
        "the pinned card stands last: {drawn:#?}"
    );
    let composer = rows_with("Enter to type");
    assert_eq!(rows_with("Today"), [6], "{drawn:#?}");
    assert!(
        composer.first().is_some_and(|row| *row > pinned[0] + 4),
        "spare rows follow the pinned card: {drawn:#?}"
    );
    assert!(rows_with("1 yes").iter().any(|row| *row > pinned[0]));
    // Alt+N from another tab focuses the owning tab on its card.
    open_or_focus(&mut state, "digest");
    update(&mut state, Msg::Key(Key::Alt('n')));
    assert_eq!(state.chat_view.bot, Some(BotId("hello".to_string())));
    let open: Vec<String> = bots_tui::state::tab_order(&state)
        .into_iter()
        .map(|bot| bot.0)
        .collect();
    assert_eq!(open, vec!["hello", "digest"]);
    assert!(state.overlay_view.on_card);
    assert_eq!(
        state.overlay.as_ref().map(|open| open.item_id.clone()),
        Some(ItemId("i-old".to_string()))
    );
}

/// Draws the whole frame and returns each row's text.
fn frame_lines(state: &bots_tui::state::State, cols: u16, rows: u16) -> Vec<String> {
    let mut terminal =
        ratatui::Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
    terminal
        .draw(|frame| bots_tui::screens::draw(frame, state, &bots_tui::Options::default()))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer();
    (0..rows)
        .map(|y| (0..cols).map(|x| buffer[(x, y)].symbol()).collect())
        .collect()
}

/// The open card stands on the input: its bottom border sits directly above the notice row, with
/// no composer rule between them, the rows a short conversation leaves over stand above the card,
/// and the schedule line still leads the page.
#[test]
fn the_open_card_stands_directly_above_the_notice() {
    flow("af-card-pinned-to-the-input", "ok", |app, fx| {
        land(app, HELLO);
        for drawn in [draw(app), draw_wide(app)] {
            let rows = drawn.len();
            let bottom = drawn
                .iter()
                .rposition(|row| pane_part(row).trim_start().starts_with('\u{2514}'))
                .expect("the card's bottom border");
            // The notice, then the screen's rule and the status bar close the frame.
            assert_eq!(bottom, rows - 4, "{drawn:#?}");
            assert!(
                pane_part(&drawn[bottom + 1])
                    .trim_start()
                    .starts_with("Close the question"),
                "{drawn:#?}"
            );
            let title = drawn
                .iter()
                .position(|row| row.contains("\u{2500} DECISION"))
                .expect("the card's title");
            assert!(
                pane_part(&drawn[title - 1]).trim().is_empty(),
                "a spare row stands above the card: {drawn:#?}"
            );
            assert!(
                pane_part(&drawn[4]).trim_start().starts_with("Schedule"),
                "{drawn:#?}"
            );
        }
        assert!(answers(fx).is_empty());
    });
}
