// ───────────────────────────────────────────────────────────────────
// MODULE: Pointer
// ───────────────────────────────────────────────────────────────────

//! The words on the screen that work as buttons, and what the mouse does with them now.
//!
//! A button is armed by the press and acts on the release over the same button, so a slip can be
//! taken back by moving off it before letting go.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::ItemId;
use crate::keys::Key;

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// One button on the screen, named by what it does and never by where it stands.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Button {
    /// Chooses the answer with this number and sends nothing.
    Answer(ItemId, usize),
    /// Opens the tab with this index of a batch card and sends nothing.
    Tab(ItemId, usize),
    /// Sends the chosen answer.
    Send(ItemId),
    /// Lets go of the chosen answer.
    Change(ItemId),
    /// Takes the answer to this question back.
    TakeBack(ItemId),
    /// Presses a key of the footer. The words belong to the name, because one key can stand there
    /// for `Read on` and a moment later for `Send No`.
    Footer(Key, String),
    /// Writes the unsent line that asks why the open run failed. No one key stands for it.
    AskWhy,
}

/// What the left button went down on.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Armed {
    /// The cell, column then row.
    pub cell: (u16, u16),
    /// The button under that cell, absent on any other place.
    pub button: Option<Button>,
}
