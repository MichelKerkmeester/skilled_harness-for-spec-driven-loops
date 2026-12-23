// ───────────────────────────────────────────────────────────────────
// MODULE: Reducer Test Fixtures
// ───────────────────────────────────────────────────────────────────

//! Fixtures the reducer tests share.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::{BotId, ItemId, Surface};
use crate::keys::Key;
use crate::model::{
    ActivityGroup, ActivityRow, InboxItem, ItemState, Message, StatusPayload, StatusRow, Transcript,
};

use crate::state::{Effect, Msg, Payload, Phase, Read, ReadError, Size, State};
use crate::update::update;

// ───────────────────────────────────────────────────────────────────
// 2. FIXTURES
// ───────────────────────────────────────────────────────────────────

/// An inbox item with the id given and every other field at its default.
pub(super) fn item(id: &str) -> InboxItem {
    InboxItem {
        id: ItemId(id.to_string()),
        ..InboxItem::default()
    }
}

/// One landed inbox read carrying the items given.
pub(super) fn inbox_read(items: Vec<InboxItem>) -> Result<Read, ReadError> {
    Ok(Read {
        payload: Payload::Inbox(items),
        warning: None,
    })
}

/// One read's reply with the rows its surface already holds, so the read found nothing new.
pub(super) fn unchanged(surface: Surface) -> Result<Read, ReadError> {
    let payload = match surface {
        Surface::Status => Payload::Status(StatusPayload::default()),
        Surface::Activity => Payload::Activity(Vec::new()),
        Surface::Inbox => Payload::Inbox(Vec::new()),
        Surface::Routines => Payload::Routines(Vec::new()),
        Surface::Chat => Payload::Chat(Transcript::default()),
        Surface::Board => Payload::Board(Vec::new()),
    };
    Ok(Read {
        payload,
        warning: None,
    })
}

/// An activity row whose identity names its bot, carrying the run id given.
pub(super) fn activity_row(identity: &str, run_id: &str) -> ActivityRow {
    ActivityRow {
        identity: identity.to_string(),
        bot_id: identity.to_string(),
        run_id: Some(run_id.to_string()),
        ..ActivityRow::default()
    }
}

/// The status rows the identity filter reads: two bot rows and two needs-you rows.
pub(super) fn status_payload() -> StatusPayload {
    StatusPayload {
        rows: vec![
            StatusRow {
                kind: "bot".to_string(),
                identity: "own/hello".to_string(),
                path: Some("/r/hello".to_string()),
                ..StatusRow::default()
            },
            StatusRow {
                kind: "bot".to_string(),
                identity: "other/far".to_string(),
                path: Some("/r/far".to_string()),
                ..StatusRow::default()
            },
            StatusRow {
                kind: "needs-you".to_string(),
                identity: "own/hello".to_string(),
                item_id: Some("O1".to_string()),
                ..StatusRow::default()
            },
            StatusRow {
                kind: "needs-you".to_string(),
                identity: "other/far".to_string(),
                item_id: Some("F1".to_string()),
                ..StatusRow::default()
            },
        ],
        ..StatusPayload::default()
    }
}

/// The two open inbox items the identity filter reads, one under each identity.
pub(super) fn inbox_payload() -> Vec<InboxItem> {
    vec![
        InboxItem {
            id: ItemId("O1".to_string()),
            state: ItemState::Open,
            ..InboxItem::default()
        },
        InboxItem {
            id: ItemId("F1".to_string()),
            state: ItemState::Open,
            ..InboxItem::default()
        },
    ]
}

/// The two activity groups the identity filter reads, the second one foreign only.
pub(super) fn activity_payload() -> Vec<ActivityGroup> {
    vec![
        ActivityGroup {
            id: "needs_you".to_string(),
            title: "Needs you".to_string(),
            rows: vec![
                activity_row("own/hello", "run-1"),
                activity_row("other/far", "run-2"),
            ],
        },
        ActivityGroup {
            id: "done".to_string(),
            title: "Done".to_string(),
            rows: vec![activity_row("other/far", "run-3")],
        },
    ]
}

/// Delivers one read at the generation the test set on its surface, as a landed fetch does.
pub(super) fn deliver(state: &mut State, surface: Surface, generation: u64, payload: Payload) {
    update(
        state,
        Msg::Fetched {
            surface,
            generation,
            outcome: Ok(Read {
                payload,
                warning: None,
            }),
        },
    );
}

/// The `Phase` the overlay is in, absent when it is closed.
pub(super) fn phase_of(state: &State) -> Option<Phase> {
    state.overlay.as_ref().map(|open| open.phase.clone())
}

/// Whether any effect carries an answer, the one write a foreign row must never reach.
pub(super) fn answers(effects: &[Effect]) -> bool {
    effects
        .iter()
        .any(|effect| matches!(effect, Effect::Answer { .. }))
}

/// A bot's page with a long conversation and its open question on the card, in a window of the
/// size given, its last option chosen by the arrows.
pub(super) fn chosen_answer(cols: u16, rows: u16) -> State {
    let mut state = State {
        size: Size { cols, rows },
        ..State::default()
    };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state.chat.rows.messages = conversation(12);
    let mut asked = item("x");
    asked.bot_id = "hello".to_string();
    asked.question = "Which channel?".to_string();
    asked.state = ItemState::Open;
    asked.facts.asks = Some("answer".to_string());
    asked.options = (1..=6).map(|n| format!("answer {n}")).collect();
    state.inbox.rows = vec![asked];
    super::overlay::open_question(
        &mut state,
        &ItemId("x".to_string()),
        crate::state::card::Opening::Asked,
    );
    // On a small window the question is read first, a screen at a time.
    for _ in 0..6 {
        crate::layout::chat::card_drawn(&mut state);
        update(&mut state, Msg::Key(Key::Enter));
    }
    update(&mut state, Msg::Key(Key::Char('6')));
    state
}

/// Draws the frame and says whether the last answer is chosen and stands on it, which is what lets
/// `Enter` send it.
pub(super) fn answer_in_view(state: &mut State) -> bool {
    use crate::state::card::Enter;

    crate::layout::chat::card_drawn(state);
    state.card.as_ref().is_some_and(|card| {
        card.chosen_number() == Some(6) && matches!(card.enter(), Enter::Send(_))
    })
}

/// This many messages of a conversation, which a page read lands.
pub(super) fn conversation(count: usize) -> Vec<Message> {
    (1..=count)
        .map(|n| Message {
            id: format!("m{n}"),
            bot_id: "hello".to_string(),
            text: format!("line {n}"),
            ..Message::default()
        })
        .collect()
}
