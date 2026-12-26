// ───────────────────────────────────────────────────────────────────
// MODULE: Context
// ───────────────────────────────────────────────────────────────────

//! The key contexts the screen is in, the conditions a key row reads, the exit hint and the
//! checkout's branch the chat's status line names.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::path::Path;

use unicode_width::UnicodeWidthStr;

use crate::ids::EpochMs;
use crate::keys::{Cond, Context, ExitKey};

use super::{chat_held, ChatMode, Phase, State};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// The exit hint: the key that drew it and the tick time it was drawn at.
#[derive(Clone, Debug, PartialEq)]
pub struct ExitHint {
    /// The key that drew the hint.
    pub key: ExitKey,
    /// The tick time the press landed at, the clock the hint ages by.
    pub at: EpochMs,
}

/// How long the exit hint stands, counted from the tick before the press, so the hint stands one to
/// two seconds whatever the tick interval.
pub const EXIT_HINT_MS: EpochMs = 2_000;

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The exit hint at a row width, naming an unsent chat draft.
///
/// A draft set aside with Ctrl+S is lost on exit as the composer's is, so it counts as unsent too.
pub fn exit_hint_text(state: &State, width: usize) -> Option<String> {
    let hint = state.exit_hint.as_ref()?;
    let key = hint.key.name();
    // A queued line waits on a send the quit abandons, so the hint says it goes nowhere.
    if state.chat_view.queued.is_some() {
        let long = format!("Second {key} quits · the queued line is not sent");
        if UnicodeWidthStr::width(long.as_str()) <= width {
            return Some(long);
        }
        return Some(format!("{key} again drops queued"));
    }
    let unsent =
        !state.chat_view.draft.trim().is_empty() || !state.chat_view.stash.trim().is_empty();
    match &state.chat_view.bot {
        Some(bot) if unsent => {
            let long = format!("Second {key} quits and drops the unsent draft to {}", bot.0);
            if UnicodeWidthStr::width(long.as_str()) <= width {
                Some(long)
            } else {
                Some(format!("{key} again drops draft"))
            }
        }
        _ => Some(format!("Second {key} quits")),
    }
}

/// The context stack the key map resolves against.
pub fn context_stack(state: &State) -> Vec<Context> {
    stack_with(state, state.palette.is_some())
}

/// The context stack, counting the palette and the help panel as open or closed.
pub(super) fn stack_of(state: &State, palette_open: bool, help_open: bool) -> Vec<Context> {
    if state.too_small() {
        return vec![Context::TooSmall];
    }
    // The card takes the keys the way the prompt on the page's card does.
    if state.card.is_some() {
        return vec![Context::Card, Context::Overlay];
    }
    // The prompt on the page's card stands in front of the card's own rows, so Tab and Ctrl+P
    // reach the card while every answer key reaches the prompt.
    if state.overlay.is_some() && state.overlay_view.on_card {
        return vec![Context::Card, Context::Overlay];
    }
    if state.overlay.is_some() {
        return vec![Context::Overlay];
    }
    if palette_open {
        return vec![Context::Palette];
    }
    if help_open {
        return vec![Context::Help];
    }
    if state.health.is_some() {
        return vec![Context::Health];
    }
    if state.live.is_some() {
        return vec![Context::Live];
    }
    // The steps of a permission's last use stand over its page, so they are asked first.
    if state.permissions.is_some() {
        return vec![Context::Permissions];
    }
    if state.elsewhere.is_some() {
        return vec![Context::Elsewhere];
    }
    if detail_open(state) {
        return vec![Context::Detail];
    }
    // The list is a layer over the page, so while it is open it holds the keys whatever
    // the page underneath is doing: the message box takes no key, and the page's mode
    // keeps its value until the list closes and the mode match runs again.
    if state.list_open {
        return vec![Context::Panel, Context::Main];
    }
    match state.chat_view.mode {
        ChatMode::Typing => vec![Context::Composer],
        ChatMode::Main if state.zone == super::Zone::Panel => vec![Context::Panel, Context::Main],
        ChatMode::Main => vec![Context::Page, Context::Main],
    }
}

/// The context stack, counting the palette as open or closed.
pub(super) fn stack_with(state: &State, palette_open: bool) -> Vec<Context> {
    stack_of(state, palette_open, state.help.is_some())
}

/// The context stack the help panel lists, the one it was opened from, with its own context left out.
pub(super) fn help_stack(state: &State) -> Vec<Context> {
    stack_of(state, false, false)
}

/// The facts a row's conditions read.
pub fn cond(state: &State) -> Cond {
    cond_with(state, state.palette.is_some())
}

/// The facts a row's conditions read, counting the palette as open or closed.
pub(super) fn cond_with(state: &State, palette_open: bool) -> Cond {
    let overlay = state.overlay.as_ref();
    // The chat pane's own modes count only while no overlay and no palette hold the keys.
    let chat = state.overlay.is_none() && !palette_open;
    Cond {
        typing: overlay.is_some_and(|open| open.phase == Phase::Typing)
            || (chat && state.chat_view.mode == ChatMode::Typing),
        sending: overlay.is_some_and(|open| open.phase == Phase::Sending)
            || (chat && state.chat_view.sending.is_some()),
        empty_draft: state.chat_view.draft.is_empty(),
        held: chat_held(state).is_some(),
        queued: state.chat_view.queued.is_some(),
        failed_run: super::menu_bot(state).is_some() && super::failed_draft(state).is_some(),
        // A filter narrows the list, so it comes off only where the list is in sight: while the
        // layer is open. A closed list hides its filter, and `Esc` opens the list first.
        filtered: state.panel_filter.is_some() && state.list_shown(),
        bot_shown: super::menu_bot(state).is_some(),
        tabs_many: super::tab_order(state).len() > 1,
        tab_open: !super::tab_order(state).is_empty(),
        run_open: state.run_sheet(),
        batch: state.card.as_ref().is_some_and(|card| card.is_batch()),
        at_work: chat && at_work(state),
        word_start: chat
            && state.chat_view.mode == ChatMode::Typing
            && (state.chat_view.caret == 0
                || state
                    .chat_view
                    .draft
                    .chars()
                    .nth(state.chat_view.caret - 1)
                    .is_some_and(char::is_whitespace)),
        after_backslash: chat
            && state.chat_view.mode == ChatMode::Typing
            && state.chat_view.caret > 0
            && state.chat_view.draft.chars().nth(state.chat_view.caret - 1) == Some('\\'),
        confirming: palette_open
            && state
                .palette
                .as_ref()
                .is_some_and(super::Palette::confirming),
    }
}

/// Whether the run `Ctrl+C` would ask about is at work: the one the steps view shows, else the shown
/// bot's, a message of the operator's that is still out included.
fn at_work(state: &State) -> bool {
    if state.live.is_some() {
        // A read that broke says nothing about the run, which may go on.
        return !state.live_over();
    }
    super::shown_bot(state).is_some_and(|bot| {
        super::bot_working(state, bot)
            || state
                .chat_view
                .sending
                .as_ref()
                .is_some_and(|sending| sending.bot.0 == bot)
    })
}

/// Whether the conversation's docked fields are what draws, so their keys hold.
pub(crate) fn detail_open(state: &State) -> bool {
    chat_fields_open(state)
}

/// Whether the shown conversation's fields are open in their docked panel.
pub fn chat_fields_open(state: &State) -> bool {
    state.chat_detail
}

/// How long the branch read waits for git before it gives up and draws no branch, short because a
/// local `rev-parse` answers in a few milliseconds and a hung one must not hold a read cycle.
const BRANCH_READ_MS: u64 = 500;

/// How often the branch read looks at whether git has finished.
const BRANCH_POLL_MS: u64 = 5;

/// The branch the checkout has out, read with `git rev-parse --abbrev-ref HEAD` in the checkout.
///
/// The argv is fixed and no shell runs, so no part of the path or the branch is ever parsed as a
/// command. A folder with no `.git` is not read at all. A git that is missing, fails, prints
/// nothing, names a detached head or outlives the short wait gives no branch, so the status line
/// drops the branch and draws no error. The read starts a process, so it runs on the read worker
/// once per read cycle and never while a frame draws.
pub fn read_branch(checkout: &Path) -> Option<String> {
    use std::process::{Command, Stdio};
    use std::time::{Duration, Instant};

    if !checkout.join(".git").exists() {
        return None;
    }
    let mut child = Command::new("git")
        .args(["rev-parse", "--abbrev-ref", "HEAD"])
        .current_dir(checkout)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .ok()?;
    let deadline = Instant::now() + Duration::from_millis(BRANCH_READ_MS);
    loop {
        match child.try_wait() {
            Ok(Some(_)) => break,
            Ok(None) if Instant::now() < deadline => {
                std::thread::sleep(Duration::from_millis(BRANCH_POLL_MS));
            }
            // A git that outlives the wait, or one whose state cannot be read, is stopped and
            // reaped, so no process is left behind.
            _ => {
                let _ = child.kill();
                let _ = child.wait();
                return None;
            }
        }
    }
    let output = child.wait_with_output().ok()?;
    if !output.status.success() {
        return None;
    }
    let name = String::from_utf8(output.stdout).ok()?;
    let name = name.trim();
    // `rev-parse` names a detached head `HEAD`, which is no branch.
    (!name.is_empty() && name != "HEAD").then(|| name.to_string())
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use std::path::PathBuf;
    use std::process::Command;

    /// A fresh folder under the system's temporary folder, named for one case so two cases never
    /// share one.
    fn folder(case: &str) -> PathBuf {
        let path = std::env::temp_dir().join(format!("bots-ui-{case}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&path);
        std::fs::create_dir_all(&path).expect("the case folder is made");
        path
    }

    /// Runs one git command in a folder with a fixed identity, so the case needs no git config.
    fn git(path: &Path, args: &[&str]) -> bool {
        Command::new("git")
            .args([
                "-c",
                "user.name=bots",
                "-c",
                "user.email=bots@example.invalid",
            ])
            .args(args)
            .current_dir(path)
            .output()
            .is_ok_and(|output| output.status.success())
    }

    /// A checkout with a branch out names it, a detached head names none, and a folder with no
    /// `.git` names none without running git at all.
    #[test]
    fn the_branch_is_read_only_where_a_branch_is_out() {
        let bare = folder("no-git");
        assert_eq!(read_branch(&bare), None, "a folder with no .git");
        let _ = std::fs::remove_dir_all(&bare);

        let repo = folder("branch");
        // A machine with no git has nothing to read, and the read then draws no branch, which the
        // folder case above already holds.
        if !git(&repo, &["init", "-q", "-b", "trunk"]) {
            let _ = std::fs::remove_dir_all(&repo);
            return;
        }
        assert!(git(&repo, &["commit", "-q", "--allow-empty", "-m", "one"]));
        assert_eq!(read_branch(&repo), Some("trunk".to_string()));
        assert!(git(&repo, &["checkout", "-q", "--detach"]));
        assert_eq!(read_branch(&repo), None, "a detached head");
        let _ = std::fs::remove_dir_all(&repo);
    }
}
