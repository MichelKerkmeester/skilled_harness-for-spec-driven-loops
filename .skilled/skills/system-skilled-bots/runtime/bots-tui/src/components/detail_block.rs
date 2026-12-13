// ───────────────────────────────────────────────────────────────────
// MODULE: Detail Block
// ───────────────────────────────────────────────────────────────────

//! The shown conversation's fields, docked under the page: the conversation, its newest reply and
//! what it holds, and the waiting predicate a needs-you mark reads.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::Line;

use crate::ids::BotId;
use crate::model::{InboxItem, Role};
use crate::state::{
    bot_name_with_id, chat_bots, chat_unanswered, shown_title, waiting, ChatMode, PaneState, State,
};
use crate::style::look::Look;
use crate::text::age::clock;
use crate::text::{clip, printable};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Whether an item still waits for an answer, so its row draws the needs-you mark.
///
/// It reads the one waiting predicate the counts read, so an answer already out stops marking the
/// row on the same draw that drops it from the counts.
pub fn is_open(state: &State, item: &InboxItem) -> bool {
    waiting(state, item)
}

/// One detail line: a fixed key padded to the label column, then the sanitized value.
fn field(key: &str, value: &str, label: usize) -> String {
    format!("{key:<label$} {}", printable(value))
}

/// One chat detail line, cut to the detail column's width.
fn chat_detail_line(key: &str, value: &str, width: usize, look: &Look) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let text = field(key, value, look.spacing().chat_detail_label);
    Line::from(clip(&text, width, ellipsis))
}

/// The conversation file a bot's messages are stored in.
fn chat_file(bot: &BotId) -> String {
    format!("conversations/{}.jsonl", bot.0)
}

/// The item id inside the first `(item ...)` of a parked message's text.
fn item_id(text: &str) -> Option<String> {
    let rest = text.split_once("(item ")?.1;
    Some(rest.split_once(')')?.0.to_string())
}

/// The secret's name inside the first `[redacted: ...]` of a message's text.
fn redacted_name(text: &str) -> Option<String> {
    let rest = text.split_once("[redacted: ")?.1;
    Some(rest.split_once(']')?.0.to_string())
}

/// The chat pane's detail column: the conversation, its newest reply and what it holds.
pub fn chat_detail(
    state: &State,
    bot: Option<&BotId>,
    pane: PaneState,
    width: usize,
    look: &Look,
) -> Vec<Line<'static>> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let messages = &state.chat.rows.messages;
    let mut lines = vec![Line::from(clip("Detail", width, ellipsis)), Line::from("")];
    if state.chat_view.mode == ChatMode::Picking {
        let bots = chat_bots(state);
        let selected = state
            .chat_view
            .picker_selected
            .as_ref()
            .filter(|selected| bots.contains(*selected));
        if let Some(selected) = selected {
            let name = bot_name_with_id(state, &selected.0);
            lines.push(chat_detail_line("bot", &name, width, look));
            lines.push(chat_detail_line("conversation", &selected.0, width, look));
            // The count belongs to the chosen conversation, so it is drawn only for that row.
            if Some(selected) == bot && state.chat.last_ok_at.is_some() {
                lines.push(chat_detail_line(
                    "messages",
                    &messages.len().to_string(),
                    width,
                    look,
                ));
            }
        }
        return lines;
    }
    let Some(bot) = bot else {
        return lines;
    };
    lines.push(chat_detail_line("conversation", &bot.0, width, look));
    // The title leads with what the conversation is about, and the bot keeps its id beside its
    // alias, so the fields always name the id the CLI takes.
    if let Some(title) = shown_title(state) {
        lines.push(chat_detail_line("title", &title, width, look));
    }
    let name = bot_name_with_id(state, &bot.0);
    lines.push(chat_detail_line("default bot", &name, width, look));
    // The raw line a failed read came with stays here, since the status row says it in words.
    if let Some(error) = state
        .chat
        .error
        .as_deref()
        .and_then(|line| line.lines().next())
    {
        lines.push(chat_detail_line("error", error, width, look));
    }
    if matches!(pane, PaneState::Loading | PaneState::Error) {
        return lines;
    }
    lines.push(chat_detail_line(
        "messages",
        &messages.len().to_string(),
        width,
        look,
    ));
    let file = chat_file(bot);
    if state.chat_view.sending_to_chosen().is_some() {
        let since = messages.iter().rfind(|message| message.role == Role::Human);
        let value = match since {
            Some(message) => format!("to {}, since {}", bot.0, clock(&message.at)),
            None => format!("to {}", bot.0),
        };
        lines.push(chat_detail_line("sending", &value, width, look));
        lines.push(chat_detail_line("file", &file, width, look));
        return lines;
    }
    if messages
        .last()
        .is_some_and(|message| message.role == Role::Human)
    {
        let unanswered: Vec<usize> = (0..messages.len())
            .filter(|index| chat_unanswered(state, *index))
            .collect();
        let newest = unanswered.last().and_then(|index| messages.get(*index));
        let value = match newest {
            Some(message) => format!(
                "{}, {} {separator} {}",
                unanswered.len(),
                message.by,
                clock(&message.at)
            ),
            None => unanswered.len().to_string(),
        };
        lines.push(chat_detail_line("unanswered", &value, width, look));
        lines.push(chat_detail_line("file", &file, width, look));
        return lines;
    }
    if let Some(reply) = messages
        .iter()
        .rev()
        .find(|message| message.role == Role::Bot)
    {
        let name = crate::state::bot_name(state, &reply.bot_id);
        let mut value = format!("{name} {separator} {}", clock(&reply.at));
        if reply.text.starts_with("needs you: ") {
            value.push_str(&format!(" {separator} needs you"));
        } else if reply.text.starts_with("failed: ") {
            value.push_str(&format!(" {separator} failed"));
        }
        lines.push(chat_detail_line("last reply", &value, width, look));
        if let Some(run_id) = reply.run_id.as_deref() {
            lines.push(chat_detail_line("run", run_id, width, look));
        }
        if reply.text.starts_with("needs you: ") {
            if let Some(item) = item_id(&reply.text) {
                lines.push(chat_detail_line("item", &item, width, look));
            }
            let answer = format!("the card, {}", crate::keys::next_waiting_key());
            lines.push(chat_detail_line("answer in", &answer, width, look));
        } else if let Some(reason) = reply.text.strip_prefix("failed: ") {
            let first = reason.lines().next().unwrap_or_default();
            lines.push(chat_detail_line("reason", first, width, look));
        } else if let Some(name) = redacted_name(&reply.text) {
            lines.push(chat_detail_line("redacted", &name, width, look));
        } else {
            lines.push(chat_detail_line("file", &file, width, look));
        }
        return lines;
    }
    lines.push(chat_detail_line("file", &file, width, look));
    lines
}
