// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Flow Card Tests
// ───────────────────────────────────────────────────────────────────

//! The answer given on the bot page's card: an arrow rests the cursor on a row, the first `Enter`
//! arms it and writes nothing, the second writes one answer keyed to the card's own item, and the
//! receipt names the bot that received it.

use super::common::fixture::Fixture;
use super::support::*;
use bots_tui::app::App;
use bots_tui::ids::{BotId, ItemId, Surface};
use bots_tui::keys::Key;
use bots_tui::model::{Grant, ItemState, Message, Transcript};
use bots_tui::state::{ChatMode, Msg, Payload, Phase, Read};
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
            resize(app, cols, rows);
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
                footer.contains("Type to answer") && !footer.contains("Enter arm"),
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
            assert!(
                footer.contains("Type to answer") && !footer.contains("Enter arm"),
                "{footer:?}"
            );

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
    the_card_outlasts_a_conversation_that_lands_after_it(80, 14);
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
            resize(app, cols, rows);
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
fn the_cursor_stays_in_view_at_80x14() {
    the_cursor_stays_in_view_on_a_short_card(80, 14);
}

#[test]
fn the_cursor_stays_in_view_at_80x16() {
    the_cursor_stays_in_view_on_a_short_card(80, 16);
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
    // The operator closed both questions, so the page draws its cards at rest.
    state.closed_questions = vec![older.id.clone(), newer.id.clone()];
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
        composer.first().is_some_and(|row| *row > pinned[0] + 5),
        "spare rows follow the pinned card: {drawn:#?}"
    );
    assert!(rows_with("1  yes").iter().any(|row| *row > pinned[0]));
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

/// A question no small window holds whole is answered from every small size: the number chooses,
/// `Enter` reads on to the end and then sends the answer that stands on the screen.
#[test]
fn a_long_question_is_answered_at_every_size() {
    for size in SMALL_SIZES.into_iter().chain([(80, 8), (79, 9)]) {
        let name = format!("af-long-picked-{}x{}", size.0, size.1);
        flow_at(&name, "ok", size, |app, fx| {
            let unseen = open_long(app);
            press(app, Key::Char('1'));
            enter_until_sent(app, fx, unseen, LONG_ANSWERS[0], LONG_ANSWERS[0]);
        });
    }
    // The smallest window holds a line of the question, a short answer and the send line.
    flow_at("af-long-picked-24x8", "ok", (24, 8), |app, fx| {
        let unseen = open_long(app);
        press(app, Key::Char('3'));
        enter_until_sent(app, fx, unseen, LONG_ANSWERS[2], LONG_ANSWERS[2]);
    });
}

/// Keys that arrive before the next frame answer nothing: not before a first frame, not while
/// part of the question was never drawn, not between choosing and the frame that shows the choice,
/// not after a resize and not once the question's words changed.
#[test]
fn a_burst_of_enter_sends_nothing_before_a_draw() {
    let burst = |app: &mut App<'_, TestBackend>| {
        for _ in 0..30 {
            assert_eq!(app.handle(Msg::Key(Key::Enter)), None);
        }
    };
    // No frame of the question was drawn at all.
    flow_at("af-burst-undrawn", "ok", (40, 24), |app, fx| {
        inject_inbox(app, vec![long_item()]);
        app.handle(Msg::Key(Key::Alt('n')));
        app.handle(Msg::Key(Key::Char('1')));
        burst(app);
        assert!(app.settle(SETTLE));
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
    });
    // The first frame drew only the question's head.
    flow_at("af-burst-unread", "ok", (40, 12), |app, fx| {
        open_long(app);
        press(app, Key::Char('1'));
        burst(app);
        assert!(app.settle(SETTLE));
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
        // The burst moved the page on by one step at most, so the reading goes on from there.
        app.draw();
        for _ in 0..40 {
            press(app, Key::Enter);
            if !app.state.pending_answers.is_empty() {
                break;
            }
        }
        assert!(app.settle(SETTLE), "the answer lands");
        assert_eq!(
            answers(fx),
            vec![answer_line(fx, "once", LONG, LONG_ANSWERS[0])]
        );
    });
    // The question was read, and the choice and its send arrive together.
    flow_at("af-burst-choice", "ok", (80, 24), |app, fx| {
        open_long(app);
        app.handle(Msg::Key(Key::Char('1')));
        burst(app);
        assert!(app.settle(SETTLE));
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
        app.draw();
        press(app, Key::Enter);
        assert!(app.settle(SETTLE));
        assert_eq!(
            answers(fx),
            vec![answer_line(fx, "once", LONG, LONG_ANSWERS[0])]
        );
    });
    // A resize between choosing and sending wraps the question anew.
    flow_at("af-burst-resize", "ok", (80, 24), |app, fx| {
        open_long(app);
        press(app, Key::Char('1'));
        app.handle(Msg::Resize { cols: 24, rows: 24 });
        burst(app);
        assert!(app.settle(SETTLE));
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
    });
    // A read between choosing and sending brings the same question with other words.
    flow_at("af-burst-text", "ok", (80, 24), |app, fx| {
        open_long(app);
        press(app, Key::Char('1'));
        let mut item = long_item();
        item.question = "Delete the branch?".to_string();
        inject_inbox(app, vec![item]);
        assert_eq!(armed(app), None, "the choice answered other words");
        burst(app);
        assert!(app.settle(SETTLE));
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
        assert!(page_words(app).contains("Delete the branch?"));
    });
}

/// An answer taller than the rows the smallest window has for it is read like the question: the
/// arrows and `Enter` move it, what was armed stays armed, and it is sent only once its last line
/// was drawn.
#[test]
fn an_answer_taller_than_its_room_is_read_to_its_end_before_it_is_sent() {
    flow_at("af-tall-answer", "ok", (24, 8), |app, fx| {
        let mut item = long_item();
        item.question = "Go?".to_string();
        inject_inbox(app, vec![item]);
        select(app, LONG);
        assert!(app.settle(SETTLE), "the page reads land");
        press(app, Key::Char('1'));
        assert!(page_words(app).contains("Widen the scope of 014 and keep"));
        assert!(!page_words(app).contains("building"));
        assert!(
            page_words(app).contains("Enter Read on"),
            "{}",
            page_words(app)
        );

        assert_eq!(press(app, Key::Down), None);
        assert_eq!(app.state.overlay_view.cursor, Some(0), "the answer scrolls");
        assert_eq!(armed(app).as_deref(), Some(LONG));
        assert!(page_words(app).contains("building"));
        assert_eq!(press(app, Key::Up), None);
        assert_eq!(press(app, Key::Up), None, "above the first line it moves");
        assert_eq!(armed(app), None);

        press(app, Key::Char('1'));
        for _ in 0..10 {
            if app.state.pending_answers.is_empty() {
                press(app, Key::Enter);
            }
        }
        assert!(app.settle(SETTLE), "the answer lands");
        assert_eq!(
            answers(fx),
            vec![answer_line(fx, "once", LONG, LONG_ANSWERS[0])]
        );
    });
}

/// A click takes the same way as the keys: it chooses at once, and a click on the chosen answer
/// reads on until the question was seen and then sends.
#[test]
fn a_click_reads_on_before_it_sends() {
    flow_at("af-click", "ok", (40, 12), |app, fx| {
        app.state.mouse = true;
        open_long(app);
        let click = |app: &mut App<'_, TestBackend>| {
            let size = app.state.size;
            let row = draw_at(app, size.cols, size.rows)
                .iter()
                .position(|row| row.contains("Stop the run"))
                .expect("the answer is drawn");
            app.handle(Msg::Click {
                column: 10,
                row: u16::try_from(row).expect("a row on the screen"),
            });
            show(app);
        };
        // The answer stands in the rows the list gives to the chosen one.
        press(app, Key::Char('3'));
        click(app);
        assert!(app.settle(SETTLE));
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
        for _ in 0..20 {
            if app.state.pending_answers.is_empty() && app.state.overlay.is_some() {
                click(app);
            }
        }
        assert!(app.settle(SETTLE), "the answer lands");
        assert_eq!(
            answers(fx),
            vec![answer_line(fx, "once", LONG, LONG_ANSWERS[2])]
        );
    });
}

/// A confirming question that leaves its own reply no row is drawn whole over the frames that read
/// it, and the mark of that reply never stands in place of its words.
#[test]
fn a_confirm_line_keeps_its_words_when_its_reply_has_no_row() {
    flow_at("af-confirm-short", "ok", (80, 12), |app, fx| {
        super::land_grant(app, HELLO);
        open(app, HELLO);
        press(app, Key::Char('2'));
        press(app, Key::Enter);
        assert!(app.state.overlay_view.confirm);
        let overlay = app.state.overlay.as_ref().expect("the question is open");
        let ask = bots_tui::layout::overlay::grant_confirm_text(&app.state, overlay)
            .expect("the confirm line asks");
        let mut read = String::new();
        for _ in 0..10 {
            let page = page_words(app);
            assert!(
                page.contains("2 Approve and stop") || !page.contains('\u{276f}'),
                "the mark stands at another line: {page}"
            );
            read.push_str(&page);
            read.push(' ');
            if !answers(fx).is_empty() || !app.state.pending_answers.is_empty() {
                break;
            }
            press(app, Key::Enter);
        }
        for word in ask.split_whitespace() {
            assert!(read.contains(word), "{word} was never drawn: {read}");
        }
        assert!(app.settle(SETTLE), "the grant lands");
        assert_eq!(answers(fx).len(), 1);
    });
}

/// A sheet over the card hides words, so a frame that draws one makes no record that the question
/// or the answer was seen, and no key can send while it stands.
#[test]
fn a_covered_question_counts_as_unread() {
    use bots_tui::layout::chat::{question_seen_after, reading};
    use bots_tui::state::State;

    type Cover = fn(&mut State);
    let covers: [(&str, Cover); 5] = [
        ("menu", |state| state.palette = Some(Default::default())),
        ("help", |state| state.help = Some(Default::default())),
        ("sheet", |state| state.health = Some(Default::default())),
        ("viewer", |state| state.viewer = Some(0)),
        ("fields", |state| state.chat_detail = true),
    ];
    for size in [(80, 24), (100, 40), (40, 24)] {
        flow_at("af-covered", "ok", size, |app, fx| {
            open_long(app);
            press(app, Key::Char('1'));
            let state = app.state.clone();
            for (name, cover) in &covers {
                app.state = state.clone();
                app.state.question_seen = None;
                cover(&mut app.state);
                let page = page_words(app);
                app.state.question_seen = question_seen_after(&app.state);
                let drawn = long_words().iter().all(|word| page.contains(word.as_str()));
                let read = reading(&app.state);
                assert!(drawn || !read.question, "{name} at {size:?}: {page}");
                assert!(
                    page.contains(LONG_ANSWERS[0]) || !read.answer,
                    "{name} at {size:?}: {page}"
                );
            }
            app.state = state;
            assert!(answers(fx).is_empty(), "{:?}", answers(fx));
        });
    }
}

/// Shows a bot's page the way the screen starts on it, the message box holding the keys, and lets
/// the loop take one tick, so its waiting question is on the page.
fn at_question(app: &mut App<'_, TestBackend>, bot: &str) {
    let bot = BotId(bot.to_string());
    app.state.tabs.open_tab(&bot);
    app.state.chat_view.bot = Some(bot);
    app.state.chat_view.mode = ChatMode::Typing;
    app.state.mouse = true;
    // One turn of the conversation, so the page draws its own lines and not the loading block.
    let generation = app.state.chat.generation;
    app.handle(Msg::Fetched {
        surface: Surface::Chat,
        generation,
        outcome: Ok(Read {
            payload: Payload::Chat(Transcript {
                messages: vec![Message {
                    id: "m1".to_string(),
                    text: "good morning".to_string(),
                    at: "2026-11-25T21:01:04.000Z".to_string(),
                    ..Message::default()
                }],
                ..Transcript::default()
            }),
            warning: None,
        }),
    });
}

/// Types a draft into the message box before the bot's question reaches the page.
fn at_draft(app: &mut App<'_, TestBackend>, bot: &str, draft: &str) {
    app.state.chat_view.draft = draft.to_string();
    app.state.chat_view.caret = draft.chars().count();
    at_question(app, bot);
}

/// Clicks the first page row that ends its words on `answer` and draws the frame after it.
fn click_answer(app: &mut App<'_, TestBackend>, answer: &str) {
    let size = app.state.size;
    let drawn = draw_at(app, size.cols, size.rows);
    let row = drawn
        .iter()
        .position(|row| {
            let words = pane_part(row).trim().trim_matches('\u{2502}').trim();
            words.ends_with(answer) && words.len() <= answer.len() + 8
        })
        .unwrap_or_else(|| panic!("no row offers {answer:?}: {drawn:#?}"));
    let column = drawn[row]
        .split(answer)
        .next()
        .map_or(0, |before| before.chars().count());
    app.handle(Msg::Click {
        column: u16::try_from(column).expect("a column on the screen"),
        row: u16::try_from(row).expect("a row on the screen"),
    });
    app.handle(Msg::Release);
    show(app);
}

/// The messages that left for a bot, none while every key and click stayed with the question.
fn messages(fx: &Fixture) -> Vec<String> {
    fx.logged()
        .into_iter()
        .filter(|line| line.contains("--message"))
        .collect()
}

/// The question the page shows open, absent while none holds the keys.
fn opened<'a>(app: &'a App<'_, TestBackend>) -> Option<&'a str> {
    app.state
        .overlay
        .as_ref()
        .map(|open| open.item_id.0.as_str())
}

/// The shown bot's question is open without a key press, so a number picks and `Enter` sends, and
/// neither reaches the bot as a message. Both keys pressed before the question was drawn answer
/// nothing.
#[test]
fn a_waiting_question_takes_a_typed_number() {
    for size in [(80, 24), (40, 24), (24, 24)] {
        flow_at("af-waiting-number", "ok", size, |app, fx| {
            at_question(app, "digest");
            assert_eq!(opened(app), Some(DIGEST), "{size:?}");
            app.handle(Msg::Key(Key::Char('1')));
            app.handle(Msg::Key(Key::Enter));
            assert!(app.settle(SETTLE));
            assert!(answers(fx).is_empty(), "{:?}", answers(fx));

            show(app);
            press(app, Key::Char('2'));
            assert!(app.settle(SETTLE));
            assert!(answers(fx).is_empty(), "a pick sends nothing");
            press(app, Key::Enter);
            assert!(app.settle(SETTLE), "the answer lands");
            assert_eq!(answers(fx), vec![answer_line(fx, "once", DIGEST, "chat")]);
            assert!(messages(fx).is_empty(), "{:?}", messages(fx));
            assert_eq!(app.state.chat_view.draft, "");
        });
    }
}

/// A first click on an answer picks it and a second one sends it. A question that waits behind a
/// draft is opened by the first click, and the draft comes back untouched.
#[test]
fn a_waiting_question_takes_a_click() {
    for (draft, size) in [
        ("", (80, 24)),
        ("half a thought", (80, 24)),
        ("", (40, 24)),
        ("half a thought", (40, 24)),
    ] {
        flow_at("af-waiting-click", "ok", size, |app, fx| {
            at_draft(app, "digest", draft);
            assert_eq!(opened(app).is_some(), draft.is_empty());
            click_answer(app, "chat");
            assert_eq!(opened(app), Some(DIGEST), "{size:?}");
            assert_eq!(app.state.overlay_view.cursor, Some(1));
            assert!(app.settle(SETTLE));
            assert!(answers(fx).is_empty(), "one click sends nothing");
            click_answer(app, "chat");
            assert!(app.settle(SETTLE), "the answer lands");
            assert_eq!(answers(fx), vec![answer_line(fx, "once", DIGEST, "chat")]);
            assert!(messages(fx).is_empty(), "{:?}", messages(fx));
            assert_eq!(app.state.chat_view.draft, draft);
        });
    }
}

/// A click on an approval that waits behind a draft picks it into review, and a click on a grant's
/// bot never skips the confirm line.
#[test]
fn a_waiting_question_takes_a_click_on_an_approval() {
    flow("af-waiting-approve", "ok", |app, fx| {
        super::land_grant(app, HELLO);
        at_draft(app, "hello", "half a thought");
        assert_eq!(opened(app), None);
        click_answer(app, "Deny");
        assert_eq!(opened(app), Some(HELLO));
        assert_eq!(armed(app).as_deref(), Some(HELLO));
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
        press(app, Key::Char('2'));
        press(app, Key::Enter);
        assert!(app.state.overlay_view.confirm, "the grant asks first");
        assert!(app.settle(SETTLE));
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
    });
}

/// Words in the message box keep the keys, so a question that arrives while the operator writes
/// takes none of them and no read opens it over them.
#[test]
fn a_waiting_question_leaves_a_draft_alone() {
    flow("af-waiting-draft", "ok", |app, fx| {
        at_draft(app, "digest", "step ");
        assert_eq!(opened(app), None);
        press(app, Key::Char('1'));
        assert_eq!(opened(app), None);
        assert_eq!(app.state.chat_view.draft, "step 1");
        let rows = app.state.inbox.rows.clone();
        inject_inbox(app, rows);
        assert_eq!(opened(app), None, "a read opens nothing over a draft");
        assert!(messages(fx).is_empty(), "{:?}", messages(fx));
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
    });
}

/// Words sent from the message box while a question of the bot waits become its answer, because the
/// bot refuses every message until then: words that name an answer or its number pick it in any
/// letter case, other words stand as the typed answer, and only the next drawn `Enter` sends.
#[test]
fn a_waiting_question_takes_the_sent_words() {
    let cases = [
        ("hello", HELLO, "approve", "once", "approve"),
        ("hello", HELLO, " Approve ONCE ", "once", "approve"),
        ("hello", HELLO, "1", "once", "approve"),
        ("hello", HELLO, "Deny", "deny", "deny"),
        ("digest", DIGEST, "CHAT", "once", "chat"),
        ("digest", DIGEST, "2", "once", "chat"),
        ("digest", DIGEST, "@digest email", "once", "email"),
        ("digest", DIGEST, "both\nplease", "once", "both please"),
    ];
    for (at, (bot, id, words, scope, sent)) in cases.into_iter().enumerate() {
        flow(&format!("af-waiting-words-{at}"), "ok", |app, fx| {
            at_draft(app, bot, words);
            // The first Enter is still in the queue when a second one follows it.
            app.handle(Msg::Key(Key::Enter));
            app.handle(Msg::Key(Key::Enter));
            assert_eq!(opened(app), Some(id), "{words:?}");
            assert_eq!(armed(app).as_deref(), Some(id), "{words:?}");
            assert!(app.settle(SETTLE));
            assert!(answers(fx).is_empty(), "an unseen answer left: {words:?}");

            show(app);
            press(app, Key::Enter);
            assert!(app.settle(SETTLE), "the answer lands");
            assert_eq!(answers(fx), vec![answer_line(fx, scope, id, sent)]);
            assert!(messages(fx).is_empty(), "{:?}", messages(fx));
            assert_eq!(app.state.chat_view.draft, "", "the words were used");
            assert!(app
                .state
                .chat_view
                .history
                .contains(&words.trim().to_string()));
        });
    }
}

/// One `Esc` closes a question the sent words opened and gives the draft back as it was, and the
/// words then sent again open the closed question again.
#[test]
fn a_waiting_question_gives_the_sent_words_back() {
    for words in ["email", "let me think  about it"] {
        flow("af-waiting-words-back", "ok", |app, fx| {
            at_draft(app, "digest", words);
            app.state.chat_view.caret = 3;
            for _ in 0..2 {
                press(app, Key::Enter);
                assert_eq!(opened(app), Some(DIGEST), "{words:?}");
                press(app, Key::Esc);
                assert_eq!(opened(app), None, "{words:?}");
                assert_eq!(app.state.chat_view.draft, words);
                assert_eq!(app.state.chat_view.mode, ChatMode::Typing);
            }
            assert!(app.state.answer_drafts.is_empty(), "the words stand once");
            // An answer changed after that keeps its new words beside the draft.
            press(app, Key::Enter);
            press(app, Key::Char('t'));
            press(app, Key::Char('!'));
            press(app, Key::Esc);
            assert_eq!(app.state.chat_view.draft, words);
            assert_eq!(app.state.answer_drafts.len(), 1);
            press(app, Key::Enter);
            press(app, Key::Esc);
            assert_eq!(app.state.chat_view.draft, words);
            assert!(app.settle(SETTLE));
            assert!(answers(fx).is_empty(), "{:?}", answers(fx));
            assert!(messages(fx).is_empty(), "{:?}", messages(fx));
        });
    }
}

/// A grant named by its number keeps its confirm line, and a line that addresses another bot goes
/// to that bot, because only the bot that asked refuses it.
#[test]
fn a_waiting_question_takes_only_its_own_words() {
    flow("af-waiting-words-grant", "ok", |app, fx| {
        super::land_grant(app, HELLO);
        at_draft(app, "hello", "2");
        press(app, Key::Enter);
        press(app, Key::Enter);
        assert!(app.state.overlay_view.confirm, "the grant asks first");
        assert!(app.settle(SETTLE));
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
    });
    flow("af-waiting-words-other", "ok", |app, fx| {
        at_draft(app, "digest", "@nightly-report approve");
        press(app, Key::Enter);
        assert!(app.settle(SETTLE));
        assert_eq!(messages(fx).len(), 1, "{:?}", messages(fx));
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
    });
}

/// Words typed at an open question are its typed answer from their first letter, so a letter inside
/// them is never the shortcut that denies, and a first letter or digit taken for one stays theirs.
#[test]
fn a_waiting_question_takes_typed_words() {
    for words in [
        "approve and go on",
        "change it",
        "no, wait",
        "yes but later",
        "2 days",
    ] {
        flow("af-waiting-typed", "ok", |app, fx| {
            at_question(app, "hello");
            type_text(app, words);
            assert_eq!(phase(app), Some(Phase::Typing));
            press(app, Key::Enter);
            assert!(app.settle(SETTLE));
            assert!(answers(fx).is_empty(), "{:?}", answers(fx));
            press(app, Key::Enter);
            assert!(app.settle(SETTLE), "the answer lands");
            assert_eq!(answers(fx), vec![answer_line(fx, "once", HELLO, words)]);
            assert!(messages(fx).is_empty(), "{:?}", messages(fx));
        });
    }
}

/// Keys typed fast enough to arrive as one paste act on an open question as the words they are: they
/// pick the answer they name or stand as the typed one, and nothing leaves on the paste.
#[test]
fn a_waiting_question_takes_a_burst() {
    for (burst, phase_after, sent) in [
        ("2\r", Phase::Idle, "chat"),
        ("email", Phase::Idle, "email"),
        ("ask me later", Phase::Typing, "ask me later"),
    ] {
        flow("af-waiting-burst", "ok", |app, fx| {
            at_question(app, "digest");
            show(app);
            app.handle(Msg::Paste(burst.to_string()));
            assert_eq!(phase(app), Some(phase_after), "{burst:?}");
            assert!(app.settle(SETTLE));
            assert!(answers(fx).is_empty(), "{:?}", answers(fx));
            show(app);
            if armed(app).is_none() {
                press(app, Key::Enter);
            }
            press(app, Key::Enter);
            assert!(app.settle(SETTLE), "the answer lands");
            assert_eq!(answers(fx), vec![answer_line(fx, "once", DIGEST, sent)]);
            assert!(messages(fx).is_empty(), "{:?}", messages(fx));
        });
    }
}

/// The words are drawn with the key that gives them back, on the card and in the key line.
#[test]
fn a_waiting_question_names_the_way_back_to_the_message() {
    flow("af-waiting-way-back", "ok", |app, _| {
        at_draft(app, "digest", "email");
        press(app, Key::Enter);
        let drawn = frame_text(&draw(app));
        assert_eq!(drawn.matches("Back to message").count(), 2, "{drawn}");
        assert!(!drawn.contains("Change answer"), "{drawn}");
    });
}

/// `Esc` closes the question to write a message, and no read opens it again. Another question of
/// the bot opens by itself, and the next-waiting key opens the closed one.
#[test]
fn a_closed_question_stays_closed() {
    flow("af-waiting-closed", "ok", |app, fx| {
        at_question(app, "digest");
        press(app, Key::Esc);
        assert_eq!(opened(app), None);
        assert_eq!(app.state.chat_view.mode, ChatMode::Typing);
        let mut rows = app.state.inbox.rows.clone();
        inject_inbox(app, rows.clone());
        app.handle(Msg::Tick { now: NOW_MS });
        assert_eq!(opened(app), None, "a read opened the closed question");
        press(app, Key::Char('h'));
        press(app, Key::Backspace);
        assert_eq!(opened(app), None, "an emptied draft opened it");

        press(app, Key::Alt('n'));
        assert_eq!(opened(app), Some(DIGEST), "the operator opens it again");
        press(app, Key::Esc);
        let mut newer = review_item();
        newer.bot_id = "digest".to_string();
        rows.push(newer);
        inject_inbox(app, rows);
        assert_eq!(opened(app), Some(REVIEW), "another question opens");
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
    });
}

/// Of two questions the shown bot's oldest opens, and once it is answered the next one follows. A
/// question of another bot never opens, so the page never leaves the bot the operator reads.
#[test]
fn a_waiting_question_opens_only_on_its_own_page() {
    flow("af-waiting-own", "ok", |app, fx| {
        let mut newer = review_item();
        newer.bot_id = "digest".to_string();
        let mut rows = app.state.inbox.rows.clone();
        rows.insert(0, newer);
        inject_inbox(app, rows);
        assert_eq!(opened(app), None, "no bot is shown yet");

        at_question(app, "nightly-report");
        assert_eq!(opened(app), None);
        assert_eq!(
            app.state.chat_view.bot,
            Some(BotId("nightly-report".to_string()))
        );

        at_question(app, "digest");
        assert_eq!(opened(app), Some(DIGEST), "the oldest one opens");
        show(app);
        press(app, Key::Char('1'));
        press(app, Key::Enter);
        assert!(app.settle(SETTLE), "the answer lands");
        assert_eq!(answers(fx), vec![answer_line(fx, "once", DIGEST, "email")]);
        assert_eq!(opened(app), Some(REVIEW), "the next one follows");
    });
}

/// Nothing the operator has open, and no list that holds the keys, gives way to a question.
#[test]
fn a_waiting_question_opens_over_nothing() {
    use bots_tui::state::{State, Zone};

    type Busy = fn(&mut State);
    let busy: [(&str, Busy); 9] = [
        ("menu", |state| state.palette = Some(Default::default())),
        ("help", |state| state.help = Some(Default::default())),
        ("sheet", |state| state.health = Some(Default::default())),
        ("viewer", |state| state.viewer = Some(0)),
        ("fields", |state| state.chat_detail = true),
        ("list", |state| {
            state.zone = Zone::Panel;
            state.chat_view.mode = ChatMode::Main;
        }),
        ("search", |state| {
            state.transcript_search = Some(bots_tui::state::TranscriptSearch {
                query: String::new(),
                typing: true,
                at: 0,
                scroll: 0,
            });
        }),
        ("history", |state| {
            state.history_search = Some(bots_tui::state::HistorySearch {
                query: String::new(),
                skip: 0,
                draft: String::new(),
                caret: 0,
            });
        }),
        ("rename", |state| {
            state.chat_view.mode = ChatMode::Main;
            state.rename = Some(bots_tui::state::RenamePrompt {
                bot: BotId("digest".to_string()),
                conversation: None,
                text: String::new(),
            });
        }),
    ];
    flow("af-waiting-busy", "ok", |app, _| {
        app.state.chat_view.bot = Some(BotId("digest".to_string()));
        let state = app.state.clone();
        for (name, open) in busy {
            app.state = state.clone();
            open(&mut app.state);
            app.handle(Msg::Tick { now: NOW_MS });
            assert_eq!(opened(app), None, "{name}");
        }
        app.state = state;
        app.handle(Msg::Tick { now: NOW_MS });
        assert_eq!(opened(app), Some(DIGEST));
    });
}

/// An open question keeps neither the bots nor the tabs from the operator: a click on another bot
/// and the keys that walk the bots leave it, and coming back opens it again.
#[test]
fn a_waiting_question_lets_the_operator_leave() {
    flow_at("af-waiting-leave", "ok", (100, 30), |app, fx| {
        at_question(app, "digest");
        assert_eq!(opened(app), Some(DIGEST));
        press(app, Key::Alt('j'));
        assert_ne!(
            app.state.chat_view.bot,
            Some(BotId("digest".to_string())),
            "the walk goes on"
        );
        let beside = app.state.chat_view.bot.clone().expect("a bot is shown");
        press(app, Key::Alt('k'));
        assert_eq!(opened(app), Some(DIGEST), "coming back opens it again");
        press(app, Key::CtrlRight);
        assert_eq!(app.state.chat_view.bot, Some(beside.clone()));
        press(app, Key::CtrlLeft);
        assert_eq!(opened(app), Some(DIGEST));

        // The other bot's tab stands on the rule over the page, right of the list.
        let strip = draw_at(app, 100, 30)[2].clone();
        let tab = strip
            .rfind(&beside.0)
            .map(|at| strip[..at].chars().count())
            .expect("the strip names the other bot");
        app.handle(Msg::Click {
            column: u16::try_from(tab).expect("a column on the screen"),
            row: 2,
        });
        assert_eq!(app.state.chat_view.bot, Some(beside));
        press(app, Key::CtrlLeft);
        assert_eq!(opened(app), Some(DIGEST));

        let drawn = draw_at(app, 100, 30);
        let row = drawn
            .iter()
            .position(|row| {
                row.split('\u{2502}')
                    .next()
                    .is_some_and(|list| list.contains("nightly-report"))
            })
            .expect("the list names the bot");
        app.handle(Msg::Click {
            column: 6,
            row: u16::try_from(row).expect("a row on the screen"),
        });
        assert_eq!(opened(app), None);
        assert_eq!(
            app.state.chat_view.bot,
            Some(BotId("nightly-report".to_string()))
        );
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
    });
}

/// A number typed as an answer keeps every digit of it, so the reply its first digit picked is
/// never sent in its place, and a number no reply carries is a typed answer.
#[test]
fn a_waiting_question_takes_a_number_no_reply_carries() {
    for words in ["15", "15 minutes", "12 items", "7", "ny no"] {
        flow("af-waiting-amount", "ok", |app, fx| {
            at_question(app, "hello");
            type_text(app, words);
            press(app, Key::Enter);
            assert!(app.settle(SETTLE));
            assert!(answers(fx).is_empty(), "{words:?}: {:?}", answers(fx));
            press(app, Key::Enter);
            assert!(app.settle(SETTLE), "the answer lands");
            assert_eq!(answers(fx), vec![answer_line(fx, "once", HELLO, words)]);
        });
    }
}

/// A click on a reply while a typed answer holds the keys picks that reply and never sends the
/// typed words, whichever reply the keys rested on before them.
#[test]
fn a_waiting_question_takes_a_click_over_typed_words() {
    for review in [true, false] {
        for words in ["1 or none", "ask me"] {
            flow("af-waiting-click-typed", "ok", |app, fx| {
                at_question(app, "digest");
                show(app);
                type_text(app, words);
                if review {
                    press(app, Key::Enter);
                }
                click_answer(app, "email");
                assert!(app.settle(SETTLE));
                assert!(answers(fx).is_empty(), "{words:?}: {:?}", answers(fx));
                assert_eq!(app.state.overlay_view.cursor, Some(0), "{words:?}");
                assert_eq!(armed(app).as_deref(), Some(DIGEST), "{words:?}");
                click_answer(app, "email");
                assert!(app.settle(SETTLE), "the answer lands");
                assert_eq!(answers(fx), vec![answer_line(fx, "once", DIGEST, "email")]);
            });
        }
    }
    // A second click on the row of a reviewed typed answer sends it, as on every other reply.
    flow("af-waiting-click-typed-row", "ok", |app, fx| {
        at_question(app, "digest");
        show(app);
        type_text(app, "ask me");
        click_answer(app, "Type an answer");
        assert_eq!(phase(app), Some(Phase::Typing), "the words stay");
        assert_eq!(armed(app), None);
        press(app, Key::Enter);
        click_answer(app, "Type an answer");
        assert!(app.settle(SETTLE), "the answer lands");
        assert_eq!(answers(fx), vec![answer_line(fx, "once", DIGEST, "ask me")]);
    });
}

/// A question the page or the status read knows before the questions read lists it keeps the words
/// in the message box, because the bot refuses them, and the next `Enter` after the read answers.
#[test]
fn a_waiting_question_not_read_yet_holds_the_sent_words() {
    use bots_tui::model::{ItemEntry, TimelineEntry, TimelinePayload};

    let held = |app: &mut App<'_, TestBackend>, fx: &Fixture, rows: Vec<_>| {
        press(app, Key::Char('2'));
        press(app, Key::Enter);
        assert!(app.settle(SETTLE));
        assert!(messages(fx).is_empty(), "{:?}", messages(fx));
        assert_eq!(app.state.chat_view.draft, "2", "the words stay");
        let toast = app.state.toast.as_ref().map(|toast| toast.text.as_str());
        assert_eq!(toast, Some("Reading the questions"));
        assert_eq!(app.state.next_poll_at, app.state.now, "it reads at once");

        inject_inbox(app, rows);
        press(app, Key::Enter);
        press(app, Key::Enter);
        assert!(app.settle(SETTLE), "the answer lands");
        assert_eq!(answers(fx), vec![answer_line(fx, "once", DIGEST, "chat")]);
        assert!(messages(fx).is_empty(), "{:?}", messages(fx));
    };
    flow("af-waiting-shown-first", "ok", |app, fx| {
        let rows = app.state.inbox.rows.clone();
        let asked = rows.iter().find(|item| item.id.0 == DIGEST).cloned();
        let asked = asked.expect("the fixture asks it");
        inject_inbox(app, rows_without(app, DIGEST));
        at_question(app, "digest");
        let generation = app.state.timelines.generation;
        app.handle(Msg::Shown {
            bot: BotId("digest".to_string()),
            generation,
            outcome: Ok(Read {
                payload: Payload::Timeline(TimelinePayload {
                    entries: vec![TimelineEntry::Item(ItemEntry {
                        id: asked.id,
                        at: asked.at,
                        question: asked.question,
                        state: ItemState::Open,
                        options: asked.options,
                        expires_at: asked.expires_at,
                        ..ItemEntry::default()
                    })],
                    ..TimelinePayload::default()
                }),
                warning: None,
            }),
        });
        held(app, fx, rows);
    });
    flow("af-waiting-status-first", "ok", |app, fx| {
        let rows = std::mem::take(&mut app.state.inbox.rows);
        app.state.inbox.last_ok_at = None;
        app.state.status.rows.rows.push(bots_tui::model::StatusRow {
            kind: "needs-you".to_string(),
            state: "needs-you".to_string(),
            bot_id: "digest".to_string(),
            ..Default::default()
        });
        at_question(app, "digest");
        held(app, fx, rows);
    });
}

/// A terminal that shrank before the screen heard of it cuts the frame, so that frame counts as
/// having shown nothing and no answer leaves on it.
#[test]
fn a_frame_the_terminal_cut_shows_nothing() {
    flow("af-cut-frame", "ok", |app, fx| {
        open_long(app);
        // The screen still counts on more rows than the terminal has.
        app.handle(Msg::Resize { cols: 80, rows: 40 });
        for key in [Key::Char('1'), Key::Enter, Key::Enter, Key::Enter] {
            app.draw();
            assert_eq!(app.state.question_seen, None);
            app.handle(Msg::Key(key));
        }
        assert!(app.settle(SETTLE));
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
    });
}
