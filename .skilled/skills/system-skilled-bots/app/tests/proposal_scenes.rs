// ───────────────────────────────────────────────────────────────────
// MODULE: Proposal Scenes
// ───────────────────────────────────────────────────────────────────

//! One state per proposed screen, built from the payloads and step records the app reads, so a
//! drawn frame can be set beside its proposal. Ignored in a normal run: it writes files and
//! asserts nothing about them.
//!
//! `BOTS_SCENES_OUT` names the folder. Each frame is `<screen>-<cols>.txt`, and
//! `<screen>-<cols>.cells` holds one line per run of equal cells:
//! `row first-last fg bg modifiers`, counted from 0, with `-` for the terminal's own colour.

use std::path::Path;

use ratatui::backend::TestBackend;
use ratatui::buffer::Cell;
use ratatui::style::Color;
use ratatui::Terminal;
use serde_json::{json, Value};

use bots_tui::ids::{BotId, Surface};
use bots_tui::keys::Key;
use bots_tui::model::{
    parse_utc, ActivityPayload, RunShowPayload, StatusPayload, StepRecord, TimelinePayload,
    Transcript,
};
use bots_tui::state::{ChatMode, FollowEnd, Msg, Payload, Read, Size, State};
use bots_tui::style::look::Tier;
use bots_tui::update::reads::on_fetched;
use bots_tui::update::update;
use bots_tui::Options;

// ───────────────────────────────────────────────────────────────────
// 1. THE INVENTED DATA
// ───────────────────────────────────────────────────────────────────

const BOT: &str = "shop-helper";
const BOTS: [&str; 3] = ["shop-helper", "release-notes", "price-watch"];
const IDENTITY: &str = "storefront";
const MODEL: &str = "opencode-go/deepseek-v4.1-flash#high";

const ASKED: &str =
    "The cart total is wrong when a code is entered twice. Find out why and fix it.";
const THOUGHT: &str = "The total is wrong only when the same code is entered twice. I should look \
     at how the discounts are applied before I touch the checkout.";
const SECOND_THOUGHT: &str =
    "applyDiscounts walks the whole list and never asks whether a code was already used.";
const SAID: &str =
    "The loop applies every entry in the list, so the same code counts twice. I will count each \
     code once.";
const ANSWER: &str = "A code now counts once, even when it is entered twice.\n\n\
     - **Changed:** `src/cart/discount.ts` keeps a set of the codes it has used.\n\
     - **Checked:** all 66 tests pass.\n\n\
     The checkout still calculates the total two times. That is slow, not wrong, so I left it alone.";

const PATCH: &str = "@@ -6,6 +6,7 @@\n\
+  const seen = new Set<string>();\n   for (const discount of discounts) {\n\
-    if (discount.active) {\n\
+    if (discount.active && !seen.has(discount.code)) {\n\
+      seen.add(discount.code);\n       total = total - total * discount.rate;\n     }\n   }";

const CHECKOUT: &str = "import { applyDiscounts } from \"./discount\";\n\
import type { Cart, Discount } from \"./types\";\n\n\
export function checkout(cart: Cart, discounts: Discount[]) {\n  \
const total = applyDiscounts(cart, discounts);\n  \
return { total, lines: cart.items.length };\n}\n// end";

const DISCOUNT: &str = "import type { Cart, Discount } from \"./types\";\n\n\
/** Applies every active discount to the cart total. */\n\
export function applyDiscounts(cart: Cart, discounts: Discount[]): number {\n  \
let total = cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);\n  \
for (const discount of discounts) {\n    if (discount.active) {\n      \
total = total - total * discount.rate;\n    }\n  }\n  return total;\n}";

/// The six lines the command screen's read gave.
const DISCOUNT_SHORT: &str = "export function applyDiscounts(cart, discounts) {\n  \
let total = sum(cart);\n  for (const discount of discounts) {\n    total -= discount.rate;\n  }\n}";

const PASSED: &str =
    "> storefront@2.4.0 test\n> vitest run\n\n ✓ tests/cart.test.ts (12 tests) 38ms\n \
✓ tests/discount.test.ts (9 tests) 21ms\n\n Test Files  6 passed (6)\n      Tests  66 passed (66)";

const BROKEN: &str = "> storefront@2.4.0 test\n> vitest run\n ✓ tests/cart.test.ts (12 tests) 38ms\n \
✗ tests/discount.test.ts (9 tests)\n   × counts one code once\n\n Test Files  1 failed | 5 passed (6)\n      \
Tests  1 failed | 65 passed (66)";

const LINT: &str = "src/cart/checkout.ts\n  5:9  error  'retries' is assigned but never used";

// ───────────────────────────────────────────────────────────────────
// 2. PAYLOADS AND RECORDS
// ───────────────────────────────────────────────────────────────────

fn ms(at: &str) -> i64 {
    parse_utc(at).expect("an instant parses")
}

fn land(state: &mut State, surface: Surface, payload: Payload) {
    let generation = match surface {
        Surface::Status => &mut state.status.generation,
        Surface::Inbox => &mut state.inbox.generation,
        Surface::Chat => &mut state.chat.generation,
        Surface::Activity => &mut state.activity.generation,
        other => panic!("no scene lands on {other:?}"),
    };
    *generation += 1;
    let generation = *generation;
    on_fetched(
        state,
        surface,
        generation,
        Ok(Read {
            payload,
            warning: None,
        }),
    );
}

/// The page of one bot at rest: three bots, nothing waiting, the checkout's folder and branch.
fn page(cols: u16, rows: u16, bot: &str, now: &str) -> State {
    page_of(cols, rows, &BOTS, bot, now)
}

/// The same page where the checkout defines these bots, `bot` empty where it defines none.
fn page_of(cols: u16, rows: u16, bots: &[&str], bot: &str, now: &str) -> State {
    let mut state = State {
        size: Size { cols, rows },
        now: ms(now),
        ..State::default()
    };
    let status: StatusPayload = serde_json::from_value(json!({
        "version": 1,
        "updatedAt": now,
        "rows": bots.iter().map(|id| json!({"kind": "bot", "identity": IDENTITY, "botId": id,
            "state": "ok", "flags": ["ok"]})).collect::<Vec<_>>(),
        "checkout": {"identity": IDENTITY, "bots": bots, "lastBot": bot},
    }))
    .expect("a status payload");
    land(&mut state, Surface::Status, Payload::Status(status));
    land(&mut state, Surface::Inbox, Payload::Inbox(Vec::new()));
    let home = std::env::var("HOME").expect("a home folder");
    state.checkout = Some(format!("{home}/storefront"));
    state.branch = Some("main".to_string());
    state.chat_view.bot = (!bot.is_empty()).then(|| BotId(bot.to_string()));
    state.chat_view.mode = ChatMode::Typing;
    state
}

fn message(role: &str, id: &str, at: &str, text: &str, run: Option<&str>) -> Value {
    let by = if role == "human" { "ada" } else { BOT };
    json!({"id": id, "botId": BOT, "role": role, "text": text, "at": at, "runId": run, "by": by})
}

fn talk(state: &mut State, messages: Vec<Value>) {
    let transcript: Transcript =
        serde_json::from_value(json!({"version": 1, "conversationId": BOT, "messages": messages}))
            .expect("a transcript payload");
    land(state, Surface::Chat, Payload::Chat(transcript));
}

fn show(state: &mut State, bot: &str, entries: Vec<Value>) {
    let timeline: TimelinePayload = serde_json::from_value(json!({"version": 1, "botId": bot,
        "transcript": "ok", "runs": "ok", "items": "ok", "truncated": false, "entries": entries}))
    .expect("a timeline payload");
    state.timelines.generation += 1;
    let generation = state.timelines.generation;
    update(
        state,
        Msg::Shown {
            bot: BotId(bot.to_string()),
            generation,
            outcome: Ok(Read {
                payload: Payload::Timeline(timeline),
                warning: None,
            }),
        },
    );
}

fn run(at: &str, id: &str, word: &str, took: Option<u64>) -> Value {
    json!({"kind": "run", "at": at, "runId": id, "state": word, "durationMs": took})
}

/// The records of one run, numbered in order and stamped with the run's start unless one says.
fn records(began: &str, id: &str, list: Vec<Value>) -> Vec<StepRecord> {
    // What this runtime really shares: it reports a call when it starts and an edit as a patch.
    let head = json!({"type": "run", "runId": id, "runtime": "cli-pi", "model": MODEL,
        "shares": {"thinking": "unknown", "toolStart": true, "diff": "patch", "cost": "step"}});
    std::iter::once(head)
        .chain(list)
        .zip(1u64..)
        .map(|(mut record, seq)| {
            record["v"] = 1.into();
            record["seq"] = seq.into();
            if record.get("at").is_none() {
                record["at"] = began.into();
            }
            serde_json::from_value(record).expect("a step record")
        })
        .collect()
}

fn thinking(id: &str, text: &str) -> Value {
    json!({"type": "thinking", "id": id, "form": "summary", "text": text})
}

fn say(id: &str, text: &str) -> Value {
    json!({"type": "say", "id": id, "text": text})
}

fn read(id: &str, path: &str, output: &str) -> Value {
    json!({"type": "tool", "id": id, "kind": "read", "title": path, "state": "ok",
        "output": output})
}

fn search(id: &str, pattern: &str, output: &str) -> Value {
    json!({"type": "tool", "id": id, "kind": "search", "title": pattern, "state": "ok",
        "output": output})
}

fn command(id: &str, title: &str, took: u64, exit: i64, output: &str) -> Value {
    let word = if exit == 0 { "ok" } else { "failed" };
    json!({"type": "tool", "id": id, "kind": "command", "title": title, "state": word,
        "exit": exit, "ms": took, "output": output})
}

fn running(id: &str, title: &str, since: &str, output: &str) -> Value {
    json!({"type": "tool", "id": id, "kind": "command", "title": title, "state": "running",
        "at": since, "output": output})
}

fn edit() -> Value {
    json!({"type": "tool", "id": "edit", "kind": "edit", "title": "src/cart/discount.ts",
        "state": "ok",
        "files": [{"path": "src/cart/discount.ts", "change": "update", "patch": PATCH}]})
}

fn usage(tokens_in: u64, tokens_out: u64, cost: f64) -> Value {
    json!({"type": "usage", "id": "usage", "scope": "step", "in": tokens_in, "out": tokens_out,
        "costUsd": cost})
}

fn end(at: &str, outcome: &str) -> Value {
    json!({"type": "end", "at": at, "outcome": outcome})
}

/// Reads a finished run's steps into the kept store, as the page does for an older turn.
fn keep(state: &mut State, id: &str, records: Vec<StepRecord>) {
    let reader = state.kept.begin(id);
    update(
        state,
        Msg::KeptSteps {
            id: reader,
            run_id: id.to_string(),
            records,
            unread: 0,
        },
    );
    state.kept.finish(reader, id, FollowEnd::Ended);
}

fn follow(state: &mut State, records: Vec<StepRecord>) {
    let id = state.steps.reader_id;
    update(
        state,
        Msg::Steps {
            id,
            records,
            unread: 0,
        },
    );
}

/// The turn that ran and ended while the page watched it.
struct Turn {
    began: &'static str,
    ended: &'static str,
    word: &'static str,
    took: u64,
}

const FIX_RUN: &str = "20261125T224200Z-1a2b3c4d";
const SUITE_RUN: &str = "20261125T222824Z-5d7e2a90";

const DONE_TURN: Turn = Turn {
    began: "2026-11-25T22:42:00.000Z",
    ended: "2026-11-25T22:42:21.000Z",
    word: "done",
    took: 21_000,
};

/// The page after one question was worked: followed while it ran, then ended.
fn finished(cols: u16, rows: u16, turn: &Turn, answer: Option<&str>, steps: Vec<Value>) -> State {
    let mut state = page(cols, rows, BOT, "2026-11-25T22:43:00.000Z");
    let asked = message("human", "q", turn.began, ASKED, None);
    talk(&mut state, vec![asked.clone()]);
    show(
        &mut state,
        BOT,
        vec![run(turn.began, FIX_RUN, "working", None)],
    );
    let outcome = if turn.word == "done" {
        "completed"
    } else {
        "failed"
    };
    let mut list = steps;
    list.push(end(turn.ended, outcome));
    follow(&mut state, records(turn.began, FIX_RUN, list));
    let id = state.steps.reader_id;
    update(
        &mut state,
        Msg::FollowEnded {
            id,
            end: FollowEnd::Ended,
        },
    );
    show(
        &mut state,
        BOT,
        vec![run(turn.began, FIX_RUN, turn.word, Some(turn.took))],
    );
    if let Some(answer) = answer {
        let reply = message("bot", "a", turn.ended, answer, Some(FIX_RUN));
        talk(&mut state, vec![asked, reply]);
    }
    state
}

/// Folds or opens the page's row of one call, as a click on its head does.
fn toggle(state: &mut State, run_id: &str, call: &str) {
    let number = state
        .steps
        .steps
        .iter()
        .find(|step| step.record.id.as_deref() == Some(call))
        .map(|step| step.number)
        .expect("the call is held");
    state.steps.toggle_tool_open(run_id, number);
}

fn reported(state: &mut State, run_id: &str, began: &str, since: &str, title: &str) {
    let activity: ActivityPayload = serde_json::from_value(json!({"version": 1, "groups": [{
        "id": "working", "title": "Working", "rows": [{"identity": IDENTITY, "botId": BOT,
        "state": "working", "at": began, "runId": run_id, "progress": {"step": {
        "kind": "command", "title": title, "since": since, "running": true}}}]}]}))
    .expect("an activity payload");
    land(state, Surface::Activity, Payload::Activity(activity.groups));
}

// ───────────────────────────────────────────────────────────────────
// 3. THE SCENES
// ───────────────────────────────────────────────────────────────────

fn done(cols: u16, rows: u16) -> State {
    finished(
        cols,
        rows,
        &DONE_TURN,
        Some(ANSWER),
        vec![
            thinking("t1", THOUGHT),
            read("r1", "src/cart/checkout.ts", CHECKOUT),
            read("r2", "src/cart/discount.ts", DISCOUNT),
            command(
                "c1",
                "grep -rn applyDiscounts src",
                1_000,
                0,
                "src/cart/checkout.ts:1",
            ),
            thinking("t2", SECOND_THOUGHT),
            say("s1", SAID),
            edit(),
            command("c2", "./scripts/test.sh", 2_000, 0, PASSED),
            usage(74_000, 214, 0.04),
        ],
    )
}

fn command_screen(cols: u16, rows: u16) -> State {
    let first = "2026-11-25T22:27:00.000Z";
    let first_end = "2026-11-25T22:28:00.000Z";
    let now = "2026-11-25T22:29:00.000Z";
    let began = "2026-11-25T22:28:24.000Z";
    let since = "2026-11-25T22:28:45.000Z";
    let mut state = page(cols, rows, BOT, now);
    talk(
        &mut state,
        vec![
            message("human", "q", first, ASKED, None),
            message("bot", "a", first_end, ANSWER, Some(FIX_RUN)),
            message("human", "q2", began, "Run the whole suite again.", None),
        ],
    );
    keep(
        &mut state,
        FIX_RUN,
        records(
            first,
            FIX_RUN,
            vec![
                thinking(
                    "t1",
                    "The total is wrong only when a code is entered twice. I will read how the \
                     discounts are applied.",
                ),
                read("r1", "src/cart/discount.ts", DISCOUNT_SHORT),
                edit(),
                command("c1", "./scripts/test.sh", 2_000, 0, PASSED),
                say("s1", ANSWER),
                end(first_end, "completed"),
            ],
        ),
    );
    show(
        &mut state,
        BOT,
        vec![
            run(first, FIX_RUN, "done", Some(60_000)),
            run(began, SUITE_RUN, "working", None),
        ],
    );
    follow(
        &mut state,
        records(
            began,
            SUITE_RUN,
            vec![
                thinking(
                    "t1",
                    "The change touches every price, so the whole suite has to run.",
                ),
                running(
                    "c1",
                    "./scripts/test.sh 3",
                    since,
                    "one\ntwo\nthree\nfour\nfive",
                ),
                usage(18_000, 52, 0.01),
            ],
        ),
    );
    reported(&mut state, SUITE_RUN, began, since, "./scripts/test.sh 3");
    // The proposal draws the older turn's change folded, as after a click on it.
    let kept = state.kept.by_run.get_mut(FIX_RUN).expect("the run is kept");
    let number = kept
        .store
        .steps
        .iter()
        .find(|step| step.record.id.as_deref() == Some("edit"))
        .map(|step| step.number)
        .expect("the edit is kept");
    kept.store.toggle_tool_open(FIX_RUN, number);
    state
}

fn queued(cols: u16, rows: u16) -> State {
    let began = "2026-11-25T22:42:00.000Z";
    let since = "2026-11-25T22:42:28.000Z";
    let mut state = page(cols, rows, BOT, began);
    talk(&mut state, Vec::new());
    for c in ASKED.chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    update(&mut state, Msg::Key(Key::Enter));
    // The next read of the conversation holds the sent message, as the backend writes it first.
    talk(&mut state, vec![message("human", "q", began, ASKED, None)]);
    state.now = ms("2026-11-25T22:42:36.000Z");
    show(&mut state, BOT, vec![run(began, FIX_RUN, "working", None)]);
    follow(
        &mut state,
        records(
            began,
            FIX_RUN,
            vec![
                thinking("t1", THOUGHT),
                read("r1", "src/cart/checkout.ts", CHECKOUT),
                read("r2", "src/cart/discount.ts", DISCOUNT),
                running("c1", "grep -rn applyDiscounts src", since, ""),
                json!({"type": "usage", "id": "usage", "scope": "step", "out": 52}),
            ],
        ),
    );
    reported(
        &mut state,
        FIX_RUN,
        began,
        since,
        "grep -rn applyDiscounts src",
    );
    for c in "Then look at the receipt mail.".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    update(&mut state, Msg::Key(Key::Enter));
    state
}

fn failed(cols: u16, rows: u16) -> State {
    let turn = Turn {
        word: "failed",
        ..DONE_TURN
    };
    finished(
        cols,
        rows,
        &turn,
        None,
        vec![
            thinking("t1", THOUGHT),
            read("r1", "src/cart/checkout.ts", CHECKOUT),
            read("r2", "src/cart/discount.ts", DISCOUNT),
            command(
                "c1",
                "grep -rn applyDiscounts src",
                1_000,
                0,
                "src/cart/checkout.ts:1",
            ),
            thinking("t2", SECOND_THOUGHT),
            say("s1", SAID),
            edit(),
            command("c2", "npm run lint", 4_000, 1, LINT),
            usage(55_000, 102, 0.02),
        ],
    )
}

fn grouped(cols: u16, rows: u16) -> State {
    finished(
        cols,
        rows,
        &DONE_TURN,
        Some(ANSWER),
        vec![
            thinking(
                "t1",
                "Four lookups first, then the suite, so the answer rests on what the code really \
                 does.",
            ),
            read("r1", "src/cart/checkout.ts", CHECKOUT),
            read("r2", "src/cart/discount.ts", DISCOUNT),
            search(
                "g1",
                "applyDiscounts",
                "src/cart/checkout.ts:1:import { applyDiscounts } from \"./discount\";",
            ),
            search(
                "g2",
                "discount.active",
                "src/cart/discount.ts:8:    if (discount.active) {",
            ),
            command("c1", "./scripts/test.sh", 1_500, 1, BROKEN),
            edit(),
            command("c2", "./scripts/test.sh", 1_900, 0, PASSED),
            say("s1", ANSWER),
            usage(74_000, 214, 0.04),
        ],
    )
}

fn group(cols: u16, rows: u16) -> State {
    let mut state = grouped(cols, rows);
    toggle(&mut state, FIX_RUN, "edit");
    state
}

fn group_open(cols: u16, rows: u16) -> State {
    let mut state = grouped(cols, rows);
    update(&mut state, Msg::Key(Key::Ctrl('o')));
    toggle(&mut state, FIX_RUN, "edit");
    if cols == 80 {
        // The proposal stands scrolled up to the first test run.
        for back in (0..200).rev() {
            state.chat_view.scroll_from_bottom = back;
            let (text, _) = draw(&state, cols, rows);
            let found = text
                .lines()
                .nth(2)
                .is_some_and(|row| row.contains("Exit 1"));
            if found {
                break;
            }
        }
    }
    state
}

fn run_page(cols: u16, rows: u16) -> State {
    const ID: &str = "20261124T205000Z-aa11bb22";
    let began = "2026-11-24T21:50:00.000Z";
    let ended = "2026-11-24T21:54:12.000Z";
    let mut state = page(cols, rows, "price-watch", "2026-11-25T09:00:00.000Z");
    talk(&mut state, Vec::new());
    show(
        &mut state,
        "price-watch",
        vec![run(began, ID, "working", None)],
    );
    follow(&mut state, records(began, ID, vec![end(ended, "failed")]));
    let id = state.steps.reader_id;
    update(
        &mut state,
        Msg::FollowEnded {
            id,
            end: FollowEnd::Ended,
        },
    );
    show(
        &mut state,
        "price-watch",
        vec![run(began, ID, "failed", Some(252_000))],
    );
    state.timelines.in_flight = false;
    update(&mut state, Msg::Key(Key::Ctrl('p')));
    for c in "detail".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    update(&mut state, Msg::Key(Key::Enter));
    let shown: RunShowPayload = serde_json::from_value(json!({"version": 1, "run": {
        "runId": ID, "botId": "price-watch", "source": "schedule", "dispatchedAt": began,
        "exit": {"reason": "postcheck-failed", "class": "environment",
            "detail": "The remote branch changed while this run was working."},
        "durationMinutes": 4.2, "costUsd": 0.0123,
        "delivery": [{"channel": "telegram", "target": "ops", "state": "delivered",
            "evidence": "message 4411"}],
        "worktree": {"path": "/trees/price-watch-aa11bb22", "branch": "bots/price-watch-aa11bb22",
            "keptReason": "dirty", "diffStat": "2 files changed, 14 insertions(+)"},
        "sinceApproval": {"approvedAt": "2026-11-20T10:00:00.000Z", "done": 2, "failed": 1}}}))
    .expect("a run payload");
    update(
        &mut state,
        Msg::RunShown {
            run_id: ID.to_string(),
            outcome: Ok(Read {
                payload: Payload::Run(Box::new(shown.run)),
                warning: None,
            }),
        },
    );
    state
}

fn start(cols: u16, rows: u16) -> State {
    let mut state = page(cols, rows, BOT, "2026-11-25T22:43:00.000Z");
    talk(&mut state, Vec::new());
    show(&mut state, BOT, Vec::new());
    state
}

// ───────────────────────────────────────────────────────────────────
// 4. THE EDGES
// ───────────────────────────────────────────────────────────────────

fn start_without_bots(cols: u16, rows: u16) -> State {
    page_of(cols, rows, &[], "", "2026-11-25T22:43:00.000Z")
}

fn start_with_one_bot(cols: u16, rows: u16) -> State {
    let mut state = page_of(cols, rows, &[BOT], BOT, "2026-11-25T22:43:00.000Z");
    talk(&mut state, Vec::new());
    show(&mut state, BOT, Vec::new());
    state
}

/// A page whose one finished run the screen never followed, so no step of it is held.
fn closed(cols: u16, rows: u16, run_entry: Value) -> State {
    let mut state = page(cols, rows, BOT, "2026-11-25T22:43:00.000Z");
    let began = DONE_TURN.began;
    talk(
        &mut state,
        vec![
            message("human", "q", began, ASKED, None),
            message("bot", "a", DONE_TURN.ended, SAID, Some(FIX_RUN)),
        ],
    );
    show(&mut state, BOT, vec![run_entry]);
    state
}

fn no_step_count(cols: u16, rows: u16) -> State {
    let entry = run(DONE_TURN.began, FIX_RUN, "done", Some(DONE_TURN.took));
    closed(cols, rows, entry)
}

fn no_length(cols: u16, rows: u16) -> State {
    let entry = run(DONE_TURN.began, FIX_RUN, "done", None);
    closed(cols, rows, entry)
}

/// A run whose start the read gives in no form a clock can be read from.
fn no_clock(cols: u16, rows: u16) -> State {
    let entry = run("", FIX_RUN, "done", Some(DONE_TURN.took));
    closed(cols, rows, entry)
}

fn stopped_by_operator(cols: u16, rows: u16) -> State {
    let mut entry = run(DONE_TURN.began, FIX_RUN, "failed", Some(DONE_TURN.took));
    entry["reason"] = "stopped-by-operator".into();
    closed(cols, rows, entry)
}

/// The finished turn of a runtime whose model id carries no effort.
fn plain_model(cols: u16, rows: u16) -> State {
    let mut state = page(cols, rows, BOT, "2026-11-25T22:43:00.000Z");
    let began = DONE_TURN.began;
    talk(&mut state, vec![message("human", "q", began, ASKED, None)]);
    show(&mut state, BOT, vec![run(began, FIX_RUN, "working", None)]);
    let mut list = records(
        began,
        FIX_RUN,
        vec![usage(74_000, 214, 0.04), end(DONE_TURN.ended, "completed")],
    );
    list[0].model = Some("opencode-go/deepseek-v4.1-flash".to_string());
    follow(&mut state, list);
    let done = run(began, FIX_RUN, "done", Some(DONE_TURN.took));
    show(&mut state, BOT, vec![done]);
    state
}

// ───────────────────────────────────────────────────────────────────
// 5. WRITING
// ───────────────────────────────────────────────────────────────────

fn colour(colour: Color) -> String {
    match colour {
        Color::Reset => "-".to_string(),
        Color::Rgb(r, g, b) => format!("#{r:02x}{g:02x}{b:02x}"),
        other => format!("{other:?}").replace(' ', ""),
    }
}

fn ink(cell: &Cell) -> String {
    let modifiers = format!("{:?}", cell.modifier).replace(' ', "");
    format!("{} {} {modifiers}", colour(cell.fg), colour(cell.bg))
}

/// The frame as text and as runs of equal ink.
fn draw(state: &State, cols: u16, rows: u16) -> (String, String) {
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
    let options = Options {
        tier: Tier::Rgb,
        ..Options::default()
    };
    terminal
        .draw(|frame| bots_tui::screens::draw(frame, state, &options))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer();
    let mut text = String::new();
    let mut cells = String::new();
    for y in 0..rows {
        let row: String = (0..cols).map(|x| buffer[(x, y)].symbol()).collect();
        text.push_str(row.trim_end());
        text.push('\n');
        let mut from = 0;
        for x in 1..=cols {
            if x == cols || ink(&buffer[(x, y)]) != ink(&buffer[(from, y)]) {
                let last = x - 1;
                cells.push_str(&format!("{y} {from}-{last} {}\n", ink(&buffer[(from, y)])));
                from = x;
            }
        }
    }
    (text, cells)
}

type Scene = fn(u16, u16) -> State;

#[test]
#[ignore = "writes frames for a picture check"]
fn write_the_proposal_scenes() {
    let folder = std::env::var("BOTS_SCENES_OUT").expect("BOTS_SCENES_OUT names a folder");
    let folder = Path::new(&folder);
    std::fs::create_dir_all(folder).expect("the folder is made");
    let scenes: [(&str, Scene); 15] = [
        ("done", done),
        ("command", command_screen),
        ("queued", queued),
        ("failed", failed),
        ("group", group),
        ("group-open", group_open),
        ("run", run_page),
        ("start", start),
        ("start-no-bot", start_without_bots),
        ("start-one-bot", start_with_one_bot),
        ("closing-no-steps", no_step_count),
        ("closing-no-length", no_length),
        ("closing-no-clock", no_clock),
        ("closing-stopped", stopped_by_operator),
        ("model-no-effort", plain_model),
    ];
    for (name, scene) in scenes {
        for (cols, rows) in [(120, 40), (80, 24)] {
            let (text, cells) = draw(&scene(cols, rows), cols, rows);
            let stem = format!("{name}-{cols}");
            std::fs::write(folder.join(format!("{stem}.txt")), text).expect("the frame writes");
            std::fs::write(folder.join(format!("{stem}.cells")), cells).expect("the inks write");
        }
    }
}
