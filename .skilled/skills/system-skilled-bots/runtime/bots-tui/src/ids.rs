// ───────────────────────────────────────────────────────────────────
// MODULE: Shared Names
// ───────────────────────────────────────────────────────────────────

//! The names every module shares: ids, the epoch clock and the surfaces. It imports nothing from the crate.

// ───────────────────────────────────────────────────────────────────
// 1. TYPES
// ───────────────────────────────────────────────────────────────────

/// Milliseconds since the Unix epoch, UTC.
pub type EpochMs = i64;

/// An inbox item's id, the selection key and the only target an answer carries.
#[derive(Clone, Debug, Default, PartialEq, Eq, Hash, PartialOrd, Ord, serde::Deserialize)]
#[serde(transparent)]
pub struct ItemId(pub String);

/// A routine's bot id, the selection key inside one checkout.
#[derive(Clone, Debug, Default, PartialEq, Eq, Hash, PartialOrd, Ord, serde::Deserialize)]
#[serde(transparent)]
pub struct BotId(pub String);

/// One per read verb, the unit a fetch and its generation belong to.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum Surface {
    /// The `status --json` read.
    Status,
    /// The `activity --json` read.
    Activity,
    /// The `inbox --json` read.
    Inbox,
    /// The `routines --json` read.
    Routines,
    /// The `chat --transcript --json` read of the chosen bot's conversation.
    Chat,
    /// The `list --json` read: every bot once, in the group of its most urgent state.
    Board,
}
