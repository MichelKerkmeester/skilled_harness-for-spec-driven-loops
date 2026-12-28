// ───────────────────────────────────────────────────────────────────
// MODULE: Program And Argv
// ───────────────────────────────────────────────────────────────────

//! Program and the argv of every verb.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::path::{Path, PathBuf};
use std::time::Duration;

use crate::ids::{BotId, ItemId, Surface};
use crate::state::{AnswerCall, PageReads, Scope, Verb};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// The program and the arguments every call starts with.
#[derive(Clone, Debug, PartialEq)]
pub struct Program {
    /// The program to run.
    pub program: PathBuf,
    /// The arguments that come before the verb.
    pub leading: Vec<String>,
    /// The checkout passed as `--repo` on every call.
    pub repo: PathBuf,
    /// How long a read may run.
    pub read_timeout: Duration,
    /// How long a write may run.
    pub answer_timeout: Duration,
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

impl Program {
    /// The production program, the bots CLI inside the skilled tree.
    pub fn production(skilled_tree: &Path, repo: &Path) -> Program {
        Program {
            program: PathBuf::from("node"),
            leading: vec![skilled_tree
                .join(".skilled/bin/bots.cjs")
                .to_string_lossy()
                .into_owned()],
            repo: repo.to_path_buf(),
            read_timeout: Duration::from_secs(10),
            answer_timeout: Duration::from_secs(30),
        }
    }

    /// The argv of one read.
    pub fn read_argv(&self, surface: Surface) -> Vec<String> {
        let mut argv = self.leading.clone();
        argv.push(verb(surface).to_string());
        argv.push("--json".to_string());
        argv.push("--repo".to_string());
        argv.push(self.repo.to_string_lossy().into_owned());
        argv
    }

    /// The argv of the merged read of a refresh: the inbox with the named reads beside it. The page
    /// names its bot, and its conversation only when the chat is among the reads.
    pub fn refresh_argv(&self, names: &str, page: Option<&PageReads>, chat: bool) -> Vec<String> {
        let mut argv = self.leading.clone();
        argv.push("inbox".to_string());
        argv.push("--json".to_string());
        argv.push("--with".to_string());
        argv.push(names.to_string());
        if let Some(page) = page {
            argv.push("--bot".to_string());
            argv.push(page.bot.0.clone());
            if let Some(conversation) = page.conversation.as_ref().filter(|_| chat) {
                argv.push("--conversation".to_string());
                argv.push(conversation.clone());
            }
        }
        argv.push("--repo".to_string());
        argv.push(self.repo.to_string_lossy().into_owned());
        argv
    }

    /// The argv of one write.
    pub fn answer_argv(&self, id: &ItemId, text: &str, scope: Scope) -> Vec<String> {
        self.answer_call_argv(&AnswerCall {
            id: id.clone(),
            text: text.to_string(),
            answers: Vec::new(),
            scope: Some(scope),
            hold: None,
            target: None,
            shown: None,
        })
    }

    /// The argv of one answer with what it is bound to. The `--` ends the options, so an id or a
    /// text that starts with a dash is never read as a flag.
    pub fn answer_call_argv(&self, call: &AnswerCall) -> Vec<String> {
        let mut argv = self.leading.clone();
        argv.push("answer".to_string());
        if let Some(scope) = call.scope {
            argv.push("--scope".to_string());
            argv.push(scope_word(scope).to_string());
            // A standing grant and a bypass always name their length, because the runtime refuses
            // one that does not.
            if let Scope::Always(hours) | Scope::Bypass(hours) = scope {
                argv.push("--expires".to_string());
                argv.push(hours.to_string());
            }
        }
        if let Some(target) = &call.target {
            argv.push("--target".to_string());
            argv.push(target.clone());
        }
        if let Some(seconds) = call.hold {
            argv.push("--hold".to_string());
            // The runtime refuses a longer wait, which would lose the answer.
            argv.push(seconds.min(60).to_string());
        }
        if let Some(digest) = &call.shown {
            argv.push("--shown".to_string());
            argv.push(digest.clone());
        }
        // A batch answer carries its whole set as one JSON value and no positional text, so
        // the runtime can never read one text for several questions.
        let batch = !call.answers.is_empty();
        if batch {
            argv.push("--answers".to_string());
            argv.push(serde_json::to_string(&call.answers).unwrap_or_else(|_| "[]".to_string()));
        }
        argv.push("--repo".to_string());
        argv.push(self.repo.to_string_lossy().into_owned());
        argv.push("--".to_string());
        argv.push(call.id.0.clone());
        if !batch {
            argv.push(call.text.clone());
        }
        argv
    }

    /// The argv that takes the answer of one item back.
    pub fn take_back_argv(&self, id: &ItemId) -> Vec<String> {
        let mut argv = self.leading.clone();
        argv.push("answer".to_string());
        argv.push("--take-back".to_string());
        argv.push("--repo".to_string());
        argv.push(self.repo.to_string_lossy().into_owned());
        argv.push("--".to_string());
        argv.push(id.0.clone());
        argv
    }

    /// The argv of one operator verb. The `--` ends the options, so a bot id is never read as a flag.
    pub fn verb_argv(&self, verb: Verb, bot: &BotId) -> Vec<String> {
        let mut argv = self.leading.clone();
        argv.push(verb.word().to_string());
        argv.push("--repo".to_string());
        argv.push(self.repo.to_string_lossy().into_owned());
        argv.push("--".to_string());
        argv.push(bot.0.clone());
        argv
    }

    /// The argv of the board read, every bot of the checkout once.
    pub fn list_argv(&self) -> Vec<String> {
        let mut argv = self.leading.clone();
        argv.push("list".to_string());
        argv.push("--json".to_string());
        argv.push("--repo".to_string());
        argv.push(self.repo.to_string_lossy().into_owned());
        argv
    }

    /// The argv of one bot's timeline read, with the answered questions when asked. The `--` ends
    /// the options, so a bot id is never read as a flag.
    pub fn show_argv(&self, bot: &BotId, answered: bool) -> Vec<String> {
        let mut argv = self.leading.clone();
        argv.push("show".to_string());
        argv.push("--json".to_string());
        if answered {
            argv.push("--answered".to_string());
        }
        argv.push("--repo".to_string());
        argv.push(self.repo.to_string_lossy().into_owned());
        argv.push("--".to_string());
        argv.push(bot.0.clone());
        argv
    }

    /// The argv of the read that follows a run's steps, from the start or from the record after
    /// `after`. Without a run it follows the newest one. The `--` ends the options, so a bot id is
    /// never read as a flag.
    pub fn follow_argv(&self, bot: &BotId, run: Option<&str>, after: u64) -> Vec<String> {
        let mut argv = self.leading.clone();
        argv.push("show".to_string());
        argv.push("--follow".to_string());
        argv.push("--jsonl".to_string());
        if let Some(run) = run {
            argv.push("--run".to_string());
            argv.push(run.to_string());
        }
        if after > 0 {
            argv.push("--after".to_string());
            argv.push(after.to_string());
        }
        argv.push("--repo".to_string());
        argv.push(self.repo.to_string_lossy().into_owned());
        argv.push("--".to_string());
        argv.push(bot.0.clone());
        argv
    }

    /// The argv of the live grants read.
    pub fn grants_list_argv(&self) -> Vec<String> {
        let mut argv = self.leading.clone();
        argv.push("grants".to_string());
        argv.push("list".to_string());
        argv.push("--json".to_string());
        argv.push("--repo".to_string());
        argv.push(self.repo.to_string_lossy().into_owned());
        argv
    }

    /// The argv of the read of every permission, the ended ones included.
    pub fn permissions_list_argv(&self) -> Vec<String> {
        let mut argv = self.leading.clone();
        argv.push("grants".to_string());
        argv.push("list".to_string());
        argv.push("--all".to_string());
        argv.push("--json".to_string());
        argv.push("--repo".to_string());
        argv.push(self.repo.to_string_lossy().into_owned());
        argv
    }

    /// The argv of a revoke that prints which question opened again.
    pub fn permission_revoke_argv(&self, grant_id: &str) -> Vec<String> {
        let mut argv = self.leading.clone();
        argv.push("grants".to_string());
        argv.push("revoke".to_string());
        argv.push("--json".to_string());
        argv.push("--repo".to_string());
        argv.push(self.repo.to_string_lossy().into_owned());
        argv.push("--".to_string());
        argv.push(grant_id.to_string());
        argv
    }

    /// The argv of one grant revoke. The `--` ends the options, so a grant id is never read as a
    /// flag.
    pub fn grant_revoke_argv(&self, grant_id: &str) -> Vec<String> {
        let mut argv = self.leading.clone();
        argv.push("grants".to_string());
        argv.push("revoke".to_string());
        argv.push("--repo".to_string());
        argv.push(self.repo.to_string_lossy().into_owned());
        argv.push("--".to_string());
        argv.push(grant_id.to_string());
        argv
    }

    /// The argv of one run's detail read. The `--` ends the options, so a run id is never read as
    /// a flag.
    pub fn run_show_argv(&self, run_id: &str) -> Vec<String> {
        let mut argv = self.leading.clone();
        argv.push("runs".to_string());
        argv.push("show".to_string());
        argv.push("--json".to_string());
        argv.push("--repo".to_string());
        argv.push(self.repo.to_string_lossy().into_owned());
        argv.push("--".to_string());
        argv.push(run_id.to_string());
        argv
    }

    /// The argv of the chat transcript read. The `--` ends the options, so a bot id is never read as a flag.
    pub fn chat_transcript_argv(&self, bot: &BotId) -> Vec<String> {
        let mut argv = self.leading.clone();
        argv.push("chat".to_string());
        argv.push("--transcript".to_string());
        argv.push("--json".to_string());
        argv.push("--repo".to_string());
        argv.push(self.repo.to_string_lossy().into_owned());
        argv.push("--".to_string());
        argv.push(bot.0.clone());
        argv
    }

    /// The argv of a read of one named conversation of a bot. The `--` ends the options, so a bot id is never read as a flag.
    pub fn chat_transcript_in_argv(&self, bot: &BotId, conversation: &str) -> Vec<String> {
        let mut argv = self.leading.clone();
        argv.push("chat".to_string());
        argv.push("--transcript".to_string());
        argv.push("--json".to_string());
        argv.push("--conversation".to_string());
        argv.push(conversation.to_string());
        argv.push("--repo".to_string());
        argv.push(self.repo.to_string_lossy().into_owned());
        argv.push("--".to_string());
        argv.push(bot.0.clone());
        argv
    }

    /// The argv of the chat conversation list read. The `--` ends the options, so a bot id is never read as a flag.
    pub fn chat_list_argv(&self, bot: &BotId) -> Vec<String> {
        let mut argv = self.leading.clone();
        argv.push("chat".to_string());
        argv.push("--list".to_string());
        argv.push("--json".to_string());
        argv.push("--repo".to_string());
        argv.push(self.repo.to_string_lossy().into_owned());
        argv.push("--".to_string());
        argv.push(bot.0.clone());
        argv
    }

    /// The argv of one conversation rename. The `--` ends the options, so a bot id is never read as a flag.
    ///
    /// The title is one argument, so it reaches the CLI as typed and no shell ever reads it.
    pub fn chat_rename_argv(
        &self,
        bot: &BotId,
        conversation: Option<&str>,
        title: &str,
    ) -> Vec<String> {
        let mut argv = self.leading.clone();
        argv.push("chat".to_string());
        argv.push("--rename".to_string());
        argv.push(title.to_string());
        if let Some(conversation) = conversation {
            argv.push("--conversation".to_string());
            argv.push(conversation.to_string());
        }
        argv.push("--repo".to_string());
        argv.push(self.repo.to_string_lossy().into_owned());
        argv.push("--".to_string());
        argv.push(bot.0.clone());
        argv
    }

    /// The argv of one chat send. `--message -` reads the text from stdin, so the draft is never in a process table.
    pub fn chat_send_argv(&self, bot: &BotId) -> Vec<String> {
        let mut argv = self.leading.clone();
        argv.push("chat".to_string());
        argv.push("--message".to_string());
        argv.push("-".to_string());
        argv.push("--repo".to_string());
        argv.push(self.repo.to_string_lossy().into_owned());
        argv.push("--".to_string());
        argv.push(bot.0.clone());
        argv
    }

    /// The argv of one chat send to a named conversation. `--message -` reads the text from stdin, so the draft is never in a process table.
    pub fn chat_send_in_argv(&self, bot: &BotId, conversation: &str) -> Vec<String> {
        let mut argv = self.leading.clone();
        argv.push("chat".to_string());
        argv.push("--message".to_string());
        argv.push("-".to_string());
        argv.push("--conversation".to_string());
        argv.push(conversation.to_string());
        argv.push("--repo".to_string());
        argv.push(self.repo.to_string_lossy().into_owned());
        argv.push("--".to_string());
        argv.push(bot.0.clone());
        argv
    }
}

/// The verb one surface reads.
pub fn verb(surface: Surface) -> &'static str {
    match surface {
        Surface::Status => "status",
        Surface::Activity => "activity",
        Surface::Inbox => "inbox",
        Surface::Routines => "routines",
        Surface::Chat => "chat",
        Surface::Board => "list",
    }
}

/// The word `--scope` carries.
fn scope_word(scope: Scope) -> &'static str {
    match scope {
        Scope::Once => "once",
        Scope::Deny => "deny",
        Scope::Always(_) => "always",
        Scope::Bypass(_) => "bypass",
    }
}

/// One argument as a shell word, quoted only when it has to be.
///
/// A word of ASCII letters, digits and the punctuation a path or a flag carries is written
/// bare. Any other word is wrapped in single quotes, with each single quote inside it written
/// as `'\''`, so the whole line can be pasted back into a shell unchanged.
fn shell_word(argument: &str) -> String {
    let bare = !argument.is_empty()
        && argument
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || "-_./:@=+,%".contains(c));
    if bare {
        argument.to_string()
    } else {
        format!("'{}'", argument.replace('\'', r"'\''"))
    }
}

/// The command that re-runs one write, as the operator would type it.
///
/// The program's own leading arguments are dropped, so the line names the `bots` verb and its
/// arguments rather than the interpreter that runs them.
pub(super) fn rerun_command(program: &Program, argv: &[String]) -> String {
    let mut words = vec!["bots".to_string()];
    words.extend(
        argv.iter()
            .skip(program.leading.len())
            .map(|argument| shell_word(argument)),
    );
    words.join(" ")
}
