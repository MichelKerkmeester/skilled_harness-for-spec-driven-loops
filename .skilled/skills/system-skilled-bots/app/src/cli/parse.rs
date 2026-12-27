// ───────────────────────────────────────────────────────────────────
// MODULE: Bots CLI Parsing
// ───────────────────────────────────────────────────────────────────

//! Turns a child's stdout and stderr into payloads, lines and refusals.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::io::Write as _;
use std::process::{Command, Stdio};

use serde::Deserialize;
use serde_json::value::RawValue;

use crate::ids::{BotId, ItemId, Surface};
use crate::model::{
    ActivityPayload, BoardPayload, ConversationList, GrantsPayload, InboxItem, RoutinesPayload,
    RunShowPayload, StatusPayload, TimelinePayload, Transcript,
};
use crate::state::{Payload, PermissionRevoked, TakeBack};

use super::argv::verb;

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Parses one read's stdout into the payload its surface carries.
///
/// # Errors
///
/// Returns an error when the stdout does not parse as the surface's payload or speaks a
/// contract version newer than this build reads. The chat surface is an error too, because
/// it is read for one bot.
pub fn parse_payload(surface: Surface, stdout: &str) -> Result<Payload, String> {
    let verb = verb(surface);
    match surface {
        Surface::Status => {
            let payload: StatusPayload =
                serde_json::from_str(stdout).map_err(|error| no_payload(verb, &error))?;
            check_version(verb, payload.version)?;
            Ok(Payload::Status(payload))
        }
        Surface::Activity => {
            let payload: ActivityPayload =
                serde_json::from_str(stdout).map_err(|error| no_payload(verb, &error))?;
            check_version(verb, payload.version)?;
            Ok(Payload::Activity(payload.groups))
        }
        Surface::Inbox => {
            let (items, _) = parse_inbox(stdout)?;
            Ok(Payload::Inbox(items))
        }
        Surface::Routines => {
            let payload: RoutinesPayload =
                serde_json::from_str(stdout).map_err(|error| no_payload(verb, &error))?;
            check_version(verb, payload.version)?;
            Ok(Payload::Routines(payload.routines))
        }
        Surface::Board => {
            let payload: BoardPayload =
                serde_json::from_str(stdout).map_err(|error| no_payload(verb, &error))?;
            check_version(verb, payload.version)?;
            Ok(Payload::Board(payload.rows))
        }
        Surface::Chat => Err(
            "bots-ui: chat --transcript --json is read for one bot, not as a surface".to_string(),
        ),
    }
}

/// The `inbox --json` payload with its rows not read yet. Their text stays as it was printed,
/// because one string that breaks the format would fail the whole document.
#[derive(Deserialize)]
struct InboxRows<'a> {
    #[serde(default = "crate::model::contract_one")]
    version: u32,
    #[serde(borrow)]
    items: Vec<&'a RawValue>,
}

/// Parses the questions one by one, so a row this build cannot read hides none of the others.
/// Gives the readable ones and how many were left out.
///
/// # Errors
///
/// Returns an error when the stdout is no list of questions or speaks a contract version newer
/// than this build reads.
fn parse_inbox(stdout: &str) -> Result<(Vec<InboxItem>, usize), String> {
    let verb = verb(Surface::Inbox);
    let rows: InboxRows = serde_json::from_str(stdout).map_err(|error| no_payload(verb, &error))?;
    check_version(verb, rows.version)?;
    let all = rows.items.len();
    let items: Vec<InboxItem> = rows
        .items
        .into_iter()
        .filter_map(|row| serde_json::from_str(row.get()).ok())
        .collect();
    let lost = all - items.len();
    Ok((items, lost))
}

/// Parses one surface's payload with the line that says what of it could not be read.
///
/// # Errors
///
/// Returns an error on the same terms as [`parse_payload`].
pub(super) fn parse_with_note(
    surface: Surface,
    stdout: &str,
) -> Result<(Payload, Option<String>), String> {
    if surface != Surface::Inbox {
        return parse_payload(surface, stdout).map(|payload| (payload, None));
    }
    let (items, lost) = parse_inbox(stdout)?;
    let note = (lost > 0).then(|| {
        let plural = if lost == 1 { "" } else { "s" };
        format!("{lost} question{plural} could not be read. See bots inbox.")
    });
    Ok((Payload::Inbox(items), note))
}

/// Parses the transcript payload and checks it is the chosen bot's conversation in a version this build reads.
///
/// # Errors
///
/// Returns an error when the stdout does not parse as a transcript or speaks a contract
/// version newer than this build reads. A transcript that names another conversation is an
/// error too.
pub fn parse_transcript(bot: &BotId, stdout: &str) -> Result<Payload, String> {
    parse_transcript_as(&bot.0, stdout)
}

/// Parses the transcript payload of one named conversation and checks it is that conversation in
/// a version this build reads.
///
/// # Errors
///
/// Returns an error when the stdout does not parse as a transcript or speaks a contract
/// version newer than this build reads. A transcript that names another conversation is an
/// error too.
pub fn parse_transcript_as(conversation: &str, stdout: &str) -> Result<Payload, String> {
    let payload: Transcript =
        serde_json::from_str(stdout).map_err(|error| no_payload("chat --transcript", &error))?;
    check_version("chat --transcript", payload.version)?;
    if payload.conversation_id != conversation {
        return Err(format!(
            "bots-ui: chat --transcript --json printed conversation {}, not {}",
            payload.conversation_id, conversation
        ));
    }
    Ok(Payload::Chat(payload))
}

/// Parses the conversation list payload and checks it is the chosen bot's list in a version this build reads.
///
/// # Errors
///
/// Returns an error when the stdout does not parse as a conversation list or speaks a contract
/// version newer than this build reads. A list that names another bot is an error too.
pub fn parse_conversations(bot: &BotId, stdout: &str) -> Result<Payload, String> {
    let payload: ConversationList =
        serde_json::from_str(stdout).map_err(|error| no_payload("chat --list", &error))?;
    check_version("chat --list", payload.version)?;
    if payload.bot_id != bot.0 {
        return Err(format!(
            "bots-ui: chat --list --json printed bot {}, not {}",
            payload.bot_id, bot.0
        ));
    }
    Ok(Payload::Conversations(payload.conversations))
}

/// Parses one bot's timeline payload and checks it is that bot's in a version this build reads.
///
/// # Errors
///
/// Returns an error when the stdout does not parse as a timeline or speaks a contract version
/// newer than this build reads. A timeline that names another bot is an error too, so a slow read
/// of the bot shown before never draws on the one shown now.
pub fn parse_timeline(bot: &BotId, stdout: &str) -> Result<Payload, String> {
    let payload: TimelinePayload =
        serde_json::from_str(stdout).map_err(|error| no_payload("show", &error))?;
    check_version("show", payload.version)?;
    if payload.bot_id != bot.0 {
        return Err(format!(
            "bots-ui: show --json printed bot {}, not {}",
            payload.bot_id, bot.0
        ));
    }
    Ok(Payload::Timeline(payload))
}

/// Parses the live grants payload in a version this build reads.
///
/// # Errors
///
/// Returns an error when the stdout does not parse as a grants list or speaks a contract version
/// newer than this build reads.
pub fn parse_grants(stdout: &str) -> Result<Payload, String> {
    let payload: GrantsPayload =
        serde_json::from_str(stdout).map_err(|error| no_payload("grants list", &error))?;
    check_version("grants list", payload.version)?;
    Ok(Payload::Grants(payload.grants))
}

/// Parses the list of every permission, the ended ones included.
///
/// # Errors
///
/// Returns an error on the same terms as [`parse_grants`].
pub fn parse_permissions(stdout: &str) -> Result<Payload, String> {
    let payload: GrantsPayload =
        serde_json::from_str(stdout).map_err(|error| no_payload("grants list --all", &error))?;
    check_version("grants list --all", payload.version)?;
    Ok(Payload::Permissions(payload.grants))
}

/// What a take back printed, none when it is no print this build reads. A word this build does
/// not know is none too, because guessing could say a question is open when a run is at work.
pub(super) fn parse_take_back(stdout: &str) -> Option<TakeBack> {
    let printed: serde_json::Value = serde_json::from_str(stdout).ok()?;
    match printed.get("result")?.as_str()? {
        "reopened" => Some(TakeBack::Reopened),
        "already-started" => Some(TakeBack::AlreadyStarted),
        "expired" => Some(TakeBack::Expired),
        _ => None,
    }
}

/// What a revoke printed, none when it is no print this build reads.
pub(super) fn parse_revoked(stdout: &str) -> Option<PermissionRevoked> {
    let printed: serde_json::Value = serde_json::from_str(stdout).ok()?;
    printed.get("grantId")?.as_str()?;
    let reopened = printed
        .get("reopenedItemId")
        .and_then(serde_json::Value::as_str)
        .map(|id| ItemId(id.to_string()));
    Some(PermissionRevoked { reopened })
}

/// Parses one run's detail and checks it is the run asked for, in a version this build reads.
///
/// # Errors
///
/// Returns an error when the stdout does not parse as a run's detail, speaks a contract version
/// newer than this build reads, or names another run, so a slow read never fills another run's page.
pub fn parse_run(run_id: &str, stdout: &str) -> Result<Payload, String> {
    let payload: RunShowPayload =
        serde_json::from_str(stdout).map_err(|error| no_payload("runs show", &error))?;
    check_version("runs show", payload.version)?;
    if payload.run.run_id != run_id {
        return Err(format!(
            "bots-ui: runs show --json printed run {}, not {run_id}",
            payload.run.run_id
        ));
    }
    Ok(Payload::Run(Box::new(payload.run)))
}

/// The line a read composes when its stdout does not parse.
fn no_payload(verb: &str, error: &serde_json::Error) -> String {
    no_payload_for(&format!("{verb} --json"), error)
}

/// The line a call composes when its stdout does not parse, named by its whole call.
pub(super) fn no_payload_for(call: &str, error: &serde_json::Error) -> String {
    format!("bots-ui: {call} printed no payload: {error}")
}

/// Rejects a payload whose contract major is newer than this build reads.
fn check_version(verb: &str, version: u32) -> Result<(), String> {
    check_version_for(&format!("{verb} --json"), version)
}

/// Rejects a document whose contract major is newer than this build reads, named by its whole call.
pub(super) fn check_version_for(call: &str, version: u32) -> Result<(), String> {
    if version > crate::CONTRACT {
        Err(format!(
            "bots-ui: {call} speaks version {version}, the screen reads version {}",
            crate::CONTRACT
        ))
    } else {
        Ok(())
    }
}

/// The failure line one call composes from its exit code and its stderr.
pub(super) fn exit_line(call: &str, code: i32, stderr: &str) -> String {
    match first_line(stderr) {
        Some(line) => {
            let rest = line.strip_prefix("bots: ").unwrap_or(line.as_str());
            format!("bots: {call} exited {code}: {rest}")
        }
        None => format!("bots: {call} exited {code}"),
    }
}

/// Runs a helper outside the bots CLI, such as a clipboard tool or a link opener, with `input` on
/// its stdin when given, and waits for it. The error names the program: not found, or the exit it
/// ended with.
pub fn run_helper(program: &str, args: &[String], input: Option<&str>) -> Result<(), String> {
    let mut command = Command::new(program);
    command
        .args(args)
        .stdin(if input.is_some() {
            Stdio::piped()
        } else {
            Stdio::null()
        })
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    let mut child = command.spawn().map_err(|error| match error.kind() {
        std::io::ErrorKind::NotFound => format!("{program} not found"),
        _ => format!("{program} did not start"),
    })?;
    if let (Some(text), Some(mut stdin)) = (input, child.stdin.take()) {
        let _ = stdin.write_all(text.as_bytes());
    }
    let status = child
        .wait()
        .map_err(|_| format!("{program} did not finish"))?;
    match status.code() {
        Some(0) => Ok(()),
        Some(code) => Err(format!("{program} exited {code}")),
        None => Err(format!("{program} was stopped")),
    }
}

/// The first line of a stderr stream, when it holds one.
pub fn first_line(stderr: &str) -> Option<String> {
    stderr
        .lines()
        .map(str::trim)
        .find(|line| !line.is_empty())
        .map(str::to_string)
}

/// The refusal name a stderr line carries, when it names one.
pub fn refusal_name(line: &str) -> Option<String> {
    let rest = line.strip_prefix("bots: ")?;
    let name = match rest.find(':') {
        Some(index) => &rest[..index],
        None => rest,
    }
    .trim();
    let parts: Vec<&str> = name.split('-').collect();
    if parts.len() < 2 {
        return None;
    }
    let shaped = parts.iter().all(|part| {
        !part.is_empty()
            && part
                .chars()
                .all(|character| character.is_ascii_lowercase() || character.is_ascii_digit())
    });
    if shaped {
        Some(name.to_string())
    } else {
        None
    }
}
