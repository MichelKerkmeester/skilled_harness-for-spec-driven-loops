// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Flow Test Support
// ───────────────────────────────────────────────────────────────────

//! One card on its bot's page, pressed and drawn the way the loop does it, and the fake CLI behind it.

// Not every test group calls every helper, so the unused ones are allowed.
#![allow(dead_code)]

use std::sync::mpsc::{channel, Receiver};
use std::time::Duration;

use serde_json::{json, Value};

use super::common::fixture::{fixture, Fixture};
use bots_tui::data::Worker;
use bots_tui::ids::{BotId, ItemId, Surface};
use bots_tui::keys::{resolve, Action, Key};
use bots_tui::layout::overlay::card::{card_view, saw};
use bots_tui::model::{InboxItem, RunDetail, StatusRow};
use bots_tui::state::card::{Card, Opening};
use bots_tui::state::{
    cond, context_stack, AnswerCall, AnswerError, AnswerOk, Effect, FailKind, Msg, Payload, Phase,
    Read, ReadError, Scope, Size, State, Zone,
};
use bots_tui::update::overlay::on_overlay_action;
use bots_tui::update::{answers, update};

/// The instant every question here is read at, 2026-11-25T21:14:04Z.
pub const NOW: i64 = 1_795_641_244_000;

/// The question most cases answer.
pub const ASKED: &str = "20261125T211204Z-7c1e9a40";

/// A question of another bot that waits too.
pub const OTHER: &str = "20261125T210504Z-3f9d2b11";

/// How long one call of the fake CLI may take.
pub const SETTLE: Duration = Duration::from_secs(10);

/// One question as the runtime sends it, with the fields a case changes put over it.
pub fn item(id: &str, bot: &str, fields: Value) -> InboxItem {
    let mut row = json!({
        "id": id,
        "botId": bot,
        "kind": null,
        "question": "Delete last year's build folders?",
        "asked": "Delete last year's build folders?",
        "state": "open",
        "at": "2026-11-25T21:12:04.000Z",
        "options": null,
        "expiresAt": "2026-11-26T01:14:04.000Z",
        "answer": null,
    });
    for (key, value) in fields.as_object().expect("the fields are an object") {
        row[key] = value.clone();
    }
    serde_json::from_value(row).expect("the question parses")
}

/// The command every permission here asks for, with an offer not to be asked again.
pub fn permission() -> Value {
    json!({
        "asks": "approval",
        "args": { "command": "rm -r dist/2025-*" },
        "masked": false,
        "commandKinds": ["delete"],
        "kindShown": "delete",
        "where": { "kind": "checkout", "path": "~/code/shop", "branch": null },
        "standing": {
            "offer": true, "kind": "delete", "covers": "action", "target": null, "maxHours": 24
        },
    })
}

/// A question with replies to choose from.
pub fn replies() -> Value {
    json!({
        "asks": "answer",
        "question": "Which channel should I post to?",
        "asked": "Which channel should I post to?",
        "options": ["#releases", "#general"],
    })
}

/// A question that takes the operator's own words alone.
pub fn own_words() -> Value {
    json!({
        "asks": "answer",
        "question": "What should the note say?",
        "asked": "What should the note say?",
    })
}

/// A command with so many lines that no window here holds it whole.
pub fn long_permission() -> Value {
    let command: Vec<String> = (1..=60)
        .map(|n| format!("rm -r dist/part-{n:02}"))
        .collect();
    let mut fields = permission();
    fields["args"] = json!({ "command": command.join("\n") });
    fields
}

/// A state at 80 by 24 on the page of `hello`, with these questions read.
pub fn page(items: Vec<InboxItem>) -> State {
    let mut state = State {
        size: Size { cols: 80, rows: 24 },
        now: NOW,
        zone: Zone::Pane,
        local_offset: |_| 0,
        // No case waits for the poll, so none of them starts one by its clock.
        next_poll_at: i64::MAX,
        ..State::default()
    };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state.inbox.last_ok_at = Some(NOW);
    state.inbox.generation = 1;
    state.status.rows.rows = ["hello", "digest"]
        .map(|bot| StatusRow {
            kind: "bot".to_string(),
            bot_id: bot.to_string(),
            ..StatusRow::default()
        })
        .to_vec();
    state.inbox.rows = items;
    state
}

/// The page with one question whose card the operator opened, drawn once.
pub fn open(fields: Value) -> State {
    open_among(vec![item(ASKED, "hello", fields)])
}

/// The page with these questions, the first of `hello` opened by the operator.
pub fn open_among(items: Vec<InboxItem>) -> State {
    let mut state = open_unmeasured(items);
    land_change(&mut state);
    state
}

/// The same page while the change of the run that asked is still being read.
pub fn open_unmeasured(items: Vec<InboxItem>) -> State {
    let mut state = page(items);
    press(&mut state, Key::Ctrl('n'));
    assert_eq!(
        opened(&state),
        Some(ASKED),
        "the next-question key opens it"
    );
    state
}

/// Lands the read of the run behind the open question, which changed nothing. A yes waits for it.
pub fn land_change(state: &mut State) {
    let Some(run_id) = opened(state).map(str::to_string) else {
        return;
    };
    let detail = Box::new(RunDetail {
        run_id: run_id.clone(),
        ..RunDetail::default()
    });
    let outcome = Ok(Read {
        payload: Payload::Run(detail),
        warning: None,
    });
    update(state, Msg::RunShown { run_id, outcome });
    show(state);
}

/// The page with one question whose card opened by itself just now.
pub fn open_itself(fields: Value) -> State {
    let mut state = open(fields);
    let facts = card(&state).facts().clone();
    state.card = Some(Card::open(facts, Opening::Itself(state.now)));
    show(&mut state);
    state
}

/// Presses one key and draws the frame after it, as the loop does for a key typed by hand.
pub fn press(state: &mut State, key: Key) -> Vec<Effect> {
    let effects = press_blind(state, key);
    show(state);
    effects
}

/// Presses one key and draws nothing, as the loop does for keys that arrive together.
pub fn press_blind(state: &mut State, key: Key) -> Vec<Effect> {
    let action = resolve(&context_stack(state), &key, &cond(state));
    match action {
        Some(Action::TakeBack) => answers::take_back_key(state),
        Some(action @ (Action::CardEnter | Action::CardEsc | Action::OpenAll)) => {
            on_overlay_action(state, action)
        }
        _ => update(state, Msg::Key(key)),
    }
}

/// Presses and lets go on one cell without drawing between, as the loop does for clicks that
/// arrive together before the next frame.
pub fn click_blind(state: &mut State, at: (u16, u16)) -> Vec<Effect> {
    let (column, row) = at;
    let mut effects = update(state, Msg::Press { column, row });
    effects.extend(update(state, Msg::Release { column, row }));
    effects
}

/// Types a text a key at a time and returns every effect it gave.
pub fn type_text(state: &mut State, text: &str) -> Vec<Effect> {
    text.chars()
        .flat_map(|c| press(state, Key::Char(c)))
        .collect()
}

/// Draws the card and tells it what the frame showed.
pub fn show(state: &mut State) {
    let Some(view) = card_view(state) else {
        return;
    };
    if let Some(card) = state.card.as_mut() {
        saw(card, view);
    }
}

/// The rows the card draws now.
pub fn rows(state: &State) -> Vec<String> {
    card_view(state).map_or_else(Vec::new, |view| {
        view.lines
            .iter()
            .map(|line| line.text().trim_end().to_string())
            .collect()
    })
}

/// The whole card as one text, its edges and wraps taken out.
pub fn text(state: &State) -> String {
    rows(state)
        .iter()
        .map(|row| row.trim_matches(['│', ' ']))
        .collect::<Vec<_>>()
        .join(" ")
}

/// The open card.
pub fn card(state: &State) -> &Card {
    state.card.as_ref().expect("a card is open")
}

/// The item the open card answers, absent while none is open.
pub fn opened(state: &State) -> Option<&str> {
    state.card.as_ref()?;
    state.overlay.as_ref().map(|open| open.item_id.0.as_str())
}

/// Where the overlay beside the card is, which the key table reads.
pub fn phase(state: &State) -> Option<Phase> {
    state.overlay.as_ref().map(|open| open.phase.clone())
}

/// The one answer among the effects.
pub fn sent(effects: &[Effect]) -> Option<&AnswerCall> {
    effects.iter().find_map(|effect| match effect {
        Effect::SendAnswer(call) => Some(call),
        _ => None,
    })
}

/// What an answer to [`ASKED`] is sent as.
pub fn call(text: &str, scope: Option<Scope>) -> AnswerCall {
    AnswerCall {
        id: ItemId(ASKED.to_string()),
        text: text.to_string(),
        answers: Vec::new(),
        scope,
        hold: Some(10),
        target: None,
        shown: None,
    }
}

/// Brings back the reply to an answer.
pub fn reply(state: &mut State, call: &AnswerCall, outcome: Result<AnswerOk, AnswerError>) {
    update(
        state,
        Msg::Answered {
            id: call.id.clone(),
            text: call.text.clone(),
            scope: call.scope.unwrap_or(Scope::Once),
            outcome,
        },
    );
    show(state);
}

/// A reply that says the answer landed.
pub fn landed() -> Result<AnswerOk, AnswerError> {
    Ok(AnswerOk { warning: None })
}

/// A refusal with its code word and, after a colon, its own words.
pub fn refusal(line: &str) -> Result<AnswerOk, AnswerError> {
    Err(AnswerError {
        kind: FailKind::Exit(4),
        refusal: line.split(':').next().map(str::to_string),
        rerun: None,
        line: format!("bots: {line}"),
    })
}

/// A call nobody replied to.
pub fn no_reply() -> Result<AnswerOk, AnswerError> {
    Err(AnswerError {
        kind: FailKind::Timeout,
        refusal: None,
        rerun: Some("bots answer".to_string()),
        line: "bots-ui: answer timed out".to_string(),
    })
}

/// Lands a newer read of the questions.
pub fn read(state: &mut State, items: Vec<InboxItem>) -> Vec<Effect> {
    read_as(
        state,
        Ok(Read {
            payload: Payload::Inbox(items),
            warning: None,
        }),
    )
}

/// Fails a newer read of the questions.
pub fn read_fails(state: &mut State) {
    read_as(
        state,
        Err(ReadError {
            kind: FailKind::Exit(1),
            line: "bots: index locked".to_string(),
        }),
    );
}

fn read_as(state: &mut State, outcome: Result<Read, ReadError>) -> Vec<Effect> {
    state.inbox.generation += 1;
    state.inbox.in_flight = true;
    let generation = state.inbox.generation;
    let effects = update(
        state,
        Msg::Fetched {
            surface: Surface::Inbox,
            generation,
            outcome,
        },
    );
    show(state);
    effects
}

/// The fake CLI with the worker the app runs its writes on.
pub struct Desk {
    /// The fixture and its log.
    pub fx: Fixture,
    /// The worker.
    pub worker: Worker,
    /// What the worker replies.
    pub replies: Receiver<Msg>,
}

/// Starts the worker on the fake CLI in one of its scenarios.
pub fn desk(name: &str, scenario: &str) -> Desk {
    let fx = fixture(name, scenario);
    let (tx, replies) = channel();
    let worker = Worker::spawn(fx.program.clone(), tx);
    Desk {
        fx,
        worker,
        replies,
    }
}

impl Desk {
    /// Runs the writes among the effects and hands each reply back to the state.
    pub fn run(&self, state: &mut State, effects: &[Effect]) {
        for effect in effects {
            self.worker.submit(effect);
            let reply = self.replies.recv_timeout(SETTLE).expect("the call replies");
            update(state, reply);
            show(state);
        }
    }

    /// The answers the fake CLI logged.
    pub fn answers(&self) -> Vec<String> {
        self.fx
            .logged()
            .into_iter()
            .filter(|line| line.starts_with("answer"))
            .collect()
    }
}
