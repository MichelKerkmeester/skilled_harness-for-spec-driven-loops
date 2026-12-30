mod common;

use common::live::{
    at, build, edit, land_chat, land_steps, page, rows_of, run_record, search, task, thought,
    watching, working_records,
};
use ratatui::backend::TestBackend;
use ratatui::style::Color;
use ratatui::Terminal;
use serde_json::json;

/// A chat page of this size with the run's records landed.
fn chat(cols: u16, rows: u16, records: Vec<serde_json::Value>) -> bots_tui::state::State {
    let mut state = page(cols, rows);
    land_chat(&mut state);
    land_steps(&mut state, records);
    state
}

/// A thought long enough to keep its rows in a small window.
fn long_thought() -> serde_json::Value {
    let mut record = thought();
    record["text"] = concat!(
        "**Looking at the address form**\n\n",
        "The address form has no error state yet. I will check how the lookup client ",
        "reports a timeout before I change the form. The lookup can fail in three ways:\n\n",
        "- the server answers with an error\n- the answer takes longer than 5 seconds\n",
        "- the guest is offline\n\n",
        "Only the second one is silent today, so timedOut is the field to look for."
    )
    .into();
    record
}

/// An edit whose six changed groups reach past the head of its box.
fn big_edit() -> serde_json::Value {
    let mut patch =
        String::from("@@ -40,20 +40,26 @@\n   const result = await lookup(postcode);\n\n");
    for n in 0..6 {
        patch.push_str(&format!("-  if (!result) return null; // old {n}\n"));
        patch.push_str(&format!("+  if (result.timedOut) {{ // new {n}\n"));
        patch.push_str(&format!("+    return <AddressRetry />; // {n}\n"));
        patch.push_str("+  }\n");
    }
    patch.push_str("   return <AddressFields value={result} />;\n }");
    json!({"at": at("12:43:00"), "type": "tool", "id": "edit", "kind": "edit", "state": "ok",
        "title": "src/checkout/address-form.tsx",
        "files": [{"path": "src/checkout/address-form.tsx", "change": "update", "patch": patch}]})
}

/// At 80 by 24 an edit that a running step follows keeps its changed lines, not only its head.
#[test]
fn edit_keeps_its_lines_at_80_by_24() {
    let state = chat(
        80,
        24,
        vec![
            run_record("cli-claude-code", "summary", true),
            task(),
            long_thought(),
            big_edit(),
            build(),
        ],
    );
    let rows = rows_of(&state);
    let text = rows.join("\n");
    let shown: Vec<String> = (0..6)
        .filter_map(|n| {
            let marker = format!("new {n}");
            text.contains(&marker).then_some(marker)
        })
        .collect();
    // One changed group takes four rows, so the window holds the last two groups whole and the
    // two rows that end the edit.
    assert_eq!(
        shown,
        ["new 4", "new 5"],
        "the newest groups stand whole: {rows:#?}"
    );
    let edit_rows: Vec<&str> = rows
        .iter()
        .map(|row| row.trim())
        .filter(|row| row.starts_with("│ ▌") || row.starts_with("│  "))
        .collect();
    assert_eq!(
        edit_rows,
        [
            "│ ▌53+ │    }",
            "│ ▌46- │    if (!result) return null; // old 4",
            "│ ▌54+ │    if (result.timedOut) { // new 4",
            "│ ▌55+ │      return <AddressRetry />; // 4",
            "│ ▌56+ │    }",
            "│ ▌47- │    if (!result) return null; // old 5",
            "│ ▌57+ │    if (result.timedOut) { // new 5",
            "│ ▌58+ │      return <AddressRetry />; // 5",
            "│ ▌59+ │    }",
            "│  60  │    return <AddressFields value={result} />;",
            "│  61  │  }",
        ],
        "the edit fills the window past its head: {rows:#?}"
    );
    assert!(
        text.contains("old 0") || text.contains("old 5"),
        "a removed line stands: {rows:#?}"
    );
    assert!(
        text.contains("return <AddressFields"),
        "the end of the edit stands: {rows:#?}"
    );
}

/// A reply between a thought and the boxes is not cut to one line while the boxes keep their
/// blank rows.
#[test]
fn reply_uses_blank_rows_inside_boxes() {
    let say = json!({"at": at("12:44:30"), "type": "say", "id": "answer",
        "text": concat!(
            "I found the cause. The form drops a timed out lookup without telling the guest at all.\n\n",
            "The retry state now shows when the wait runs past five seconds for a guest.\n\n",
            "A test covers the timeout and the known postcode path as well.")});
    let state = chat(
        160,
        40,
        vec![
            run_record("cli-claude-code", "summary", true),
            task(),
            long_thought(),
            say,
            edit(),
            common::live::tests(),
        ],
    );
    let rows = rows_of(&state);
    let fragments = [
        "I found the cause",
        "retry state now shows",
        "A test covers the timeout",
    ];
    let shown: Vec<&str> = fragments
        .iter()
        .filter(|fragment| rows.iter().any(|row| row.contains(**fragment)))
        .copied()
        .collect();
    assert!(
        shown.len() >= 2,
        "the reply stands in more than one line, shown {shown:?}: {rows:#?}"
    );
}

/// No row at the top of the steps view is coloured without words in it.
#[test]
fn no_coloured_row_without_words_on_top() {
    let mut failures = Vec::new();
    for height in 30u16..=52 {
        let state = watching(160, height, working_records());
        let area = bots_tui::layout::live::areas(&state).steps;
        let mut terminal =
            Terminal::new(TestBackend::new(160, height)).expect("the test terminal opens");
        terminal
            .draw(|frame| bots_tui::screens::draw(frame, &state, &bots_tui::Options::default()))
            .expect("the frame draws");
        let buffer = terminal.backend().buffer();
        let y = area.y;
        let text: String = (0..area.width).map(|x| buffer[(x, y)].symbol()).collect();
        let bg = buffer[(area.x + 20, y)].bg;
        if text.trim().is_empty() && bg != Color::Reset {
            let first = state
                .live
                .as_ref()
                .and_then(|live| live.window(usize::from(area.height)).first().copied());
            let line = first.and_then(|(number, row)| {
                state
                    .live
                    .as_ref()
                    .and_then(|live| live.rows.get(&number))
                    .and_then(|rows| rows.lines.get(row))
                    .map(|line| format!("{:?} {:?}", line.kind, line.text))
            });
            failures.push(format!(
                "{height} rows: top row is blank under {bg:?}, first row {first:?} {line:?}"
            ));
        }
    }
    assert!(failures.is_empty(), "{}", failures.join("\n"));
}

/// The kept end of a long thought starts at the start of a sentence of its text.
#[test]
fn kept_thought_starts_at_a_sentence() {
    for count in [12usize, 14, 16, 20] {
        let words: Vec<String> = (1..=count)
            .map(|n| {
                format!("Sentence number {n} explains one part of the lookup failure in some detail here today")
            })
            .collect();
        let mut record = thought();
        record["text"] = words.join("\n").into();
        let state = chat(
            46,
            24,
            vec![
                run_record("cli-claude-code", "summary", true),
                task(),
                record,
                build(),
            ],
        );
        let rows = rows_of(&state);
        let first = rows
            .iter()
            .find(|row| row.contains("Sentence number"))
            .unwrap_or_else(|| panic!("count {count}: a sentence stands: {rows:#?}"));
        assert!(
            first.trim_start().starts_with("Sentence number"),
            "count {count}: the kept thought starts at a sentence, first row {first:?}: {rows:#?}"
        );
    }
    // One long paragraph whose sentences are joined by spaces, so no sentence stands on a line of
    // its own. Each full sentence wraps over two rows and the second row ends at its stop mark, so
    // the next row opens a sentence. The last sentence of the second form is short and stands on
    // one row, which shifts where the kept rows begin.
    for count in [12usize, 14, 16, 20] {
        for short_last in [false, true] {
            let words: Vec<String> = (1..=count)
                .map(|n| {
                    if short_last && n == count {
                        format!("Sentence number {n} ends.")
                    } else {
                        format!(
                            "Sentence number {n} explains one part of the lookup failure in some detail here today."
                        )
                    }
                })
                .collect();
            let mut record = thought();
            // A short first sentence, so the kept rows can never open on the thought's own start.
            record["text"] = format!("Note.\n{}", words.join(" ")).into();
            let state = chat(
                46,
                24,
                vec![
                    run_record("cli-claude-code", "summary", true),
                    task(),
                    record,
                    build(),
                ],
            );
            let rows = rows_of(&state);
            let first = rows
                .iter()
                .find(|row| row.contains("Sentence number") || row.contains("lookup failure"))
                .unwrap_or_else(|| panic!("count {count}: a sentence stands: {rows:#?}"));
            assert!(
                first.trim_start().starts_with("Sentence number"),
                "count {count} short last {short_last}: the kept paragraph starts at a sentence, first row {first:?}: {rows:#?}"
            );
        }
    }
}

/// A sentence that opens late in the kept rows is no reason to drop most of them.
#[test]
fn kept_thought_does_not_shrink_to_its_last_sentence() {
    for count in 60..100 {
        let long: Vec<String> = (1..=count).map(|n| format!("word{n}")).collect();
        let mut record = thought();
        record["text"] = format!("{}. The close.", long.join(" ")).into();
        let state = chat(
            46,
            24,
            vec![
                run_record("cli-claude-code", "summary", true),
                task(),
                record,
                build(),
            ],
        );
        let rows = rows_of(&state);
        let kept = rows.iter().filter(|row| row.contains("word")).count();
        assert!(
            kept >= 3,
            "count {count}: {kept} rows of the long sentence stand: {rows:#?}"
        );
    }
}

/// The bots list names the step the run is on now, from the steps the chat already shows.
#[test]
fn list_names_the_step_of_now() {
    use bots_tui::model::RunStep as ProgressStep;

    // The activity read still names the build that ended, while a thought has begun.
    let mut thought_record = thought();
    thought_record["at"] = at("12:45:10").into();
    let mut state = page(120, 40);
    state.activity.rows[0].rows[0]
        .progress
        .as_mut()
        .expect("a progress")
        .step = Some(ProgressStep {
        kind: "command".to_string(),
        title: "npm run build".to_string(),
        since: at("12:44:00"),
        running: Some(false),
    });
    land_chat(&mut state);
    land_steps(
        &mut state,
        vec![
            run_record("cli-claude-code", "summary", true),
            task(),
            thought_record,
        ],
    );
    bots_tui::state::open_list(&mut state);
    let rows = rows_of(&state);
    let text = rows.join("\n");
    assert!(
        text.contains("Think Looking"),
        "the list names the thought that began: {rows:#?}"
    );

    // The activity read still names that build, while the answer grows.
    let mut state = page(120, 40);
    state.activity.rows[0].rows[0]
        .progress
        .as_mut()
        .expect("a progress")
        .step = Some(ProgressStep {
        kind: "command".to_string(),
        title: "npm run build".to_string(),
        since: at("12:44:00"),
        running: Some(false),
    });
    land_chat(&mut state);
    land_steps(
        &mut state,
        vec![
            run_record("cli-claude-code", "summary", true),
            task(),
            search(),
            json!({"at": at("12:45:20"), "type": "say", "id": "answer",
                "text": "I found the cause and the retry state is ready"}),
        ],
    );
    bots_tui::state::open_list(&mut state);
    let rows = rows_of(&state);
    let text = rows.join("\n");
    assert!(
        text.contains("Says I found"),
        "the list names the answer that grows: {rows:#?}"
    );

    // A tool step held as a call record and a result record is the step the activity read names.
    // The step began at the call, so the equal start leaves the quiet rule and then the words of
    // the activity read to decide what the list says.
    for (wrote, quiet) in [(at("12:40:00"), true), (at("12:45:30"), false)] {
        let mut state = page(120, 40);
        {
            let progress = state.activity.rows[0].rows[0]
                .progress
                .as_mut()
                .expect("a progress");
            progress.step = Some(ProgressStep {
                kind: "command".to_string(),
                title: "npm run build --slow".to_string(),
                since: at("12:44:00"),
                running: Some(true),
            });
            progress.last_output_at = Some(wrote);
        }
        land_chat(&mut state);
        land_steps(
            &mut state,
            vec![
                run_record("cli-claude-code", "summary", true),
                task(),
                json!({"at": at("12:44:00"), "type": "tool", "id": "build", "kind": "command",
                    "state": "running", "title": "npm run build"}),
                json!({"at": at("12:45:30"), "type": "tool", "id": "build", "state": "ok",
                    "output": "done"}),
            ],
        );
        bots_tui::state::open_list(&mut state);
        let rows = rows_of(&state);
        let text = rows.join("\n");
        if quiet {
            assert!(
                text.contains("No new step for"),
                "the list says no new step while the run is quiet: {rows:#?}"
            );
        } else {
            assert!(
                text.contains("Run npm run build --slow"),
                "the list uses the words of the activity read: {rows:#?}"
            );
        }
    }
}

/// The hint that counts the rows above a window is worded in one form everywhere it stands.
#[test]
fn one_form_for_the_hint_about_rows() {
    use bots_tui::style::look::{Look, Tier};
    use bots_tui::style::sheet::SHEET;

    let look = Look::new(&SHEET, Tier::C256, false, false);
    let words = |line: &ratatui::text::Line<'static>| -> String {
        line.spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect()
    };
    let chip = words(&bots_tui::components::scroll_marker::earlier_line(
        3, 80, &look,
    ));
    let day_state = bots_tui::state::State {
        now: common::live::now(),
        ..Default::default()
    };
    let today = bots_tui::state::local_day(&day_state, day_state.now);
    let day = words(&bots_tui::components::timeline_event::day_line_marked(
        &day_state, &look, today, 43, 80,
    ));
    for (hint, count) in [(&chip, 3usize), (&day, 43)] {
        let counted = format!("{count} lines above");
        assert!(
            hint.contains(&counted),
            "the count stands in one form: {hint:?}"
        );
        assert!(
            hint.contains(&format!("{counted} · PgUp")),
            "the count comes before the key in one form: {hint:?}"
        );
        assert!(
            !hint.contains(" earlier"),
            "no second wording for the rows above: {hint:?}"
        );
    }
}
