// ───────────────────────────────────────────────────────────────────
// MODULE: Permissions
// ───────────────────────────────────────────────────────────────────

//! The page of standing permissions and the page of another repository.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::cmp::Reverse;

use crate::ids::EpochMs;
use crate::model::{parse_utc, StandingGrant, WaitingElsewhere};

use super::{working_row, Remote, State};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// How long an ended permission still stands on the page.
const ENDED_SHOWN_MS: EpochMs = 24 * 60 * 60 * 1_000;

/// The most ended permissions the page lists.
const ENDED_SHOWN: usize = 5;

/// The command that opens this app, as it is typed in the folder of a repository.
pub const OPEN_COMMAND: &str = "node .skilled/bin/bots.cjs ui";

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// The page of standing permissions.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct PermissionsPage {
    /// Every permission as last read, the ended ones included.
    pub list: Remote<Vec<StandingGrant>>,
    /// The picked permission by its id, so a new read never moves the pick to another one. The
    /// first row is picked while it names none that is listed.
    pub picked: Option<String>,
    /// The permission the page asks about before it takes it back.
    pub asking: Option<String>,
    /// The permission whose end was sent and not answered yet.
    pub taking: Option<String>,
    /// What the last one taken back did, until the next key.
    pub outcome: Option<TakenBack>,
}

/// What taking a permission back came to.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum TakenBack {
    /// It is gone and the bot asks the next time.
    AsksAgain {
        /// The bot that held it.
        bot: String,
    },
    /// It is gone and the question it had just answered waits for a person.
    Reopened,
    /// It is gone, but the run it let through had started.
    AtWork {
        /// The bot that held it.
        bot: String,
    },
    /// It was not taken back.
    Failed,
    /// The command ended without an answer, so the permission may stand or be gone.
    Unknown,
}

/// The permissions in the order the page draws them.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Listed<'a> {
    /// The ones that stand, the one that ends last on top.
    pub active: Vec<&'a StandingGrant>,
    /// The ones that ended not long ago.
    pub ended: Vec<&'a StandingGrant>,
}

/// The page of a question that waits in another repository.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct ElsewherePage {
    /// The repository, by its identity. Its count and its folder are read from the status, so the
    /// page never shows an old one.
    pub identity: String,
    /// The home folder, which the page draws as `~`.
    pub home: Option<String>,
}

/// What is known about the folder of another repository.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Folder<'a> {
    /// Its absolute path.
    Known(&'a str),
    /// Nothing says where it is.
    Unknown,
    /// Its name holds a character that would act in a terminal when it is pasted.
    Unsafe,
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Whether a permission still stands. The clock counts too, so one that ran out since the last
/// read never reads as active. One whose end cannot be read counts as standing, so it is never
/// left out of sight.
pub fn is_active(grant: &StandingGrant, now: EpochMs) -> bool {
    grant.ended_because.is_none()
        && grant.state.as_deref() != Some("ended")
        && parse_utc(&grant.expires_at).is_none_or(|end| end > now)
}

/// Whether a permission is the pass that skips every question.
pub fn is_pass(grant: &StandingGrant) -> bool {
    grant.kind == "bypass"
}

impl TakenBack {
    /// What the page says about it.
    pub fn lines(&self) -> Vec<String> {
        match self {
            TakenBack::AsksAgain { bot } => {
                vec![format!("Taken back. {bot} asks again next time.")]
            }
            TakenBack::Reopened => vec!["Taken back. 1 question is open again.".to_string()],
            TakenBack::AtWork { bot } => vec![
                format!("Taken back. {bot} is already at work on it."),
                "/ stop ends the run.".to_string(),
            ],
            TakenBack::Failed => vec![
                "It could not be taken back.".to_string(),
                "The list is read again.".to_string(),
            ],
            TakenBack::Unknown => vec![
                "No answer came. It may be taken back.".to_string(),
                "The list is read again.".to_string(),
            ],
        }
    }
}

impl PermissionsPage {
    /// The permissions in their order.
    ///
    /// The runtime does not say when a permission was taken back, only when it would have run
    /// out. An ended one leaves the page a day after that, which is never too early.
    pub fn listed(&self, now: EpochMs) -> Listed<'_> {
        let end = |grant: &StandingGrant| parse_utc(&grant.expires_at).unwrap_or(EpochMs::MIN);
        let (mut active, mut ended): (Vec<&StandingGrant>, Vec<&StandingGrant>) = self
            .list
            .rows
            .iter()
            .partition(|grant| is_active(grant, now));
        ended.retain(|grant| end(grant) >= now.saturating_sub(ENDED_SHOWN_MS));
        // The id is the last key, so two that end together never swap between two reads.
        active.sort_by_key(|grant| (Reverse(end(grant)), grant.grant_id.as_str()));
        ended.sort_by_key(|grant| (Reverse(end(grant)), grant.grant_id.as_str()));
        ended.truncate(ENDED_SHOWN);
        Listed { active, ended }
    }

    /// The row the keys act on.
    pub fn picked(&self, now: EpochMs) -> Option<&StandingGrant> {
        let listed = self.listed(now);
        listed.get(listed.position(self.picked.as_deref()))
    }
}

impl<'a> Listed<'a> {
    /// How many rows can be picked.
    pub fn len(&self) -> usize {
        self.active.len() + self.ended.len()
    }

    /// Whether there is none.
    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// The permission in one row.
    pub fn get(&self, at: usize) -> Option<&'a StandingGrant> {
        self.active.iter().chain(&self.ended).nth(at).copied()
    }

    /// The row of a permission, the first one when it is not listed.
    pub fn position(&self, id: Option<&str>) -> usize {
        self.active
            .iter()
            .chain(&self.ended)
            .position(|grant| Some(grant.grant_id.as_str()) == id)
            .unwrap_or(0)
    }
}

/// Whether a bot is at work on what a permission just let through.
///
/// A bot has one run at a time. So when the run that asked is the last one that ended, the one at
/// work now is the one that got the yes.
pub fn at_work_on(state: &State, grant: &StandingGrant) -> bool {
    let Some(asked) = grant.last_run_id.as_deref() else {
        return false;
    };
    let last = state
        .status
        .rows
        .rows
        .iter()
        .find(|row| row.kind == "bot" && row.bot_id == grant.bot_id)
        .and_then(|row| row.last_run.as_ref())
        .and_then(|run| run.run_id.as_deref());
    let now = working_row(state, &grant.bot_id).and_then(|row| row.run_id.as_deref());
    last == Some(asked) && now.is_some_and(|now| now > asked)
}

/// The repository the page is about, absent once nothing waits there.
pub fn waiting_there<'a>(state: &'a State, page: &ElsewherePage) -> Option<&'a WaitingElsewhere> {
    let checkout = state.status.rows.checkout.as_ref()?;
    checkout
        .waiting_elsewhere
        .iter()
        .find(|other| other.identity == page.identity && other.waiting > 0)
}

/// The folder to answer in, as far as it is known and safe to copy.
pub fn folder(other: &WaitingElsewhere) -> Folder<'_> {
    match other.checkout.as_deref() {
        // A path that is not absolute would lead somewhere else from another folder.
        Some(path) if !path.starts_with('/') => Folder::Unknown,
        Some(path) if path.chars().any(char::is_control) => Folder::Unsafe,
        Some(path) => Folder::Known(path),
        None => Folder::Unknown,
    }
}

/// The commands `c` copies, absent when a folder name could run something by itself.
pub fn commands(other: &WaitingElsewhere) -> Option<String> {
    match folder(other) {
        // Inside single quotes a shell reads nothing but the quote itself.
        Folder::Known(path) => Some(format!(
            "cd '{}'\n{OPEN_COMMAND}",
            path.replace('\'', r"'\''")
        )),
        Folder::Unknown => Some(OPEN_COMMAND.to_string()),
        Folder::Unsafe => None,
    }
}
