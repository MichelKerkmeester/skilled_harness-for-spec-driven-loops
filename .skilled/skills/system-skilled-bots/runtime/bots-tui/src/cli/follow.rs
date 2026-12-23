// ───────────────────────────────────────────────────────────────────
// MODULE: Bots CLI Follow
// ───────────────────────────────────────────────────────────────────

//! The one call that stays open: it follows a run's steps while the run writes them.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::io::{self, BufRead as _, BufReader, Read as _};
use std::os::unix::process::CommandExt;
use std::process::{Child, ChildStderr, ChildStdout, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, Receiver, TryRecvError};
use std::time::{Duration, Instant};

use serde::Deserialize;

use crate::ids::BotId;
use crate::model::{StepRecord, STEPS_VERSION};
use crate::state::FollowEnd;

use super::argv::Program;
use super::child::{command, kill_tree};
use super::write::cli_line;
use super::{first_line, refusal_name};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES AND CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// How often a follow hands on what it read, which is also how soon it sees a stop.
const BATCH_EVERY: Duration = Duration::from_millis(100);

/// The most lines that wait to be parsed. A child that writes faster waits on its pipe.
const LINES_WAITING: usize = 2_000;

/// How long a follow that is over waits for its child to leave and its pipes to close.
const LEAVE_WITHIN: Duration = Duration::from_millis(500);

/// The most of a child's error output that is kept, far more than the first line that names the end.
const ERROR_KEPT: u64 = 64 * 1024;

/// One run to follow.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct FollowJob {
    /// The follow's own number, which its messages carry back.
    pub id: u64,
    /// The bot whose run to follow.
    pub bot: BotId,
    /// The run, absent for the bot's newest one.
    pub run: Option<String>,
    /// The number of the last record already read, 0 to read from the start.
    pub after: u64,
}

/// What one look at the waiting lines gave.
#[derive(Debug, Default)]
struct Batch {
    /// The records this build reads, in order.
    records: Vec<StepRecord>,
    /// How many lines were no record.
    unread: usize,
    /// Whether a record of a newer format stood next.
    newer: bool,
    /// Whether the child's output is closed and every line of it was taken.
    closed: bool,
}

/// The version of a line whose other fields may no longer fit this build.
#[derive(Deserialize)]
struct LineVersion {
    /// The version of the steps format.
    v: u32,
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Follows one run's steps until the run ends, its reader fails or `stop` is set.
///
/// The records reach `on_batch` with the count of lines that were none, at most once every 100
/// milliseconds. A stop set before the call starts no child. Any end kills the child's whole
/// process group: the child only reads, so nothing is lost, and it cannot hold the group open by
/// ignoring a signal.
pub fn follow(
    program: &Program,
    job: &FollowJob,
    stop: &AtomicBool,
    on_batch: &mut dyn FnMut(Vec<StepRecord>, usize),
) -> FollowEnd {
    let stopped = || FollowEnd::Failed("bots-ui: show --follow was stopped".to_string());
    if stop.load(Ordering::Relaxed) {
        return stopped();
    }
    let argv = program.follow_argv(&job.bot, job.run.as_deref(), job.after);
    let mut child = match command(program, &argv)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .process_group(0)
        .spawn()
    {
        Ok(child) => child,
        Err(error) => {
            return FollowEnd::Failed(format!("bots-ui: show --follow did not start: {error}"))
        }
    };
    let lines = read_lines(child.stdout.take());
    let errors = read_errors(child.stderr.take());

    let mut code = None;
    let mut saw_end = false;
    let mut leave_at: Option<Instant> = None;
    loop {
        std::thread::sleep(BATCH_EVERY);
        if stop.load(Ordering::Relaxed) {
            kill_tree(&mut child);
            return stopped();
        }
        if code.is_none() {
            code = exit_code(&mut child);
        }
        let batch = take_batch(&lines);
        saw_end = saw_end || batch.records.iter().any(|record| record.record == "end");
        let read_any = !batch.records.is_empty() || batch.unread > 0;
        if read_any {
            on_batch(batch.records, batch.unread);
        }
        if batch.newer {
            kill_tree(&mut child);
            return FollowEnd::NewerFormat;
        }
        if code.is_some() && batch.closed {
            break;
        }
        // A child that stays after the last record, or a pipe something else holds open, never
        // keeps the follow.
        if read_any && !saw_end {
            // A child that is gone can leave more lines than one turn takes, the last one among them.
            leave_at = None;
        } else if code.is_some() || saw_end {
            let leave_at = *leave_at.get_or_insert_with(|| Instant::now() + LEAVE_WITHIN);
            if Instant::now() >= leave_at {
                break;
            }
        }
    }
    let code = code.unwrap_or_else(|| {
        kill_tree(&mut child);
        0
    });
    let stderr = errors.recv_timeout(LEAVE_WITHIN).unwrap_or_default();
    let error_line = cli_line(&stderr).or_else(|| first_line(&stderr));
    follow_outcome(code, error_line.as_deref(), saw_end)
}

/// What a follow's exit code, its first error line and its last record say together.
///
/// This is the one place that knows the exit codes of `show --follow`.
pub fn follow_outcome(code: i32, error_line: Option<&str>, saw_end: bool) -> FollowEnd {
    let line = error_line.unwrap_or_default();
    match (code, refusal_name(line).as_deref()) {
        (0, _) if saw_end => FollowEnd::Ended,
        (1, Some("follow-incomplete")) => FollowEnd::NoEnd,
        (2, _) if line.starts_with("bots: unknown option: --follow") => FollowEnd::NoVerb,
        (4, Some("steps-not-kept")) => FollowEnd::NothingKept,
        (4, Some("no-runs")) => FollowEnd::NoRun,
        (4, Some("steps-version-unsupported")) => FollowEnd::NewerFormat,
        _ => FollowEnd::Failed(match error_line {
            Some(line) => line.to_string(),
            None => format!("bots-ui: show --follow exited {code} before the run's last record"),
        }),
    }
}

/// The child's exit code once it has left, -1 when a signal ended it or the wait failed.
///
/// What the child started may outlive it and hold the pipes open, so its group is killed as soon
/// as the child is seen gone.
fn exit_code(child: &mut Child) -> Option<i32> {
    let code = match child.try_wait() {
        Ok(None) => return None,
        Ok(Some(status)) => status.code().unwrap_or(-1),
        Err(_) => -1,
    };
    kill_tree(child);
    Some(code)
}

/// Reads the child's output on a thread of its own, one whole line at a time.
///
/// The thread is never joined. It ends when the pipe closes or when the follow drops the channel.
fn read_lines(pipe: Option<ChildStdout>) -> Receiver<Vec<u8>> {
    let (tx, lines) = mpsc::sync_channel(LINES_WAITING);
    if let Some(pipe) = pipe {
        std::thread::spawn(move || {
            let mut pipe = BufReader::new(pipe);
            loop {
                let mut line = Vec::new();
                match pipe.read_until(b'\n', &mut line) {
                    Ok(0) | Err(_) => return,
                    Ok(_) if tx.send(line).is_err() => return,
                    Ok(_) => {}
                }
            }
        });
    }
    lines
}

/// Reads the start of the child's error output on a thread of its own. The rest is read and dropped,
/// so a child that writes much of it neither waits on a full pipe nor fills the memory.
fn read_errors(pipe: Option<ChildStderr>) -> Receiver<String> {
    let (tx, errors) = mpsc::channel();
    if let Some(mut pipe) = pipe {
        std::thread::spawn(move || {
            let mut bytes = Vec::new();
            let _ = pipe.by_ref().take(ERROR_KEPT).read_to_end(&mut bytes);
            let _ = tx.send(String::from_utf8_lossy(&bytes).into_owned());
            let _ = io::copy(&mut pipe, &mut io::sink());
        });
    }
    errors
}

/// Parses the lines that wait, never more than the channel holds, so a fast child cannot keep the
/// follow from seeing a stop.
fn take_batch(lines: &Receiver<Vec<u8>>) -> Batch {
    let mut batch = Batch::default();
    for _ in 0..LINES_WAITING {
        let line = match lines.try_recv() {
            Ok(line) => line,
            Err(error) => {
                batch.closed = error == TryRecvError::Disconnected;
                break;
            }
        };
        match serde_json::from_slice::<StepRecord>(&line) {
            Ok(record) if record.v > STEPS_VERSION => batch.newer = true,
            // Every record names its type. A line cut off by the end of the output is no record
            // even when what is left of it parses.
            Ok(record) if !record.record.is_empty() && line.ends_with(b"\n") => {
                batch.records.push(record);
            }
            Ok(_) => batch.unread += 1,
            Err(_) => match serde_json::from_slice::<LineVersion>(&line) {
                Ok(line) if line.v > STEPS_VERSION => batch.newer = true,
                _ => batch.unread += 1,
            },
        }
        if batch.newer {
            break;
        }
    }
    batch
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::super::{test_dir, test_program};
    use super::*;
    use std::path::{Path, PathBuf};
    use std::sync::Arc;

    /// The hello bot's newest run, from the record after `after`.
    fn job(after: u64) -> FollowJob {
        FollowJob {
            id: 1,
            bot: BotId("hello".to_string()),
            run: None,
            after,
        }
    }

    /// A program that runs a script in place of the CLI, for a child the fixture has no name for.
    fn script(text: &str) -> Program {
        let mut program = test_program(Path::new("/dev/null"), "ok");
        program.leading = vec!["-c".to_string(), text.to_string(), "bots".to_string()];
        program
    }

    /// Follows one job to its end: the records' numbers, the lines that were none and the end.
    fn followed(program: &Program, after: u64) -> (Vec<u64>, usize, FollowEnd) {
        let (mut read, mut missed) = (Vec::new(), 0);
        let end = follow(
            program,
            &job(after),
            &AtomicBool::new(false),
            &mut |records, unread| {
                read.extend(records.iter().map(|record| record.seq));
                missed += unread;
            },
        );
        (read, missed, end)
    }

    /// How many records the sample run holds.
    fn sample_len() -> u64 {
        include_str!("../../tests/fixtures/payloads/steps.jsonl")
            .lines()
            .count() as u64
    }

    /// The process id a held follow logged, once it has.
    fn logged_pid(log: &PathBuf) -> i32 {
        let deadline = Instant::now() + Duration::from_secs(15);
        loop {
            let calls = std::fs::read_to_string(log).unwrap_or_default();
            let pid = calls
                .lines()
                .find_map(|line| line.strip_prefix("fixture-follow-pid "));
            if let Some(pid) = pid {
                return pid.parse().expect("the fixture logs a number");
            }
            assert!(Instant::now() < deadline, "the follow never started");
            std::thread::sleep(Duration::from_millis(20));
        }
    }

    /// Whether any process of a group is left.
    fn group_lives(group: i32) -> bool {
        // SAFETY: signal 0 only asks whether the group exists and changes no process.
        unsafe { libc::kill(-group, 0) == 0 }
    }

    #[test]
    fn follow_reads_a_whole_run() {
        let dir = test_dir("follow-reads-a-whole-run");
        for scenario in ["ok", "follow-split"] {
            let program = test_program(&dir.join("calls.log"), scenario);
            assert_eq!(
                followed(&program, 0),
                ((1..=sample_len()).collect(), 0, FollowEnd::Ended),
                "{scenario}"
            );
        }
    }

    /// A read that breaks off keeps what it read, and the next one goes on behind it.
    #[test]
    fn follow_goes_on_after_a_break() {
        let dir = test_dir("follow-goes-on-after-a-break");
        let program = test_program(&dir.join("calls.log"), "follow-break");
        assert_eq!(
            followed(&program, 0),
            (
                vec![1, 2, 3],
                0,
                FollowEnd::Failed("bots: steps-unreadable: EIO".to_string())
            )
        );
        assert_eq!(
            followed(&program, 3),
            ((4..=sample_len()).collect(), 0, FollowEnd::Ended)
        );
    }

    /// Each way the fixture refuses reaches its own end through a real child.
    #[test]
    fn follow_names_how_the_child_refused() {
        let dir = test_dir("follow-names-how-the-child-refused");
        for (scenario, end) in [
            ("follow-old", FollowEnd::NoVerb),
            ("follow-none", FollowEnd::NothingKept),
            ("follow-dead", FollowEnd::NoEnd),
        ] {
            let program = test_program(&dir.join("calls.log"), scenario);
            assert_eq!(followed(&program, 0).2, end, "{scenario}");
        }
    }

    /// A stop ends the child and what it started within a second, though both ignore SIGTERM.
    #[test]
    fn follow_stop_leaves_no_process() {
        let dir = test_dir("follow-stop-leaves-no-process");
        let log = dir.join("calls.log");
        let program = test_program(&log, "follow-hold");
        let stop = Arc::new(AtomicBool::new(false));
        let flag = Arc::clone(&stop);
        let reader =
            std::thread::spawn(move || follow(&program, &job(0), &flag, &mut |_records, _| {}));
        let pid = logged_pid(&log);
        assert!(group_lives(pid));

        let started = Instant::now();
        stop.store(true, Ordering::Relaxed);
        while group_lives(pid) {
            assert!(started.elapsed() < Duration::from_secs(1), "{pid} is left");
            std::thread::sleep(Duration::from_millis(10));
        }
        let end = reader.join().expect("the follow returns");
        assert!(matches!(end, FollowEnd::Failed(_)), "{end:?}");
    }

    /// A stop that comes before the follow has started its child is not lost.
    #[test]
    fn follow_stop_before_the_start_runs_nothing() {
        let dir = test_dir("follow-stop-before-the-start");
        let log = dir.join("calls.log");
        let program = test_program(&log, "ok");
        follow(
            &program,
            &job(0),
            &AtomicBool::new(true),
            &mut |_records, _| panic!("a stopped follow reads nothing"),
        );
        assert!(!log.exists());
    }

    /// A child that stays after the last record, or leaves a process behind that holds its pipe,
    /// does not keep the follow.
    #[test]
    fn follow_leaves_a_child_that_stays() {
        const END: &str = r#"printf '{"v":1,"seq":1,"type":"end"}\n'"#;
        for (tail, end) in [
            ("; sleep 60", FollowEnd::Ended),
            (" & sleep 60 & wait %1", FollowEnd::Ended),
        ] {
            let started = Instant::now();
            assert_eq!(
                followed(&script(&format!("{END}{tail}")), 0),
                (vec![1], 0, end),
                "{tail}"
            );
            assert!(started.elapsed() < Duration::from_secs(5), "{tail}");
        }
    }

    /// A line that is no record is counted and the read goes on. So is one the end cut off.
    #[test]
    fn follow_counts_a_line_that_is_no_record() {
        let program = script(
            r#"printf '%s\n' '{"v":1,"seq":1,"type":"task"}' 'not json' '{}' '{"v":1,"seq":2,"type":"task"}'; printf '{"v":1,"seq":3,"type":"task"}'"#,
        );
        let (read, missed, end) = followed(&program, 0);
        assert_eq!((read, missed), (vec![1, 2], 3));
        assert!(matches!(end, FollowEnd::Failed(_)), "{end:?}");
    }

    /// A newer format is named after the records before it, also when its fields no longer fit.
    #[test]
    fn follow_stops_at_a_newer_format() {
        for newer in [
            r#"{"v":2,"seq":2,"type":"task"}"#,
            r#"{"v":2,"seq":"two","type":"task"}"#,
        ] {
            let program = script(&format!(
                r#"printf '%s\n' '{{"v":1,"seq":1,"type":"task"}}' '{newer}'; sleep 60"#
            ));
            assert_eq!(
                followed(&program, 0),
                (vec![1], 0, FollowEnd::NewerFormat),
                "{newer}"
            );
        }
    }

    #[test]
    fn follow_outcome_reads_the_exit_and_its_line() {
        let failed = |line: &str| FollowEnd::Failed(line.to_string());
        for (code, line, saw_end, end) in [
            (0, "", true, FollowEnd::Ended),
            (
                1,
                "bots: follow-incomplete: run r1 has no end and its runner is gone",
                false,
                FollowEnd::NoEnd,
            ),
            (
                2,
                "bots: unknown option: --follow",
                false,
                FollowEnd::NoVerb,
            ),
            (
                4,
                "bots: steps-not-kept: No steps were kept for this run.",
                false,
                FollowEnd::NothingKept,
            ),
            (4, "bots: no-runs: hello", false, FollowEnd::NoRun),
            (
                4,
                "bots: steps-version-unsupported: 2",
                false,
                FollowEnd::NewerFormat,
            ),
            (
                1,
                "bots: steps-unreadable: EIO",
                false,
                failed("bots: steps-unreadable: EIO"),
            ),
            (
                2,
                "bots: no bot named hello",
                false,
                failed("bots: no bot named hello"),
            ),
            (
                4,
                "bots: run-unknown: r1",
                false,
                failed("bots: run-unknown: r1"),
            ),
            (
                0,
                "",
                false,
                failed("bots-ui: show --follow exited 0 before the run's last record"),
            ),
        ] {
            let line = Some(line).filter(|line| !line.is_empty());
            assert_eq!(follow_outcome(code, line, saw_end), end, "{code} {line:?}");
        }
    }

    /// The lines a child left behind are all read, however many still waited when it exited.
    #[test]
    fn follow_reads_every_line_a_gone_child_left() {
        let program =
            script(r#"{ yes '{}' | head -n 30000; printf '{"v":1,"seq":1,"type":"end"}\n'; }"#);
        assert_eq!(followed(&program, 0), (vec![1], 30_000, FollowEnd::Ended));
    }

    /// Of a long error output only the start is kept, and the child never waits on its pipe.
    #[test]
    fn follow_keeps_the_start_of_a_long_error() {
        let program =
            script(r#"printf 'bots: ' >&2; head -c 3000000 /dev/zero | tr '\0' 'x' >&2; exit 1"#);
        let FollowEnd::Failed(line) = followed(&program, 0).2 else {
            panic!("the child failed");
        };
        assert!(line.starts_with("bots: xxx"));
        assert!(line.len() as u64 <= ERROR_KEPT, "{}", line.len());
    }
}
