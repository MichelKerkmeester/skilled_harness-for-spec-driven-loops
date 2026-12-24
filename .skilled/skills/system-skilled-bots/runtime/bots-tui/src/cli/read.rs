// ───────────────────────────────────────────────────────────────────
// MODULE: Bots CLI Reads
// ───────────────────────────────────────────────────────────────────

//! The read calls: status, lists, refresh and transcripts.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::collections::HashMap;
use std::sync::atomic::AtomicBool;
use std::time::Duration;

use serde::Deserialize;

use crate::ids::{BotId, Surface};
use crate::model::{StepRecord, STEPS_VERSION};
use crate::state::{FailKind, FollowEnd, Payload, Read, ReadError};

use super::argv::{verb, Program};
use super::child::{read_output, Stop};
use super::write::cli_line;
use super::{
    check_version_for, exit_line, first_line, follow_outcome, no_payload_for, parse_conversations,
    parse_grants, parse_permissions, parse_run, parse_timeline, parse_transcript,
    parse_transcript_as, parse_with_note,
};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// The document one refresh call prints: the inbox part and one part per named verb.
#[derive(Debug, Deserialize)]
struct RefreshDocument {
    /// The document contract major.
    version: u32,
    /// One part per verb name, the inbox part included.
    parts: HashMap<String, RefreshPart>,
}

/// One part of a refresh document: what that verb's own call would print and exit with.
#[derive(Debug, Deserialize)]
struct RefreshPart {
    /// The exit code that call would give.
    code: i32,
    /// The stdout that call would print.
    #[serde(default)]
    stdout: String,
    /// The stderr that call would write.
    #[serde(default)]
    stderr: String,
}

/// The version of a steps line whose other fields may no longer fit this build.
#[derive(Deserialize)]
struct LineVersion {
    /// The version of the steps format.
    v: u32,
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Runs one read on the read worker and parses its payload.
///
/// Both reads share this path, so a deadline, a quit and a killed process
/// group behave the same for the transcript as for a surface. The spawn and
/// exit lines name the whole call, the timeout and quit lines name its verb.
fn read_call<F>(
    program: &Program,
    argv: Vec<String>,
    call: &str,
    verb: &str,
    cancel: &AtomicBool,
    parse: F,
) -> Result<Read, ReadError>
where
    F: FnOnce(&str) -> Result<Payload, String>,
{
    let output = read_output(program, &argv, call, cancel)?;

    match output.stop {
        Stop::Timeout => Err(ReadError {
            kind: FailKind::Timeout,
            line: format!(
                "bots-ui: {verb} timed out after {}s",
                program.read_timeout.as_secs()
            ),
        }),
        Stop::Cancel => Err(ReadError {
            kind: FailKind::Cancelled,
            line: format!("bots-ui: {verb} stopped at quit"),
        }),
        Stop::Exited(0) => match parse(&output.stdout) {
            Ok(payload) => Ok(Read {
                payload,
                warning: first_line(&output.stderr),
            }),
            Err(line) => Err(ReadError {
                kind: FailKind::Parse,
                line,
            }),
        },
        Stop::Exited(code) => Err(ReadError {
            kind: FailKind::Exit(code),
            line: exit_line(call, code, &output.stderr),
        }),
    }
}

/// Runs one read and parses its payload.
///
/// # Errors
///
/// Returns an error when the surface is the chat surface, which names no bot.
/// Returns an error when the child does not start. A read that passes its deadline or sees
/// the quit flag set fails, and so does a child that exits non-zero or prints a payload that
/// does not parse.
pub fn read(program: &Program, surface: Surface, cancel: &AtomicBool) -> Result<Read, ReadError> {
    // The chat read names one bot, so the surface alone cannot build its call.
    if surface == Surface::Chat {
        return Err(ReadError {
            kind: FailKind::Spawn,
            line: "bots-ui: chat --transcript --json needs a bot".to_string(),
        });
    }
    let verb = verb(surface);
    let mut unread = None;
    let read = read_call(
        program,
        program.read_argv(surface),
        &format!("{verb} --json"),
        verb,
        cancel,
        |stdout| {
            let (payload, note) = parse_with_note(surface, stdout)?;
            unread = note;
            Ok(payload)
        },
    )?;
    Ok(Read {
        warning: unread.or(read.warning),
        ..read
    })
}

/// Runs one refresh read: the inbox call that answers every surface it names.
///
/// The surfaces are in the order inbox first, then the others, and the chat surface never
/// appears because it is read for one bot. One child answers them all, so a refresh costs one
/// process rather than one per surface. A child that fails, or a document that does not parse,
/// gives every surface the same error, because none of them was answered. A merged read that
/// passes its deadline reads the inbox alone once, because a slow part must not keep needs-you
/// items off the inbox.
pub fn read_refresh(
    program: &Program,
    surfaces: &[Surface],
    cancel: &AtomicBool,
) -> Vec<(Surface, Result<Read, ReadError>)> {
    debug_assert!(
        !surfaces.contains(&Surface::Chat),
        "the chat surface is read for one bot"
    );
    let names = surfaces
        .iter()
        .skip(1)
        .map(|surface| verb(*surface))
        .collect::<Vec<&str>>()
        .join(",");
    let call = format!("inbox --json --with {names}");
    let mut argv = program.leading.clone();
    argv.push("inbox".to_string());
    argv.push("--json".to_string());
    argv.push("--with".to_string());
    argv.push(names);
    argv.push("--repo".to_string());
    argv.push(program.repo.to_string_lossy().into_owned());

    let failed = |error: ReadError| -> Vec<(Surface, Result<Read, ReadError>)> {
        surfaces
            .iter()
            .map(|surface| (*surface, Err(error.clone())))
            .collect()
    };

    let output = match read_output(program, &argv, &call, cancel) {
        Ok(output) => output,
        Err(error) => return failed(error),
    };

    match output.stop {
        Stop::Timeout => {
            let error = ReadError {
                kind: FailKind::Timeout,
                line: format!(
                    "bots-ui: inbox timed out after {}s",
                    program.read_timeout.as_secs()
                ),
            };
            // A slow part must not keep needs-you items off the inbox, so the inbox is read
            // alone once when the merged read times out.
            surfaces
                .iter()
                .map(|surface| {
                    let outcome = if *surface == Surface::Inbox {
                        read(program, Surface::Inbox, cancel)
                    } else {
                        Err(error.clone())
                    };
                    (*surface, outcome)
                })
                .collect()
        }
        Stop::Cancel => failed(ReadError {
            kind: FailKind::Cancelled,
            line: "bots-ui: inbox stopped at quit".to_string(),
        }),
        Stop::Exited(0) => match parse_refresh(&call, &output.stdout) {
            Ok(document) => match missing_part(&call, surfaces, &document) {
                Some(line) => failed(ReadError {
                    kind: FailKind::Parse,
                    line,
                }),
                None => surfaces
                    .iter()
                    .map(|surface| {
                        let part = document
                            .parts
                            .get(verb(*surface))
                            .expect("every requested part was checked");
                        (*surface, part_read(*surface, part))
                    })
                    .collect(),
            },
            Err(line) => failed(ReadError {
                kind: FailKind::Parse,
                line,
            }),
        },
        Stop::Exited(code) => failed(ReadError {
            kind: FailKind::Exit(code),
            line: exit_line(&call, code, &output.stderr),
        }),
    }
}

/// Parses one refresh document and checks its version.
///
/// # Errors
///
/// Returns an error when the stdout does not parse as the document or speaks a contract
/// version newer than this build reads.
fn parse_refresh(call: &str, stdout: &str) -> Result<RefreshDocument, String> {
    let document: RefreshDocument =
        serde_json::from_str(stdout).map_err(|error| no_payload_for(call, &error))?;
    check_version_for(call, document.version)?;
    Ok(document)
}

/// The line a refresh document composes when it omits a requested part.
fn missing_part(call: &str, surfaces: &[Surface], document: &RefreshDocument) -> Option<String> {
    surfaces
        .iter()
        .map(|surface| verb(*surface))
        .find(|name| !document.parts.contains_key(*name))
        .map(|name| format!("bots-ui: {call} printed no {name} part"))
}

/// The result one surface takes from its part of a refresh document.
///
/// A part is the answer that verb's own call would give, so a zero code parses the payload and
/// keeps the first stderr line as its warning, and a non-zero code composes the exit line.
fn part_read(surface: Surface, part: &RefreshPart) -> Result<Read, ReadError> {
    let verb = verb(surface);
    if part.code == 0 {
        match parse_with_note(surface, &part.stdout) {
            Ok((payload, note)) => Ok(Read {
                payload,
                warning: note.or_else(|| first_line(&part.stderr)),
            }),
            Err(line) => Err(ReadError {
                kind: FailKind::Parse,
                line,
            }),
        }
    } else {
        Err(ReadError {
            kind: FailKind::Exit(part.code),
            line: exit_line(&format!("{verb} --json"), part.code, &part.stderr),
        })
    }
}

/// Reads the chosen bot's conversation on the read worker, under the read deadline.
///
/// # Errors
///
/// Returns an error when the child does not start. A read that passes its deadline or sees
/// the quit flag set fails, and so does a child that exits non-zero or prints a transcript
/// that does not parse or names another conversation.
pub fn chat_transcript(
    program: &Program,
    bot: &BotId,
    cancel: &AtomicBool,
) -> Result<Read, ReadError> {
    read_call(
        program,
        program.chat_transcript_argv(bot),
        "chat --transcript --json",
        "chat",
        cancel,
        |stdout| parse_transcript(bot, stdout),
    )
}

/// Reads one named conversation of the chosen bot on the read worker, under the read deadline.
///
/// # Errors
///
/// Returns an error when the child does not start. A read that passes its deadline or sees
/// the quit flag set fails, and so does a child that exits non-zero or prints a transcript
/// that does not parse or names another conversation.
pub fn chat_transcript_in(
    program: &Program,
    bot: &BotId,
    conversation: &str,
    cancel: &AtomicBool,
) -> Result<Read, ReadError> {
    read_call(
        program,
        program.chat_transcript_in_argv(bot, conversation),
        "chat --transcript --json",
        "chat",
        cancel,
        |stdout| parse_transcript_as(conversation, stdout),
    )
}

/// Reads one bot's conversation list on the read worker, under the read deadline.
///
/// # Errors
///
/// Returns an error when the child does not start. A read that passes its deadline or sees
/// the quit flag set fails, and so does a child that exits non-zero or prints a list
/// that does not parse or names another bot.
pub fn chat_list(program: &Program, bot: &BotId, cancel: &AtomicBool) -> Result<Read, ReadError> {
    read_call(
        program,
        program.chat_list_argv(bot),
        "chat --list --json",
        "chat",
        cancel,
        |stdout| parse_conversations(bot, stdout),
    )
}

/// Reads one bot's timeline on the read worker, under the read deadline. Answered questions come
/// with the open and the expired ones, so the page can say what was decided.
///
/// # Errors
///
/// Returns an error when the child does not start. A read that passes its deadline or sees
/// the quit flag set fails, and so does a child that exits non-zero or prints a timeline
/// that does not parse or names another bot.
pub fn show(program: &Program, bot: &BotId, cancel: &AtomicBool) -> Result<Read, ReadError> {
    read_call(
        program,
        program.show_argv(bot, true),
        "show --json",
        "show",
        cancel,
        |stdout| parse_timeline(bot, stdout),
    )
}

/// Reads the standing grants still live in this checkout on the read worker, under the read
/// deadline.
///
/// # Errors
///
/// Returns an error when the child does not start. A read that passes its deadline or sees the
/// quit flag set fails, and so does a child that exits non-zero or prints a list that does not
/// parse.
pub fn grants(program: &Program, cancel: &AtomicBool) -> Result<Read, ReadError> {
    read_call(
        program,
        program.grants_list_argv(),
        "grants list --json",
        "grants list",
        cancel,
        parse_grants,
    )
}

/// Reads every permission of this checkout, the ended ones included, under the read deadline.
///
/// # Errors
///
/// The same as [`grants`].
pub fn permissions(program: &Program, cancel: &AtomicBool) -> Result<Read, ReadError> {
    read_call(
        program,
        program.permissions_list_argv(),
        "grants list --all --json",
        "grants list",
        cancel,
        parse_permissions,
    )
}

/// How long a run's detail may take. It measures the changed files, which the runtime allows 30
/// seconds, and the limit here has to sit above that with room to start.
pub(crate) const RUN_SHOW_TIMEOUT: Duration = Duration::from_secs(45);

/// Reads one run's detail, under a deadline longer than that of the other reads.
///
/// # Errors
///
/// Returns an error when the child does not start. A read that passes its deadline or sees the
/// quit flag set fails, and so does a child that exits non-zero or prints a detail that does not
/// parse or names another run.
pub fn run_show(program: &Program, run_id: &str, cancel: &AtomicBool) -> Result<Read, ReadError> {
    let program = &Program {
        read_timeout: program.read_timeout.max(RUN_SHOW_TIMEOUT),
        ..program.clone()
    };
    read_call(
        program,
        program.run_show_argv(run_id),
        "runs show --json",
        "runs show",
        cancel,
        |stdout| parse_run(run_id, stdout),
    )
}

/// The steps of one finished run, read once through the follow call, under the read deadline.
///
/// The child prints the file's own lines and exits at the run's last record, so this is one
/// spawn and one wait, not a follow. The steps file itself is never opened here: the bots
/// command reads it. What was read before a failure is kept and returned with the end the
/// exit and its error line name, so a file without an end record still gives its steps.
///
/// # Errors
///
/// Returns an error when the child does not start, when the read passes its deadline or sees
/// the quit flag set. A child that exits, whatever its code, is not an error: its records and
/// the end its exit names are returned.
pub fn run_steps(
    program: &Program,
    bot: &BotId,
    run_id: &str,
    cancel: &AtomicBool,
) -> Result<(Vec<StepRecord>, usize, FollowEnd), ReadError> {
    let output = read_output(
        program,
        &program.follow_argv(bot, Some(run_id), 0),
        "show --follow",
        cancel,
    )?;
    let (records, unread, saw_end, newer) = parse_step_lines(&output.stdout);
    match output.stop {
        Stop::Timeout => Err(ReadError {
            kind: FailKind::Timeout,
            line: format!(
                "bots-ui: show --follow timed out after {}s",
                program.read_timeout.as_secs()
            ),
        }),
        Stop::Cancel => Err(ReadError {
            kind: FailKind::Cancelled,
            line: "bots-ui: show --follow stopped at quit".to_string(),
        }),
        Stop::Exited(code) => {
            // The same error line the follow reads, through the one place that knows the codes.
            let error_line = cli_line(&output.stderr).or_else(|| first_line(&output.stderr));
            let end = if newer {
                FollowEnd::NewerFormat
            } else {
                follow_outcome(code, error_line.as_deref(), saw_end)
            };
            Ok((records, unread, end))
        }
    }
}

/// Parses a whole steps output one line at a time, the way the follow's batch does: a line
/// that is no record is counted, a record of a newer format ends the read, and a line the end
/// cut off is no record even when what is left of it parses.
fn parse_step_lines(stdout: &str) -> (Vec<StepRecord>, usize, bool, bool) {
    let mut records = Vec::new();
    let mut unread = 0;
    let mut saw_end = false;
    let mut newer = false;
    for line in stdout.split_inclusive('\n') {
        match serde_json::from_str::<StepRecord>(line) {
            Ok(record) if record.v > STEPS_VERSION => newer = true,
            // Every record names its type. A line cut off by the end of the output is no record
            // even when what is left of it parses.
            Ok(record) if !record.record.is_empty() && line.ends_with('\n') => {
                saw_end = saw_end || record.record == "end";
                records.push(record);
            }
            Ok(_) => unread += 1,
            Err(_) => match serde_json::from_str::<LineVersion>(line) {
                Ok(version) if version.v > STEPS_VERSION => newer = true,
                _ => unread += 1,
            },
        }
        if newer {
            break;
        }
    }
    (records, unread, saw_end, newer)
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::super::{test_dir, test_program};
    use super::*;

    /// The hello bot, for the reads below.
    fn hello() -> BotId {
        BotId("hello".to_string())
    }

    /// How many records the sample run holds.
    fn sample_len() -> u64 {
        include_str!("../../tests/fixtures/payloads/steps.jsonl")
            .lines()
            .count() as u64
    }

    #[test]
    fn run_steps_reads_a_finished_run_whole() {
        let dir = test_dir("run-steps-reads-a-finished-run-whole");
        let log = dir.join("calls.log");
        let program = test_program(&log, "ok");
        let cancel = AtomicBool::new(false);
        let (records, unread, end) =
            run_steps(&program, &hello(), "r1", &cancel).expect("the fixture answers");
        assert_eq!(unread, 0);
        assert_eq!(end, FollowEnd::Ended);
        assert_eq!(
            records
                .iter()
                .map(|record| record.seq)
                .collect::<Vec<u64>>(),
            (1..=sample_len()).collect::<Vec<u64>>()
        );
        // The call names the run and reads from the start, with no --after.
        let calls = std::fs::read_to_string(&log).expect("the fixture logs its call");
        assert!(calls.contains("show --follow --jsonl --run r1"), "{calls}");
        assert!(!calls.contains("--after"), "{calls}");
    }

    #[test]
    fn run_steps_maps_steps_not_kept_to_nothing_kept() {
        let dir = test_dir("run-steps-maps-steps-not-kept-to-nothing-kept");
        let program = test_program(&dir.join("calls.log"), "follow-none");
        let cancel = AtomicBool::new(false);
        // A refusal is an end the read returns, not an error of the read itself.
        let (records, unread, end) =
            run_steps(&program, &hello(), "r1", &cancel).expect("the refusal is returned");
        assert!(records.is_empty());
        assert_eq!(unread, 0);
        assert_eq!(end, FollowEnd::NothingKept);
    }

    /// A file without an end record exits 1, and what was read before the failure is kept.
    #[test]
    fn a_read_without_an_end_record_keeps_its_steps() {
        let dir = test_dir("a-read-without-an-end-record-keeps-its-steps");
        let program = test_program(&dir.join("calls.log"), "follow-dead");
        let cancel = AtomicBool::new(false);
        let (records, unread, end) =
            run_steps(&program, &hello(), "r1", &cancel).expect("the read returns what it read");
        assert_eq!(unread, 0);
        assert_eq!(end, FollowEnd::NoEnd);
        assert_eq!(
            records
                .iter()
                .map(|record| record.seq)
                .collect::<Vec<u64>>(),
            vec![1, 2, 3]
        );
    }
}
