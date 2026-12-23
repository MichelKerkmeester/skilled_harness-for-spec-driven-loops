// ───────────────────────────────────────────────────────────────────
// MODULE: Live View States
// ───────────────────────────────────────────────────────────────────

//! The states of the live view the flow tests and the recorded frames share.
//! Each one is reached through the reducer, by the messages and the keys that lead there.

use ratatui::backend::TestBackend;
use ratatui::Terminal;
use serde_json::{json, Value};

use bots_tui::ids::{BotId, ItemId, Surface};
use bots_tui::keys::Key;
use bots_tui::model::{
    parse_utc, ActivityGroup, ActivityRow, InboxItem, ItemState, Message, Role, RunEntry,
    RunProgress, RunState, RunStep, StatusLastRun, StatusPayload, StatusRow, TimelineEntry,
    TimelinePayload, Transcript,
};
use bots_tui::state::{Effect, FollowEnd, Msg, Payload, Read, State};
use bots_tui::update::update;
use bots_tui::{screens, Options};

/// The bot whose run the states show.
pub const BOT: &str = "checkout-builder";

/// The run every state shows.
pub const RUN: &str = "20261125T123320Z-5a6b7c8d";

/// The clock every state is drawn at, twelve minutes after the run began.
pub const NOW: &str = "2026-11-25T12:45:41.000Z";

/// An instant of the day the runs take place on.
pub fn at(clock: &str) -> String {
    format!("2026-11-25T{clock}.000Z")
}

/// The clock the states are drawn at.
pub fn now() -> i64 {
    parse_utc(NOW).expect("the fixed clock parses")
}

/// The rows a state draws with these options.
pub fn rows_with(state: &State, opts: &Options) -> Vec<String> {
    let (cols, rows) = (state.size.cols, state.size.rows);
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
    terminal
        .draw(|frame| screens::draw(frame, state, opts))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer();
    (0..rows)
        .map(|y| (0..cols).map(|x| buffer[(x, y)].symbol()).collect())
        .collect()
}

/// The rows a state draws.
pub fn rows_of(state: &State) -> Vec<String> {
    rows_with(state, &Options::default())
}

/// Presses one key.
pub fn press(state: &mut State, key: Key) -> Vec<Effect> {
    update(state, Msg::Key(key))
}

/// Lands a read of one surface, as a refresh would.
fn land(state: &mut State, surface: Surface, generation: u64, payload: Payload) {
    let outcome = Ok(Read {
        payload,
        warning: None,
    });
    update(
        state,
        Msg::Fetched {
            surface,
            generation,
            outcome,
        },
    );
}

/// Lands a read of the shown bot's page that names these runs, oldest first.
pub fn land_page(state: &mut State, runs: &[(&str, &str)]) -> Vec<Effect> {
    let entries = runs
        .iter()
        .map(|(id, word)| {
            TimelineEntry::Run(RunEntry {
                run_id: Some((*id).to_string()),
                at: at("12:33:20"),
                state: (*word).to_string(),
                duration_ms: (*word != "working").then_some(9 * 60_000),
                ..RunEntry::default()
            })
        })
        .collect();
    let bot = state.chat_view.bot.clone().expect("a bot is shown");
    let generation = state.timelines.generation;
    let outcome = Ok(Read {
        payload: Payload::Timeline(TimelinePayload {
            entries,
            ..TimelinePayload::default()
        }),
        warning: None,
    });
    update(
        state,
        Msg::Shown {
            bot,
            generation,
            outcome,
        },
    )
}

/// Lands records from the follow that is out, numbered after the last one read.
pub fn land_steps(state: &mut State, records: Vec<Value>) -> Vec<Effect> {
    let from = state.steps.last_seq + 1;
    let records = (from..)
        .zip(records)
        .map(|(seq, mut record)| {
            record["v"] = 1.into();
            record["seq"] = seq.into();
            serde_json::from_value(record).expect("a step record")
        })
        .collect();
    let id = state.steps.reader_id;
    update(
        state,
        Msg::Steps {
            id,
            records,
            unread: 0,
        },
    )
}

/// Lands the end of the follow that is out.
pub fn land_end(state: &mut State, end: FollowEnd) -> Vec<Effect> {
    let id = state.steps.reader_id;
    update(state, Msg::FollowEnded { id, end })
}

/// Lands a questions read in which this bot asks.
pub fn land_question(state: &mut State, bot: &str) {
    let asked = InboxItem {
        id: ItemId("q1".to_string()),
        bot_id: bot.to_string(),
        question: "Widen the scope or split it?".to_string(),
        state: ItemState::Open,
        at: at("12:44:00"),
        expires_at: "2026-11-26T12:44:00.000Z".to_string(),
        ..InboxItem::default()
    };
    let generation = state.inbox.generation;
    land(
        state,
        Surface::Inbox,
        generation,
        Payload::Inbox(vec![asked]),
    );
}

/// Lands a chat read in which the shown bot was told what the run is about.
pub fn land_chat(state: &mut State) {
    let turn = Message {
        id: "q1".to_string(),
        bot_id: BOT.to_string(),
        role: Role::Human,
        text: "Fix the empty address form".to_string(),
        at: at("12:33:00"),
        ..Message::default()
    };
    let chat = Transcript {
        messages: vec![turn],
        ..Transcript::default()
    };
    let generation = state.chat.generation;
    land(state, Surface::Chat, generation, Payload::Chat(chat));
}

/// The page of the shown bot among seven, two others at work, its run named by the page.
pub fn page(cols: u16, rows: u16) -> State {
    page_of(cols, rows, BOT, "working")
}

/// The page of one of the bots, whose last run has this state word.
pub fn page_of(cols: u16, rows: u16, shown: &str, word: &str) -> State {
    let mut state = State {
        now: now(),
        mouse: true,
        ..State::default()
    };
    update(&mut state, Msg::Resize { cols, rows });
    let bots = [
        BOT,
        "docs-sweep",
        "api-reviewer",
        "release-notes",
        "archive",
        "changelog",
        "triage",
    ];
    let row = |id: &&str| StatusRow {
        kind: "bot".to_string(),
        bot_id: (*id).to_string(),
        last_run: Some(StatusLastRun {
            run_id: Some("20261124T090000Z-00000000".to_string()),
            exit_reason: Some("completed".to_string()),
            ..StatusLastRun::default()
        }),
        ..StatusRow::default()
    };
    let status = StatusPayload {
        rows: bots.iter().map(row).collect(),
        ..StatusPayload::default()
    };
    let generation = state.status.generation;
    land(
        &mut state,
        Surface::Status,
        generation,
        Payload::Status(status),
    );
    let step = |kind: &str, title: &str, since: &str| RunProgress {
        step: Some(RunStep {
            kind: kind.to_string(),
            title: title.to_string(),
            since: at(since),
            running: Default::default(),
        }),
        ..RunProgress::default()
    };
    let working = |id: &&str| ActivityRow {
        bot_id: (*id).to_string(),
        state: RunState::Working,
        at: at("12:33:20"),
        progress: Some(match *id {
            "docs-sweep" => step("edit", "docs/install.md", "12:45:30"),
            "api-reviewer" => step("read", "src/api/routes.ts", "12:45:20"),
            _ => step("command", "npm run build", "12:45:00"),
        }),
        ..ActivityRow::default()
    };
    let activity = vec![ActivityGroup {
        id: "working".to_string(),
        title: "Working".to_string(),
        rows: (bots[..3].iter())
            .filter(|id| **id != shown || word == "working")
            .map(working)
            .collect(),
    }];
    let generation = state.activity.generation;
    land(
        &mut state,
        Surface::Activity,
        generation,
        Payload::Activity(activity),
    );
    let generation = state.inbox.generation;
    land(
        &mut state,
        Surface::Inbox,
        generation,
        Payload::Inbox(Vec::new()),
    );
    state.chat_view.bot = Some(BotId(shown.to_string()));
    land_page(&mut state, &[(RUN, word)]);
    state
}

/// The record that opens a run.
pub fn run_record(runtime: &str, thinking: &str, tool_start: bool) -> Value {
    json!({"at": at("12:33:20"), "type": "run", "runId": RUN, "runtime": runtime,
        "source": "a sample",
        "shares": {"thinking": thinking, "toolStart": tool_start, "diff": "patch", "cost": "end"}})
}

/// What the bot was told, the first step of every run.
pub fn task() -> Value {
    json!({"at": at("12:33:20"), "type": "task", "text": "Fix the empty address form"})
}

/// This many finished reads, each one row tall.
pub fn reads(count: usize) -> Vec<Value> {
    (1..=count)
        .map(|n| {
            json!({"at": at("12:40:00"), "type": "tool", "id": format!("read-{n}"), "kind": "read",
                "title": format!("src/checkout/part-{n}.ts"), "state": "ok", "output": "one line"})
        })
        .collect()
}

pub fn thought() -> Value {
    json!({"at": at("12:41:02"), "type": "thinking", "id": "thought", "form": "summary",
        "ms": 12_000,
        "text": "**Looking at the address form**\n\nThe address form has no error state yet. I will check how the lookup client \
            reports a timeout before I change the form."})
}

pub fn read() -> Value {
    json!({"at": at("12:41:10"), "type": "tool", "id": "read", "kind": "read", "state": "ok",
        "title": "src/checkout/address-form.tsx", "output": "code\n".repeat(212)})
}

pub fn search() -> Value {
    json!({"at": at("12:41:20"), "type": "tool", "id": "search", "kind": "search", "state": "ok",
        "title": "timedOut in src/lookup", "output": "a.ts:18\nb.ts:44\nb.ts:52"})
}

/// A command that worked, with 47 lines of output.
pub fn tests() -> Value {
    json!({"at": at("12:42:00"), "type": "tool", "id": "tests", "kind": "command", "state": "ok",
        "title": "npm test -- address-form", "exit": 0, "ms": 8_200,
        "output": format!("{}31 tests passed", "  ✓ a test\n".repeat(46))})
}

/// An edit that changed four lines.
pub fn edit() -> Value {
    json!({"at": at("12:43:00"), "type": "tool", "id": "edit", "kind": "edit", "state": "ok",
    "title": "src/checkout/address-form.tsx",
    "files": [{"path": "src/checkout/address-form.tsx", "change": "update", "patch": concat!(
        "@@ -40,5 +40,7 @@\n   const result = await lookup(postcode);\n \n",
        "-  if (!result) return null;\n+  if (result.timedOut) {\n",
        "+    return <AddressRetry />;\n+  }\n",
        "   return <AddressFields value={result} />;\n }",
    )}]})
}

/// A command that failed, with 26 lines of output.
pub fn lint() -> Value {
    json!({"at": at("12:44:00"), "type": "tool", "id": "lint", "kind": "command",
    "state": "failed", "title": "npm run lint", "exit": 1, "ms": 4_000,
    "output": format!(
        "{}src/checkout/address-form.tsx\n  18:9   error  'retries' is assigned but never used\n  \
            61:3   warn   Unexpected console statement\n1 error, 1 warning",
        "checked a file\n".repeat(22),
    )})
}

/// A command that runs for 41 seconds.
pub fn build() -> Value {
    json!({"at": at("12:45:00"), "type": "tool", "id": "build", "kind": "command",
        "state": "running", "title": "npm run build"})
}

/// An open view on the shown bot's run, these records read.
pub fn watching(cols: u16, rows: u16, records: Vec<Value>) -> State {
    let mut state = page(cols, rows);
    press(&mut state, Key::Ctrl('t'));
    land_steps(&mut state, records);
    state
}

/// The records of a run of 38 steps that still works.
pub fn working_records() -> Vec<Value> {
    let mut records = vec![run_record("cli-claude-code", "summary", true), task()];
    records.extend(reads(31));
    records.extend([
        thought(),
        read(),
        search(),
        tests(),
        edit(),
        lint(),
        build(),
    ]);
    records
}

/// The talk of a bot at work with the steps view closed: its newest thought and its last steps.
#[allow(dead_code, reason = "only the recorded frames draw it")]
pub fn thinking_in_chat(cols: u16, rows: u16) -> State {
    let mut state = page(cols, rows);
    land_chat(&mut state);
    land_steps(&mut state, working_records());
    state
}

/// A run at work while no tool runs, 41 seconds after its newest record.
pub fn between(cols: u16, rows: u16) -> State {
    let mut records = vec![run_record("cli-claude-code", "summary", true), task()];
    records.extend(reads(33));
    records.extend([
        thought(),
        read(),
        tests(),
        edit(),
        lint(),
        json!({"at": at("12:45:00"), "type": "usage", "id": "u1", "scope": "step"}),
    ]);
    watching(cols, rows, records)
}

/// The same run among these bots: `digest` asks, `nightly-report` failed, `docs-sweep` thinks and
/// `archive` is switched off.
pub fn between_among(cols: u16, rows: u16, bots: &[&str]) -> State {
    let mut state = between(cols, rows);
    let row = |id: &&str| {
        let (began, reason, class) = match *id {
            "digest" => ("12:36:41", "awaiting-decision", Some("operator")),
            "nightly-report" => ("12:41:41", "error", Some("author")),
            "archive" => ("11:45:41", "disabled", None),
            _ => ("11:45:41", "completed", None),
        };
        StatusRow {
            kind: "bot".to_string(),
            bot_id: (*id).to_string(),
            last_run: Some(StatusLastRun {
                run_id: Some("20261124T090000Z-00000000".to_string()),
                dispatched_at: Some(at(began)),
                exit_reason: Some(reason.to_string()),
                exit_class: class.map(str::to_string),
            }),
            ..StatusRow::default()
        }
    };
    let status = StatusPayload {
        rows: bots.iter().map(row).collect(),
        ..StatusPayload::default()
    };
    let generation = state.status.generation;
    land(
        &mut state,
        Surface::Status,
        generation,
        Payload::Status(status),
    );
    let working = |id: &str, began: &str, kind: &str, title: &str, running: Option<bool>| {
        let step = RunStep {
            kind: kind.to_string(),
            title: title.to_string(),
            since: at("12:45:00"),
            running,
        };
        ActivityRow {
            bot_id: id.to_string(),
            state: RunState::Working,
            at: at(began),
            progress: Some(RunProgress {
                step: Some(step),
                ..RunProgress::default()
            }),
            ..ActivityRow::default()
        }
    };
    let thought = "The install page still names the old command";
    let activity = vec![ActivityGroup {
        id: "working".to_string(),
        title: "Working".to_string(),
        rows: vec![
            working(BOT, "12:33:20", "command", "npm run lint", Some(false)),
            working("docs-sweep", "12:42:41", "thinking", thought, Some(true)),
        ],
    }];
    let generation = state.activity.generation;
    land(
        &mut state,
        Surface::Activity,
        generation,
        Payload::Activity(activity),
    );
    let asked = InboxItem {
        id: ItemId("q1".to_string()),
        bot_id: "digest".to_string(),
        question: "Which channel?".to_string(),
        state: ItemState::Open,
        at: at("12:36:41"),
        expires_at: "2026-11-26T12:44:00.000Z".to_string(),
        ..InboxItem::default()
    };
    let generation = state.inbox.generation;
    land(
        &mut state,
        Surface::Inbox,
        generation,
        Payload::Inbox(vec![asked]),
    );
    state
}

/// A finished run with its thought in view.
pub fn thought_over(cols: u16, rows: u16) -> State {
    let mut state = page_of(cols, rows, BOT, "done");
    press(&mut state, Key::Ctrl('t'));
    let run = run_record("cli-claude-code", "summary", true);
    let end = json!({"at": at("12:50:30"), "type": "end", "outcome": "completed"});
    land_steps(&mut state, vec![run, task(), thought(), read(), end]);
    land_end(&mut state, FollowEnd::Ended);
    state
}

/// A thought of eleven rows, folded.
pub fn long_thought(cols: u16, rows: u16) -> State {
    let mut long = thought();
    long["text"] = concat!(
        "**Looking at the address form**\n\nThe address form has no error state yet. The lookup ",
        "client can fail in three ways:\n- the server answers with an error\n- the answer takes ",
        "longer than 5 seconds\n- the postcode is not known\n\nOnly the third one is handled. I ",
        "will look at the client first, then add one state for all three and write a test for ",
        "each of them.",
    )
    .into();
    watching(
        cols,
        rows,
        vec![run_record("cli-claude-code", "summary", true), long],
    )
}

/// A subagent at work under its own step.
pub fn subagent(cols: u16, rows: u16) -> State {
    let agent = json!({"at": at("12:44:39"), "type": "tool", "id": "agent", "kind": "agent",
        "title": "check the lookup client", "state": "running"});
    let mut client = read();
    client["at"] = at("12:44:41").into();
    client["title"] = "src/lookup/client.ts".into();
    client["output"] = "code\n".repeat(88).into();
    client["parent"] = "agent".into();
    let mut look = search();
    look["at"] = at("12:45:37").into();
    look["state"] = "running".into();
    look["parent"] = "agent".into();
    let run = run_record("cli-claude-code", "summary", true);
    watching(cols, rows, vec![run, agent, client, look])
}

/// The steps of a finished run that could not be read, while another bot asks.
pub fn unread(cols: u16, rows: u16) -> State {
    let mut state = page_of(cols, rows, BOT, "done");
    press(&mut state, Key::Ctrl('t'));
    land_question(&mut state, "digest");
    land_end(
        &mut state,
        FollowEnd::Failed("bots: steps-unreadable: EIO".to_string()),
    );
    state
}

/// A run at work, the newest step in view.
pub fn working(cols: u16, rows: u16) -> State {
    watching(cols, rows, working_records())
}

/// The failed step before the newest one, opened.
pub fn failed_open(cols: u16, rows: u16) -> State {
    let mut state = working(cols, rows);
    press(&mut state, Key::Up);
    press(&mut state, Key::Enter);
    state
}

/// An edit, opened as a diff.
pub fn edit_open(cols: u16, rows: u16) -> State {
    let mut state = working(cols, rows);
    press(&mut state, Key::Up);
    press(&mut state, Key::Up);
    press(&mut state, Key::Enter);
    state
}

/// Long output with its middle cut, opened.
pub fn long_open(cols: u16, rows: u16) -> State {
    let mut long = tests();
    long["output"] = concat!(
        "✓ shows the fields for a known postcode\n✓ keeps the typed house number\n",
        "✓ caps the retries at 3\n31 tests passed",
    )
    .into();
    long["cut"] = json!({"at": 2, "lines": 1_204, "chars": 98_304});
    let mut records = vec![run_record("cli-codex", "summary", true), task()];
    records.extend(reads(35));
    records.extend([long, lint(), build()]);
    let mut state = watching(cols, rows, records);
    for key in [Key::Up, Key::Up, Key::Enter] {
        press(&mut state, key);
    }
    state
}

/// The view held at the third step while fourteen new ones came.
pub fn held(cols: u16, rows: u16) -> State {
    let mut records = vec![run_record("cli-claude-code", "summary", true), task()];
    records.extend([thought(), read(), search(), tests()]);
    records.extend(reads(20));
    let mut state = watching(cols, rows, records);
    for key in [Key::Home, Key::Down, Key::Down, Key::Down] {
        press(&mut state, key);
    }
    let mut newer = reads(33).split_off(20);
    newer.push(build());
    land_steps(&mut state, newer);
    state
}

/// The records that end a run of 61 steps.
fn done_records() -> Vec<Value> {
    let mut records = vec![run_record("cli-claude-code", "summary", true), task()];
    records.extend(reads(58));
    let mut again = lint();
    again["at"] = at("12:46:00").into();
    again["id"] = "lint-again".into();
    again["state"] = "ok".into();
    again["exit"] = 0.into();
    again["ms"] = 3_800.into();
    again["output"] = "no problems".into();
    records.extend([
        lint(),
        again,
        json!({"at": at("12:50:00"), "type": "say", "id": "answer", "final": true, "text":
            "The form now shows a retry state when the lookup times out. 32 tests pass."}),
        json!({"at": at("12:50:20"), "type": "usage", "id": "run", "scope": "run",
            "in": 80_000, "out": 8_100}),
        json!({"at": at("12:50:30"), "type": "end", "outcome": "completed"}),
    ]);
    records
}

/// A finished run.
pub fn done(cols: u16, rows: u16) -> State {
    let mut state = page_of(cols, rows, BOT, "done");
    press(&mut state, Key::Ctrl('t'));
    land_steps(&mut state, done_records());
    land_end(&mut state, FollowEnd::Ended);
    state
}

/// A run that stopped to ask. Its question was closed, so it waits while the view is open.
pub fn asking(cols: u16, rows: u16) -> State {
    let mut state = page_of(cols, rows, BOT, "done");
    state.closed_questions.push(ItemId("q1".to_string()));
    land_question(&mut state, BOT);
    press(&mut state, Key::Ctrl('t'));
    let mut records = vec![run_record("cli-claude-code", "summary", true), task()];
    records.extend(reads(43));
    records.extend([
        lint(),
        json!({"at": at("12:44:00"), "type": "end", "outcome": "awaiting-decision"}),
    ]);
    land_steps(&mut state, records);
    land_end(&mut state, FollowEnd::Ended);
    state
}

/// A finished run of a model that thought and shared none of it.
pub fn unshared(cols: u16, rows: u16) -> State {
    let mut state = page_of(cols, rows, BOT, "done");
    press(&mut state, Key::Ctrl('t'));
    let records = vec![
        run_record("cli-codex", "summary", true),
        tests(),
        json!({"at": at("12:44:00"), "type": "usage", "id": "run", "scope": "run",
            "thinkingTokens": 1_204}),
        json!({"at": at("12:44:00"), "type": "end", "outcome": "completed"}),
    ];
    land_steps(&mut state, records);
    land_end(&mut state, FollowEnd::Ended);
    state
}

/// A runtime that reports a step only at its end, silent for 1m 12s.
pub fn quiet(cols: u16, rows: u16) -> State {
    let mut step = edit();
    step["at"] = at("12:44:29").into();
    let usage = json!({"at": at("12:44:29"), "type": "usage", "id": "u1", "scope": "step",
        "in": 8_000, "out": 1_000});
    let mut records = vec![run_record("cli-opencode", "unknown", false), task()];
    records.extend(reads(10));
    records.extend([step, usage]);
    watching(cols, rows, records)
}

/// A run of which no steps were kept.
pub fn nothing_kept(cols: u16, rows: u16) -> State {
    let mut state = page_of(cols, rows, "archive", "done");
    press(&mut state, Key::Ctrl('t'));
    land_end(&mut state, FollowEnd::NothingKept);
    state
}

/// The find, gone to a match in a run at work.
pub fn finding(cols: u16, rows: u16) -> State {
    let mut state = working(cols, rows);
    press(&mut state, Key::Ctrl('f'));
    for c in "timedOut".chars() {
        press(&mut state, Key::Char(c));
    }
    press(&mut state, Key::Enter);
    state
}

/// One state's name and the function that builds it at a size.
pub type Shot = (&'static str, fn(u16, u16) -> State);

/// Every state above by its name.
pub const SHOTS: &[Shot] = &[
    ("working", working),
    ("between tools", between),
    ("long thought folded", long_thought),
    ("subagent at work", subagent),
    ("failed step opened", failed_open),
    ("edit opened", edit_open),
    ("long output opened", long_open),
    ("held", held),
    ("finished", done),
    ("question waits", asking),
    ("thinking not shared", unshared),
    ("quiet", quiet),
    ("nothing kept", nothing_kept),
    ("steps not read", unread),
];
