// ───────────────────────────────────────────────────────────────────
// MODULE: Chat Groups
// ───────────────────────────────────────────────────────────────────

//! Which tool calls fold into one quiet line on the chat page, and the sentence that line reads.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::EpochMs;
use crate::model::{RunState, StepRecord};
use crate::state::{RunStep, StepLine, StepLineKind};
use crate::text::age::elapsed_label;
use crate::text::count;

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// The kinds of call that fold, with the words each reads in.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Kind {
    Read,
    Search,
    Command,
}

/// One kind of call in a row: how many calls of it stand there and whether one still runs.
struct Part {
    kind: Kind,
    count: usize,
    running: bool,
}

/// One unit of a run's rows on the page: a row of calls that fold into one line, or one step
/// that keeps its own rows.
#[derive(Clone, Debug, PartialEq)]
pub enum PageRow<'a> {
    /// Reads, searches and commands in a row, oldest first. One line names them all.
    Calls(Vec<&'a RunStep>),
    /// A step that keeps its own rows: a thought, a word said, an edit, any other record.
    Step(&'a RunStep),
}

impl<'a> PageRow<'a> {
    /// The numbers of the steps this unit stands for, oldest first.
    pub fn numbers(&self) -> Vec<u64> {
        match self {
            PageRow::Calls(calls) => calls.iter().map(|call| call.number).collect(),
            PageRow::Step(step) => vec![step.number],
        }
    }
}

/// One row a row of calls takes on the page.
#[derive(Clone, Debug, PartialEq)]
pub enum CallRow<'a> {
    /// The one line that names the calls: their sentence where there are two or more, the own
    /// line of the one call where there is one. Also the own line of an open call under the
    /// sentence, and of the newest call that still runs.
    Line(Vec<&'a RunStep>),
    /// A laid-out row of one call's opened output, built the way the live view builds it.
    Output(&'a RunStep, StepLine),
    /// The blank row above the own line of a call in an opened row of calls.
    Gap,
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// A tool call that never folds into a group sentence: an edit, a new file, a patch, or any
/// call whose kind is not a read, a search or a command. These keep their own rows at every
/// window size, so a change can never hide inside a fold.
///
/// The recorder files every tool that writes files — write, edit, patch, apply_patch and the
/// rest — under the one kind `edit`, so that kind alone covers an edit, a new file and a
/// patch. A command that edits files is recorded as an ordinary command and cannot be told
/// from its record; only the kind decides here.
pub fn never_folds(record: &StepRecord) -> bool {
    record.record == "tool" && !folds_into_group(record)
}

/// A tool call that folds into a group sentence with the calls around it: a read, a search or
/// a command. Anything else — a thought, a say, a call that never folds — ends the row, so a
/// row is a run of these calls and nothing else.
pub fn folds_into_group(record: &StepRecord) -> bool {
    record.record == "tool" && matches!(record.kind.as_deref(), Some("read" | "search" | "command"))
}

/// Whether a call still runs. A tool record without a state is read as still running, the way
/// the live view's facts read it.
pub fn runs(record: &StepRecord) -> bool {
    matches!(record.state.as_deref(), Some("running") | None)
}

/// The steps of a run as the page draws them, oldest first: consecutive calls that fold stand
/// as one row, and everything else stands as its own step. A wordless thought between two calls
/// is left out of the page, so the calls it parted read as one row, as the reader sees them.
pub fn page_rows<'a>(steps: impl IntoIterator<Item = &'a RunStep>) -> Vec<PageRow<'a>> {
    let mut rows: Vec<PageRow<'a>> = Vec::new();
    for step in steps {
        let folds = folds_into_group(&step.record);
        let mut joined = false;
        if folds {
            if let Some(PageRow::Calls(calls)) = rows.last_mut() {
                calls.push(step);
                joined = true;
            }
        }
        if !joined {
            rows.push(if folds {
                PageRow::Calls(vec![step])
            } else {
                PageRow::Step(step)
            });
        }
    }
    rows
}

impl Kind {
    /// The kind of a call, absent when the call does not fold.
    fn of(record: &StepRecord) -> Option<Kind> {
        match record.kind.as_deref() {
            Some("read") => Some(Kind::Read),
            Some("search") => Some(Kind::Search),
            Some("command") => Some(Kind::Command),
            _ => None,
        }
    }

    /// The verb of a part, capitalized and lowercase, by whether its calls still run.
    fn verb(self, running: bool) -> (&'static str, &'static str) {
        match (self, running) {
            (Kind::Read, false) => ("Read", "read"),
            (Kind::Read, true) => ("Reading", "reading"),
            (Kind::Search, false) => ("Searched for", "searched for"),
            (Kind::Search, true) => ("Searching for", "searching for"),
            (Kind::Command, false) => ("Ran", "ran"),
            (Kind::Command, true) => ("Running", "running"),
        }
    }

    /// The noun a part counts its calls in, singular and plural.
    fn noun(self) -> (&'static str, &'static str) {
        match self {
            Kind::Read => ("file", "files"),
            Kind::Search => ("pattern", "patterns"),
            Kind::Command => ("shell command", "shell commands"),
        }
    }
}

/// The state a group's mark shows. A failed call wins even while another call runs, and a call
/// that was denied or never ended wins over the ones that worked, so a fold hides neither.
pub fn group_state(steps: &[&RunStep]) -> RunState {
    let has = |state: &str| {
        steps
            .iter()
            .any(|step| step.record.state.as_deref() == Some(state))
    };
    if has("failed") {
        RunState::Failed
    } else if steps.iter().any(|step| runs(&step.record)) {
        RunState::Working
    } else if has("denied") || has("ended") {
        RunState::Stopped
    } else {
        RunState::Done
    }
}

/// One sentence for a row of calls, in the three parts a narrow line gives way over: the words
/// that count the calls, joined as they always were, the count of the calls that failed, and the
/// counts of the calls that were denied or stopped, each behind its separator — " · 1 failed",
/// " · 1 denied" or " · 1 stopped", or none. The failed count stands apart so a caller draws it
/// in the error ink.
///
/// The calls are counted by their kind, each kind in the order it first appears in the row,
/// and a kind whose calls still run takes its running words, with an ellipsis closing the
/// words. No word comes from a record's text: the sentence counts calls by the kind and state
/// the store hands over cleaned, so nothing a record carried can reach the line raw.
///
/// A row of one call draws as that call's own line, not as a sentence, so callers ask for the
/// sentence only of a row of two or more calls.
pub fn group_sentence_parts(steps: &[&RunStep]) -> (String, String, String) {
    let mut parts: Vec<Part> = Vec::new();
    for step in steps {
        let record = &step.record;
        // A row is built from folds_into_group, so every call in it is counted here.
        debug_assert!(folds_into_group(record), "a row holds only calls that fold");
        let Some(kind) = Kind::of(record) else {
            continue;
        };
        let at = match parts.iter().position(|part| part.kind == kind) {
            Some(at) => at,
            None => {
                parts.push(Part {
                    kind,
                    count: 0,
                    running: false,
                });
                parts.len() - 1
            }
        };
        parts[at].count += 1;
        parts[at].running |= runs(record);
    }
    let mut words = parts
        .iter()
        .enumerate()
        .map(|(at, part)| {
            let (capitalized, lowercase) = part.kind.verb(part.running);
            let verb = if at == 0 { capitalized } else { lowercase };
            let (one, many) = part.kind.noun();
            format!("{verb} {}", count(part.count, one, many))
        })
        .collect::<Vec<_>>()
        .join(", ");
    if parts.iter().any(|part| part.running) {
        words.push('…');
    }
    let mut failed = String::new();
    let mut rest = String::new();
    for (state, word) in [
        ("failed", "failed"),
        ("denied", "denied"),
        ("ended", "stopped"),
    ] {
        let calls = steps
            .iter()
            .filter(|step| step.record.state.as_deref() == Some(state))
            .count();
        if calls > 0 {
            let part = format!(" · {calls} {word}");
            match state {
                "failed" => failed.push_str(&part),
                _ => rest.push_str(&part),
            }
        }
    }
    (words, failed, rest)
}

/// One sentence for a row of calls: "Read 2 files, ran 1 shell command", or "Read 2 files,
/// running 1 shell command…" while a call runs, with the calls that did not work counted at its
/// end. The three parts `group_sentence_parts` gives, joined as one string.
pub fn group_sentence(steps: &[&RunStep]) -> String {
    let (words, failed, rest) = group_sentence_parts(steps);
    let mut sentence = words;
    sentence.push_str(&failed);
    sentence.push_str(&rest);
    sentence
}

/// The facts a command line carries: its exit code when it failed and the record holds one, its
/// line count and its clock while it runs, its line count when it ended, and the words for a
/// command that printed nothing.
///
/// The clock counts from the step's first record, which is the start every running clock in
/// the app reads; the record alone cannot give it, because a record merged from later updates
/// carries the newest one's time. No line count is given when the recorder says more was
/// printed or cut than the record shows, since a count would claim too much. The exit code is
/// read from the record alone: where it holds none, no code is invented.
pub fn command_facts(step: &RunStep, now: EpochMs) -> Vec<String> {
    let record = &step.record;
    if record.kind.as_deref() != Some("command") {
        return Vec::new();
    }
    let lines = printed_lines(record);
    if runs(record) {
        let mut facts = Vec::new();
        if let Some(lines) = lines {
            facts.push(count(lines, "line", "lines"));
        }
        let clock = step.since.map_or_else(
            || "running".to_string(),
            |since| elapsed_label(now.saturating_sub(since)),
        );
        facts.push(clock);
        return facts;
    }
    let mut facts = Vec::new();
    if record.state.as_deref() == Some("failed") {
        if let Some(exit) = record.exit {
            facts.push(format!("exit {exit}"));
        }
    }
    match lines {
        Some(0) => facts.push("no output".to_string()),
        Some(lines) => facts.push(count(lines, "line", "lines")),
        None => {}
    }
    facts
}

/// Whether opening the call shows more than its own line does: it printed a line that is not blank.
pub fn has_output(record: &StepRecord) -> bool {
    shown_lines(record.output.as_deref()) > 0
}

/// How many lines a command printed, absent when the recorder says the whole count is not
/// known.
fn printed_lines(record: &StepRecord) -> Option<usize> {
    let cut = record.cut.as_ref();
    if cut.is_some_and(|cut| cut.by_cli || cut.more) {
        return None;
    }
    let gone = cut.map_or(0, |cut| cut.lines);
    Some(shown_lines(record.output.as_deref()) + gone)
}

/// The lines a text holds, counted the way the live view counts them: the end trimmed and the
/// blank lines in front left out.
fn shown_lines(text: Option<&str>) -> usize {
    let text = text.unwrap_or_default().trim_end();
    let lines: Vec<&str> = text.split('\n').collect();
    let skipped = lines
        .iter()
        .take_while(|line| line.trim().is_empty())
        .count();
    lines.len() - skipped
}

/// The rows a row of calls takes on the page: the one line that names them all, then under it
/// the own line and the opened output of each call that stands open, and last the own line of
/// the newest call that still runs, so a running call never hides inside its sentence. A row of
/// one call draws its own line as that first row, so opening it adds only its output under the
/// line, and no second own line repeats it. A blank row stands above each own line once a call of
/// the row stands open, so the output of one call never runs into the next.
///
/// `is_open` says which calls stand open, and `rows_of` builds a call's opened rows the way the
/// live view builds them, so a mark of a hidden secret stays hidden the same way here. The head
/// row of an opened call is left out, since its own line names it, and so are the air rows of a
/// box, since no box stands on this page.
pub fn call_rows<'a>(
    calls: &[&'a RunStep],
    is_open: impl Fn(&RunStep) -> bool,
    rows_of: impl Fn(&RunStep) -> Vec<StepLine>,
) -> Vec<CallRow<'a>> {
    let mut rows = vec![CallRow::Line(calls.to_vec())];
    let any_open = calls.iter().any(|call| is_open(call));
    for call in calls {
        if !is_open(call) {
            continue;
        }
        // Only a sentence stays above the own line of an open call; a row of one call already
        // draws that line as its first row.
        if calls.len() > 1 {
            rows.push(CallRow::Gap);
            rows.push(CallRow::Line(vec![*call]));
        }
        for line in rows_of(call) {
            if matches!(line.kind, StepLineKind::Head | StepLineKind::Air) {
                continue;
            }
            rows.push(CallRow::Output(call, line));
        }
    }
    if calls.len() > 1 {
        if let Some(running) = calls.iter().rev().find(|call| runs(&call.record)) {
            if !is_open(running) {
                if any_open {
                    rows.push(CallRow::Gap);
                }
                rows.push(CallRow::Line(vec![*running]));
            }
        }
    }
    rows
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::model::parse_utc;
    use crate::state::StepStore;
    use crate::text::printable;
    use crate::text::shown::{self, Role};

    const AT: &str = "2026-11-25T12:44:00.000Z";

    /// The step one JSON record gives once the store has cleaned it.
    fn step(record: serde_json::Value) -> RunStep {
        let mut store = StepStore::default();
        store.add(serde_json::from_value(record).expect("a record"));
        store.steps.pop_front().expect("a step")
    }

    /// A tool call of one kind, ended as `state` says.
    fn call(kind: &str, state: &str) -> RunStep {
        step(serde_json::json!({
            "type": "tool", "kind": kind, "title": "invented title", "state": state, "at": AT,
        }))
    }

    /// The steps of one row, as the references the group functions read.
    fn row(steps: &[RunStep]) -> Vec<&RunStep> {
        steps.iter().collect()
    }

    /// Reads, searches and commands in a row fold into one sentence that counts each kind.
    #[test]
    fn folds_reads_searches_and_commands_into_one_sentence() {
        let steps = vec![
            call("read", "ok"),
            call("read", "ok"),
            call("search", "ok"),
            call("command", "ok"),
        ];
        let row = row(&steps);
        assert!(row.iter().all(|step| folds_into_group(&step.record)));
        assert_eq!(
            group_sentence(&row),
            "Read 2 files, searched for 1 pattern, ran 1 shell command"
        );
        // A call still running takes its running words, and the sentence ends with an ellipsis.
        let steps = vec![
            call("read", "ok"),
            call("read", "ok"),
            call("command", "running"),
        ];
        assert_eq!(
            group_sentence(&self::row(&steps)),
            "Read 2 files, running 1 shell command…"
        );
        // A thought or a say is no call: it ends the row instead of folding into it.
        for type_word in ["thinking", "say"] {
            let step = step(serde_json::json!({
                "type": type_word, "text": "invented words", "at": AT,
            }));
            assert!(!folds_into_group(&step.record), "{type_word}");
        }
    }

    /// An edit, a new file and a patch never fold, and neither does a call of any other kind.
    /// The rule reads no window size, so one check covers 120 by 40 and 80 by 24 alike.
    #[test]
    fn never_folds_an_edit_at_both_sizes() {
        // A record of kind `edit` carries the changed files, as a new file and a patch do.
        let edit = step(serde_json::json!({
            "type": "tool", "kind": "edit", "title": "src/invented.rs", "state": "ok", "at": AT,
            "files": [{
                "path": "src/invented.rs", "change": "add",
                "patch": "@@ -0,0 +1,2 @@\n+one\n+two",
            }],
        }));
        assert!(never_folds(&edit.record));
        assert!(!folds_into_group(&edit.record));
        for kind in ["web", "mcp", "agent", "other"] {
            let call = call(kind, "ok");
            assert!(never_folds(&call.record), "{kind}");
            assert!(!folds_into_group(&call.record), "{kind}");
        }
        // A tool record whose kind is not known keeps its own rows too.
        let unknown = step(serde_json::json!({
            "type": "tool", "title": "invented title", "state": "ok", "at": AT,
        }));
        assert!(never_folds(&unknown.record));
        // The calls that fold are exactly the reads, the searches and the commands.
        for kind in ["read", "search", "command"] {
            let call = call(kind, "ok");
            assert!(!never_folds(&call.record), "{kind}");
            assert!(folds_into_group(&call.record), "{kind}");
        }
    }

    /// Four calls with one failure read as one sentence that says how many failed.
    #[test]
    fn sentence_counts_one_failure_of_four() {
        let steps = vec![
            call("read", "ok"),
            call("read", "ok"),
            call("command", "ok"),
            call("command", "failed"),
        ];
        assert_eq!(
            group_sentence(&row(&steps)),
            "Read 2 files, ran 2 shell commands · 1 failed"
        );
        // Two failures are counted too, each kind in the order it first appeared.
        let steps = vec![call("command", "failed"), call("read", "failed")];
        assert_eq!(
            group_sentence(&row(&steps)),
            "Ran 1 shell command, read 1 file · 2 failed"
        );
    }

    /// A failed call sets the mark even while another call runs, and a call that was denied or cut
    /// off sets it over the ones that worked and is counted.
    #[test]
    fn the_mark_and_the_words_name_what_did_not_work() {
        for (states, state, words) in [
            (["running", "failed"], RunState::Failed, " · 1 failed"),
            (["failed", "running"], RunState::Failed, " · 1 failed"),
            (["running", "ok"], RunState::Working, "…"),
            (["denied", "ok"], RunState::Stopped, " · 1 denied"),
            (["ok", "ended"], RunState::Stopped, " · 1 stopped"),
            (["ok", "ok"], RunState::Done, "Ran 2 shell commands"),
        ] {
            let steps = states.map(|state| call("command", state));
            assert_eq!(group_state(&row(&steps)), state, "{states:?}");
            let sentence = group_sentence(&row(&steps));
            assert!(sentence.ends_with(words), "{states:?}: {sentence}");
        }
    }

    /// A command line counts its lines and, while it runs, shows its clock beside them.
    #[test]
    fn command_line_counts_lines_and_shows_its_clock() {
        let output = || {
            (1..=14)
                .map(|line| format!("line {line}"))
                .collect::<Vec<_>>()
                .join("\n")
        };
        let since = parse_utc(AT).expect("a fixed clock");
        let running = step(serde_json::json!({
            "type": "tool", "kind": "command", "title": "npm test", "state": "running",
            "at": AT, "output": output(),
        }));
        assert_eq!(command_facts(&running, since + 4_000), ["14 lines", "4s"]);
        // A running command that printed nothing yet shows its count and its clock.
        let silent = step(serde_json::json!({
            "type": "tool", "kind": "command", "title": "npm test", "state": "running", "at": AT,
        }));
        assert_eq!(command_facts(&silent, since + 4_000), ["0 lines", "4s"]);
        // An ended command shows its line count alone, and one that printed nothing says so.
        let done = step(serde_json::json!({
            "type": "tool", "kind": "command", "title": "npm test", "state": "ok",
            "at": AT, "output": output(), "ms": 4000,
        }));
        assert_eq!(command_facts(&done, since + 4_000), ["14 lines"]);
        let quiet = step(serde_json::json!({
            "type": "tool", "kind": "command", "title": "npm test", "state": "ok",
            "at": AT, "ms": 4000,
        }));
        assert_eq!(command_facts(&quiet, since + 4_000), ["no output"]);
        // The facts are a command's own; a call of another kind gives none.
        let read = call("read", "ok");
        assert!(command_facts(&read, since + 4_000).is_empty());
    }

    /// No word of a sentence carries what the draw-time hiding would change: an invented
    /// secret's mark and a control character stand in every field and never reach the line.
    #[test]
    fn every_word_of_a_sentence_passes_the_hiding_function() {
        let marked = step(serde_json::json!({
            "type": "tool", "kind": "command", "state": "ok", "at": AT,
            "title": "cat [redacted: INVENTED_TOKEN] src\u{7}/invented.rs",
            "name": "bash\u{7}",
        }));
        let read = step(serde_json::json!({
            "type": "tool", "kind": "read", "state": "ok", "at": AT,
            "title": "src/invented\u{7}.rs",
        }));
        let steps = vec![marked, read];
        let sentence = group_sentence(&row(&steps));
        assert_eq!(sentence, "Ran 1 shell command, read 1 file");
        assert!(!sentence.contains("[redacted"), "{sentence}");
        assert!(sentence.chars().all(|c| !c.is_control()), "{sentence}");
        for word in sentence.split_whitespace() {
            // The function that hides control characters and secret marks leaves the word whole.
            let hidden: String = shown::lines(word, Role::Code)
                .iter()
                .flatten()
                .map(|piece| piece.text.as_str())
                .collect();
            assert_eq!(hidden, word, "{word:?}");
            assert_eq!(printable(word), word, "{word:?}");
        }
    }

    /// A row of one call draws its own line once, also when the call stands open: its opened
    /// output follows under that one line, and no second own line repeats it. A row of two
    /// calls keeps its sentence above the own line of the call that stands open.
    #[test]
    fn an_open_call_keeps_one_own_line_under_the_sentence() {
        let output = |_: &RunStep| {
            vec![StepLine {
                kind: StepLineKind::Body,
                text: "invented output".to_string(),
                ..StepLine::default()
            }]
        };
        // One call, open: its own line and its output, and nothing twice.
        let steps = vec![call("command", "ok")];
        let plan = call_rows(&row(&steps), |_| true, output);
        assert_eq!(plan.len(), 2, "{plan:?}");
        assert!(matches!(&plan[0], CallRow::Line(calls) if calls.len() == 1));
        assert!(matches!(&plan[1], CallRow::Output(..)));
        // One call, folded: its own line alone.
        let plan = call_rows(&row(&steps), |_| false, output);
        assert_eq!(plan.len(), 1, "{plan:?}");
        // Two calls, the first open: the sentence, then its own line and its output.
        let mut steps = vec![call("command", "ok"), call("command", "ok")];
        steps[1].number = 1;
        let row = row(&steps);
        let plan = call_rows(&row, |call| call.number == 0, output);
        assert_eq!(plan.len(), 4, "{plan:?}");
        assert!(matches!(&plan[0], CallRow::Line(calls) if calls.len() == 2));
        assert_eq!(plan[1], CallRow::Gap);
        assert!(
            matches!(&plan[2], CallRow::Line(calls) if calls.len() == 1 && calls[0].number == 0)
        );
        assert!(matches!(&plan[3], CallRow::Output(..)));
        // Both open: a blank row stands above the own line of each, never two in a row.
        let plan = call_rows(&row, |_| true, output);
        let gaps: Vec<usize> = (0..plan.len())
            .filter(|at| plan[*at] == CallRow::Gap)
            .collect();
        assert_eq!(gaps, [1, 4], "{plan:?}");
        // All folded: the sentence alone, with no blank row under it.
        assert_eq!(call_rows(&row, |_| false, output).len(), 1);
    }
}
