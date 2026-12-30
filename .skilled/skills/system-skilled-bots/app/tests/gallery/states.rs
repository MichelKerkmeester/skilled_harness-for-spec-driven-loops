// ───────────────────────────────────────────────────────────────────
// MODULE: State Gallery Entries
// ───────────────────────────────────────────────────────────────────

//! The notes the page draws while it holds nothing to show, `empty_state`, the page a checkout
//! with no bot draws, `first_run`, and one step of a run, `step_row`.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::text::Line;
use ratatui::widgets::Paragraph;

use bots_tui::components::empty_state::{chat_empty_lines, note_line, CHAT_NO_BOT, CHAT_NO_BOTS};
use bots_tui::components::first_run::first_run_body;
use bots_tui::components::pane_frame::{paint, Body};
use bots_tui::components::step_row::{
    call_line, diff_lines, edit_lang, group_line, note_line as run_note_line, step_lines,
};
use bots_tui::layout::live::{fold_of, page_tool_rows, step_rows, step_rows_within};
use bots_tui::model::StatusPayload;
use bots_tui::state::{Payload, RunStep, Size, State, StepLine, StepLineKind, StepRows, StepStore};
use bots_tui::style::look::Look;

use crate::pane_support;
use crate::Entry;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The instant the status index was built at, the same one the status fixture names.
const BUILT_AT: &str = "2026-11-25T21:13:52.000Z";

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// Builds one pane body from the look and the area it draws in, the way a screen builds it.
type Build = Box<dyn Fn(&Look, Rect) -> Body>;

/// Builds the lines an empty pane writes from the look and the width it draws in, the way the
/// screen builds them.
type LinesBuild = Box<dyn Fn(&Look, usize) -> Vec<Line<'static>>>;

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Every state of the bodies this file owns, one entry per state of each component.
pub fn entries() -> Vec<Entry> {
    let mut entries = vec![
        lines_entry(
            "empty_state",
            "no bot",
            80,
            1,
            Box::new(|look, width| vec![note_line(look, CHAT_NO_BOT, width)]),
        ),
        lines_entry(
            "empty_state",
            "no bots",
            80,
            1,
            Box::new(|look, width| vec![note_line(look, CHAT_NO_BOTS, width)]),
        ),
        lines_entry(
            "empty_state",
            "no messages",
            80,
            2,
            Box::new(|look, width| chat_empty_lines(look, "reviewer", width)),
        ),
        body_entry(
            "first_run",
            "index built",
            80,
            9,
            Box::new(|look, area| first_run_body(&first_run_state(Some(BUILT_AT)), look, area)),
        ),
        body_entry(
            "first_run",
            "index missing",
            80,
            9,
            Box::new(|look, area| first_run_body(&first_run_state(None), look, area)),
        ),
        // A tall body adds the preview lines under the setup line.
        body_entry(
            "first_run",
            "tall with preview",
            80,
            20,
            Box::new(|look, area| first_run_body(&first_run_state(None), look, area)),
        ),
        // A narrow body wraps each hung command onto indented rows.
        body_entry(
            "first_run",
            "narrow wrapped commands",
            24,
            19,
            Box::new(|look, area| first_run_body(&first_run_state(None), look, area)),
        ),
    ];
    entries.extend(step_entries());
    entries
}

/// The states of one step, each built by the store from the records the CLI prints.
fn step_entries() -> Vec<Entry> {
    let patch = r"@@ -40,4 +40,6 @@\n   const result = await lookup(postcode);\n \n-  if (!result) return null;\n+  if (result.timedOut) {\n+    return <AddressRetry />;\n+  }\n   return <AddressFields value={result} />;";
    let edit = format!(
        r#"{{"type":"tool","kind":"edit","title":"src/checkout/address-form.tsx","state":"ok","files":[{{"path":"src/checkout/address-form.tsx","change":"update","patch":"{patch}"}}]}}"#
    );
    vec![
        step_entry(
            "running",
            78,
            1,
            false,
            r#"{"type":"tool","kind":"command","title":"npm run build","state":"running"}"#,
        ),
        step_entry(
            "picked",
            38,
            3,
            false,
            r#"{"type":"tool","kind":"command","title":"npm test","state":"ok","exit":0,"ms":8200,"output":"31 tests passed"}"#,
        ),
        step_entry(
            "failed and folded",
            38,
            5,
            false,
            r#"{"type":"tool","kind":"command","title":"npm run lint","state":"failed","exit":1,"ms":4000,"output":"address-form.tsx\n  18:9  error  'retries' is assigned but never used\n  61:3  warn   Unexpected console statement\n\n1 error, 1 warning"}"#,
        ),
        step_entry("edit open", 78, 9, true, &edit),
        boxed_entry(
            "box running",
            78,
            3,
            r#"{"type":"tool","kind":"command","title":"npm run build","state":"running"}"#,
        ),
        boxed_entry(
            "box done",
            78,
            10,
            r#"{"type":"tool","kind":"command","title":"npm test","state":"ok","exit":0,"ms":8200,"output":"one\ntwo\nthree\nfour\nfive\nsix\n31 tests passed"}"#,
        ),
        boxed_entry(
            "box failed",
            38,
            6,
            r#"{"type":"tool","kind":"command","title":"npm run lint","state":"failed","exit":1,"ms":4000,"output":"address-form.tsx\n1 error, 1 warning"}"#,
        ),
        boxed_entry(
            "box changed word",
            78,
            5,
            r#"{"type":"tool","kind":"edit","title":"src/lookup/client.ts","state":"ok","files":[{"path":"src/lookup/client.ts","change":"update","patch":"@@ -7 +7 @@\n-const wait = 5000;\n+const wait = 8000;"}]}"#,
        ),
        step_entry(
            "thinking",
            78,
            3,
            false,
            r#"{"type":"thinking","form":"summary","text":"The address form has no error state yet. I will check how the lookup client reports a timeout before I change the form."}"#,
        ),
        step_entry(
            "says",
            38,
            3,
            false,
            r#"{"type":"say","text":"I found the cause. I will add a retry state."}"#,
        ),
        step_entry(
            "plan",
            78,
            5,
            false,
            r#"{"type":"plan","items":[{"text":"Read the lookup client","state":"done"},{"text":"Reproduce the empty form","state":"done"},{"text":"Add a retry state","state":"now"},{"text":"Cover it with a test","state":"open"}]}"#,
        ),
        step_entry(
            "denied",
            38,
            3,
            false,
            r#"{"type":"tool","kind":"command","title":"git push origin main","state":"denied","why":"A push needs the approval of the operator"}"#,
        ),
        step_entry(
            "hostile text",
            38,
            4,
            false,
            r#"{"type":"tool","kind":"read","title":"src/\u001b[31m\u202e\u5bbd\u5b57e\u0301.rs","state":"failed","output":"\u001b]0;title\u0007\u0007one\n\u202etwo\u5bbd\u5b57\u5bbd\u5b57\u5bbd\u5b57\u5bbd\u5b57\u5bbd\u5b57\u5bbd\u5b57\u5bbd\u5b57\u5bbd\u5b57\u5bbd\u5b57\u5bbd\u5b57"}"#,
        ),
        group_entry(),
        call_entry(),
        diff_entry(&edit),
        step_entry(
            "plan all done",
            78,
            5,
            false,
            r#"{"type":"plan","items":[{"text":"Read the lookup client","state":"done"},{"text":"Reproduce the empty form","state":"done"},{"text":"Add a retry state","state":"done"}]}"#,
        ),
        boxed_picked_entry(
            "box picked",
            78,
            10,
            r#"{"type":"tool","kind":"command","title":"npm test","state":"ok","exit":0,"ms":8200,"output":"one\ntwo\nthree\nfour\nfive\nsix\n31 tests passed"}"#,
        ),
        asks_entry(),
        step_entry(
            "note",
            78,
            1,
            false,
            r#"{"type":"note","level":"info","text":"The provider answered on the second try"}"#,
        ),
    ]
}

/// One step built by the store from the record the CLI printed.
fn stored_step(record: &str) -> RunStep {
    let mut store = StepStore::default();
    store.add(serde_json::from_str(record).expect("a step record"));
    let mut step = store.steps.pop_front().expect("a step");
    step.since = Some(pane_support::now() - 41_000);
    step
}

/// A folded group of calls as one sentence, with one failure among them.
fn group_entry() -> Entry {
    let steps: Vec<RunStep> = [
        r#"{"type":"tool","kind":"read","title":"src/a.rs","state":"ok"}"#,
        r#"{"type":"tool","kind":"read","title":"src/b.rs","state":"ok"}"#,
        r#"{"type":"tool","kind":"command","title":"make","state":"ok"}"#,
        r#"{"type":"tool","kind":"command","title":"make test","state":"failed"}"#,
    ]
    .into_iter()
    .map(stored_step)
    .collect();
    Entry {
        component: "step_row",
        state: "quiet group",
        cols: 78,
        rows: 1,
        draw: Box::new(move |frame, area, look| {
            let group: Vec<&RunStep> = steps.iter().collect();
            let line = group_line(&group, area.width, look);
            frame.render_widget(Paragraph::new(vec![line]), area);
        }),
    }
}

/// One call on the quiet page, with its output counted at the right edge.
fn call_entry() -> Entry {
    let output = (1..=14)
        .map(|line| format!("line {line}"))
        .collect::<Vec<_>>()
        .join("\n");
    let record = format!(
        r#"{{"type":"tool","kind":"command","title":"npm test","state":"ok","exit":0,"ms":4000,"output":{output:?}}}"#
    );
    let step = stored_step(&record);
    Entry {
        component: "step_row",
        state: "quiet call",
        cols: 78,
        rows: 1,
        draw: Box::new(move |frame, area, look| {
            let line = call_line(&step, pane_support::now(), area.width, look);
            frame.render_widget(Paragraph::new(vec![line]), area);
        }),
    }
}

/// The changed rows of an edit on the quiet page, on their grounds.
fn diff_entry(record: &str) -> Entry {
    let step = stored_step(record);
    let rows = page_tool_rows(&step, true, 78, 40).len();
    Entry {
        component: "step_row",
        state: "quiet diff",
        cols: 78,
        rows: rows as u16,
        draw: Box::new(move |frame, area, look| {
            let laid = page_tool_rows(&step, true, usize::from(area.width), 40);
            let lines: Vec<Line<'static>> = laid
                .iter()
                .flat_map(|row| {
                    diff_lines(
                        std::slice::from_ref(row),
                        area.width,
                        look,
                        edit_lang(&step, row),
                    )
                })
                .collect();
            frame.render_widget(Paragraph::new(lines), area);
        }),
    }
}

/// The row a run ends on where its last step asked a question.
fn asks_entry() -> Entry {
    let row = StepLine {
        kind: StepLineKind::Asks,
        text: "Ship the release?".to_string(),
        at: Some(pane_support::now()),
        verb: "Asks",
        ..StepLine::default()
    };
    Entry {
        component: "step_row",
        state: "asks",
        cols: 78,
        rows: 1,
        draw: Box::new(move |frame, area, look| {
            let line = run_note_line(&row, |_| 0, area.width, look);
            frame.render_widget(Paragraph::new(vec![line]), area);
        }),
    }
}

/// One step 41 seconds after it began, drawn from the record it opened with.
fn step_entry(state: &'static str, cols: u16, rows: u16, open: bool, record: &str) -> Entry {
    entry_in(None, state, cols, rows, open, state == "picked", record)
}

/// The same step in the box a window of 40 rows gives a tool.
fn boxed_entry(state: &'static str, cols: u16, rows: u16, record: &str) -> Entry {
    entry_in(
        Some(Size { cols: 80, rows: 40 }),
        state,
        cols,
        rows,
        false,
        false,
        record,
    )
}

/// The picked step in its box, where the ground stays and the head says it is picked.
fn boxed_picked_entry(state: &'static str, cols: u16, rows: u16, record: &str) -> Entry {
    entry_in(
        Some(Size { cols: 80, rows: 40 }),
        state,
        cols,
        rows,
        false,
        true,
        record,
    )
}

/// One step laid out for a window of this size, or for one of a common height.
fn entry_in(
    window: Option<Size>,
    state: &'static str,
    cols: u16,
    rows: u16,
    open: bool,
    picked: bool,
    record: &str,
) -> Entry {
    let mut store = StepStore::default();
    store.add(serde_json::from_str(record).expect("a step record"));
    let mut step = store.steps.pop_front().expect("a step");
    step.since = Some(pane_support::now() - 41_000);
    Entry {
        component: "step_row",
        state,
        cols,
        rows,
        draw: Box::new(move |frame, area, look| {
            let fold = window.map(fold_of);
            let rows = StepRows {
                open,
                fold: fold.unwrap_or_default(),
                lines: match fold {
                    Some(fold) => step_rows_within(&step, open, area.width, fold, false),
                    None => step_rows(&step, open, area.width),
                },
                ..StepRows::default()
            };
            let now = pane_support::now();
            let lines = step_lines(&step, &rows, picked, now, |_| 0, area.width, look);
            frame.render_widget(Paragraph::new(lines), area);
        }),
    }
}

/// One entry whose state is a pane body, painted the way a screen paints it, with no composer and
/// no caret over it.
fn body_entry(
    component: &'static str,
    state: &'static str,
    cols: u16,
    rows: u16,
    build: Build,
) -> Entry {
    Entry {
        component,
        state,
        cols,
        rows,
        draw: Box::new(move |frame, area, look| {
            paint(frame, area, look, build(look, area), None, false, true);
        }),
    }
}

/// One entry whose state is a run of lines a pane writes in place of a row, built from the look
/// and the width it draws in.
fn lines_entry(
    component: &'static str,
    state: &'static str,
    cols: u16,
    rows: u16,
    build: LinesBuild,
) -> Entry {
    Entry {
        component,
        state,
        cols,
        rows,
        draw: Box::new(move |frame, area, look| {
            frame.render_widget(Paragraph::new(build(look, usize::from(area.width))), area);
        }),
    }
}

/// A state whose status read landed and names no bot, the one case the first-run page draws, with
/// or without the instant its index was built.
fn first_run_state(built_at: Option<&str>) -> State {
    let mut state = State {
        size: Size { cols: 80, rows: 9 },
        now: pane_support::now(),
        ..State::default()
    };
    pane_support::land(
        &mut state,
        Payload::Status(StatusPayload {
            built_at: built_at.map(str::to_string),
            ..StatusPayload::default()
        }),
    );
    state
}
