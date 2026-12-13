// ───────────────────────────────────────────────────────────────────
// MODULE: Empty States
// ───────────────────────────────────────────────────────────────────

//! The notes the page draws while its conversation holds nothing to show.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::Line;

use crate::style::look::Look;
use crate::text::{clip, printable};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The line the chat pane draws under a failed read, so the reader knows why the list is empty.
pub const CHAT_ERROR_NOTE: &str = "  No messages yet. The last read failed.";

/// The line the chat pane draws when the status read lists no bot.
pub const CHAT_NO_BOTS: &str = "  No bots installed.";

/// The line the chat pane draws when a bot is installed and none is chosen.
pub const CHAT_NO_BOT: &str = "  No bot chosen. Press Tab and pick one in the bots list.";

/// The line the chat pane draws when the conversation holds no message.
pub const CHAT_EMPTY_NOTE: &str = "  No messages yet.";

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// One note line, cut to the width it draws in and drawn in the note role, so every pane that says
/// a note says it the way the sheet asks.
pub fn note_line(look: &Look, text: &str, width: usize) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    Line::styled(clip(text, width, ellipsis), look.role(|roles| roles.note))
}

/// The two lines the chat pane draws when the conversation holds no message: what the pane holds
/// and how to send the first line.
pub fn chat_empty_lines(look: &Look, bot: &str, width: usize) -> Vec<Line<'static>> {
    let send = format!(
        "  Press Enter, type a line and press Enter to send it to {}.",
        printable(bot)
    );
    vec![
        note_line(look, CHAT_EMPTY_NOTE, width),
        note_line(look, &send, width),
    ]
}
