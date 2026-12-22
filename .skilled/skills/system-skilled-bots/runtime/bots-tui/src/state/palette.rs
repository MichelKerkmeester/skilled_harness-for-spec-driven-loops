// ───────────────────────────────────────────────────────────────────
// MODULE: Palette
// ───────────────────────────────────────────────────────────────────

//! The command palette's data and its entries.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::{BotId, ItemId};
use crate::keys::{self, Action, Context, KeyMatch};
use crate::model::{parse_utc, until_label, RunEntry, StandingGrant, TimelineEntry};
use crate::text::printable;

use super::attention::{waiting_items, PanelFilter};
use super::chat::chat_bots;
use super::identity::{bot_name, conversation_title};
use super::messages::Verb;
use super::{cond_with, help_stack, reason_headline, stack_of, State};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// The command menu's filter, selection and scroll.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Palette {
    /// The typed filter, matched against each entry's label.
    pub filter: String,
    /// The index into the filtered entries.
    pub selected: usize,
    /// The first visible entry.
    pub scroll: usize,
    /// The verb and bot the confirm line names, absent while the list holds the keys.
    pub confirm: Option<(Verb, BotId)>,
    /// The grant the revoke confirm line names, absent while the list holds the keys.
    pub revoke: Option<StandingGrant>,
    /// An arrow armed the first row while no entry matched at a word start.
    pub armed_by_move: bool,
    /// Why the last command refused to run, drawn in the menu until the filter changes.
    pub refusal: Option<String>,
}

/// One command the menu lists.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Command {
    /// An operator verb on the bot the page shows, sent after a confirm line.
    Verb(Verb),
    /// A key of the context the menu was opened from, named by its label, run as the key runs.
    Key(&'static str),
    /// Read another conversation of the shown bot on its page: the named one, or the bot's own
    /// when absent.
    Conversation(Option<String>),
    /// Open the health page: what each bot needs from the operator.
    Health,
    /// Open the live view: every step of the shown bot's run.
    Live,
    /// Open the settings page: how the screen was started and the flag that changes each setting.
    Settings,
    /// Keep only the bots this filter names in the bots panel.
    Filter(PanelFilter),
    /// Send the text after the named bots to each of them, one chat message per bot.
    Ask,
    /// Write the shown conversation to the shell as plain text once the screen exits.
    Print,
    /// Show the waiting item with this id on its bot's card, as the next-waiting key lands on an
    /// item, sending nothing.
    Answer(ItemId),
    /// Revoke this standing grant after a confirm line, so its bot asks again.
    Revoke(StandingGrant),
    /// Open the detail of the run with this id, one of the shown page's runs.
    RunDetail(String),
    /// Open or fold the shown page's expired questions.
    Expired,
}

/// One entry the menu draws: its command and the line beside the command's name.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct MenuEntry {
    /// The command Enter runs.
    pub command: Command,
    /// What the command does, written out.
    pub detail: String,
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

impl Command {
    /// The name the menu draws and the filter matches.
    pub fn name(&self) -> &'static str {
        match self {
            Command::Verb(verb) => verb.word(),
            Command::Key(label) => label,
            Command::Conversation(_) => "conversation",
            Command::Health => "health",
            Command::Live => "live",
            Command::Settings => "settings",
            Command::Filter(filter) => filter.word(),
            Command::Ask => "ask",
            Command::Print => "print",
            Command::Answer(_) => "answer",
            Command::Revoke(_) => "revoke",
            Command::RunDetail(_) => "run detail",
            Command::Expired => "expired",
        }
    }
}

impl Palette {
    /// Whether a confirm line holds the menu: a verb's or a revoke's.
    pub fn confirming(&self) -> bool {
        self.confirm.is_some() || self.revoke.is_some()
    }
}

/// The most runs of the shown page the menu offers to open, newest first.
const RUN_ENTRIES: usize = 10;

/// The bot the menu acts on: the bot the page shows.
pub fn menu_bot(state: &State) -> Option<BotId> {
    // An empty id names no bot, so no command can act on it.
    state.chat_view.bot.clone().filter(|bot| !bot.0.is_empty())
}

/// Whether the status read says a bot is paused, as its state word or one of its flags.
fn paused(state: &State, bot: &str) -> bool {
    state
        .status
        .rows
        .rows
        .iter()
        .find(|row| row.kind == "bot" && row.bot_id == bot)
        .is_some_and(|row| row.state == "paused" || row.flags.iter().any(|flag| flag == "paused"))
}

/// The verb the schedule line's pause key sends for a bot: resume while it is paused, else pause.
pub fn pause_verb(state: &State, bot: &str) -> Verb {
    match paused(state, bot) {
        true => Verb::Resume,
        false => Verb::Pause,
    }
}

/// One entry per conversation of the shown bot the page does not show: the bot's own first while a
/// named one is shown, then the named ones the last good list read carried, newest first.
///
/// A named conversation reads by its id, which is what `--conversation` takes, then its title when
/// it has one, so a long title the menu cuts never cuts the id.
fn conversation_entries(state: &State, bot: &BotId) -> Vec<MenuEntry> {
    let shown = state.chat_view.conversation.as_deref();
    let mut entries: Vec<MenuEntry> = Vec::new();
    if shown.is_some() {
        entries.push(MenuEntry {
            command: Command::Conversation(None),
            detail: printable(&format!("{}'s own conversation", bot.0)),
        });
    }
    if state.chat_view.conversations_for.as_ref() != Some(bot) {
        return entries;
    }
    for summary in &state.chat_view.conversations {
        let id = summary.conversation_id.as_str();
        // The bot's own conversation has its entry above, and the shown one needs none.
        if id == bot.0 || Some(id) == shown {
            continue;
        }
        let detail = match conversation_title(state, bot, id) {
            Some(title) => format!("{id}: {title}"),
            None => id.to_string(),
        };
        entries.push(MenuEntry {
            command: Command::Conversation(Some(id.to_string())),
            detail: printable(&detail),
        });
    }
    entries
}

/// What a verb does, in words that do not need its command to be read.
fn verb_words(verb: Verb) -> &'static str {
    match verb {
        Verb::Run => "start a run now",
        Verb::Stop => "stop the run at work",
        Verb::Pause => "hold its schedule",
        Verb::Resume => "start its schedule again",
        Verb::Enable => "let it run",
        Verb::Disable => "keep it from running",
    }
}

/// The commands the menu lists where it was opened: the names a word of which opens with the needle,
/// then the details a word of which does, then the matches inside a word, then the names whose word
/// initials spell the needle, each in table order.
pub fn palette_listed(state: &State) -> Vec<MenuEntry> {
    let bot = menu_bot(state);
    let mut entries: Vec<MenuEntry> = Vec::new();
    if let Some(bot) = &bot {
        for verb in [
            Verb::Run,
            Verb::Stop,
            Verb::Pause,
            Verb::Resume,
            Verb::Enable,
            Verb::Disable,
        ] {
            entries.push(MenuEntry {
                command: Command::Verb(verb),
                detail: verb_words(verb).to_string(),
            });
        }
        // The page shows one conversation, so the command that prints it follows the verbs.
        entries.push(MenuEntry {
            command: Command::Print,
            detail: "copy chat to the shell".to_string(),
        });
        if chat_bots(state).contains(bot) {
            entries.extend(conversation_entries(state, bot));
        }
        // The page's runs are read from the timeline, so each one the page shows can be opened
        // whole, newest first, the run a reader most likely wants on top.
        for run in page_runs(state).into_iter().take(RUN_ENTRIES) {
            entries.push(run);
        }
        let expired = expired_count(state);
        if expired > 0 {
            let open = state.timelines.expired_open.contains(&bot.0);
            let noun = match expired {
                1 => "question".to_string(),
                _ => "questions".to_string(),
            };
            entries.push(MenuEntry {
                command: Command::Expired,
                detail: match open {
                    true => format!("fold the {expired} expired {noun} again"),
                    false => format!("show the {expired} expired {noun} on this page"),
                },
            });
        }
    }
    entries.push(MenuEntry {
        command: Command::Health,
        detail: "what each bot needs".to_string(),
    });
    // The view shows one bot's run, so with no bot shown there is nothing to open.
    if bot.is_some() {
        entries.push(MenuEntry {
            command: Command::Live,
            detail: "watch each step of this bot".to_string(),
        });
    }
    // A waiting question is a command wherever the palette opens, so its entries follow the health
    // command, ahead of the screen's own commands whose words also open with `answer`. The
    // questions keep the order the next-waiting key walks, oldest first, and a verb a needle also
    // names still ranks first because it stands earlier in the table.
    for item in waiting_items(state) {
        entries.push(MenuEntry {
            command: Command::Answer(item.id.clone()),
            detail: printable(&format!(
                "{}: {}",
                bot_name(state, &item.bot_id),
                item.question
            )),
        });
    }
    // A standing grant lets a bot act without asking, so each live one can be undone here,
    // behind a confirm line, without a second terminal.
    for grant in &state.grants.rows {
        let until = parse_utc(&grant.expires_at).map_or_else(
            || grant.expires_at.clone(),
            |until| until_label(state.now, until),
        );
        // A bypass reaches every kind but the four ungated ones, so its line names that reach.
        let reach = match grant.kind.as_str() {
            "bypass" => "all but send, merge, deploy and credentials",
            kind => kind,
        };
        entries.push(MenuEntry {
            command: Command::Revoke(grant.clone()),
            detail: printable(&format!(
                "{}: {reach} without asking until {until}",
                bot_name(state, &grant.bot_id),
            )),
        });
    }
    entries.push(MenuEntry {
        command: Command::Settings,
        detail: "the flags this screen started with".to_string(),
    });
    // The filters are the one-list views the tabs used to give: what waits, and what was answered.
    for (filter, detail) in [
        (PanelFilter::Needs, "list only the bots that need you"),
        (
            PanelFilter::Answered,
            "list only the bots with an answered question",
        ),
        (
            PanelFilter::AnsweredToday,
            "list only the bots you answered today",
        ),
    ] {
        entries.push(MenuEntry {
            command: Command::Filter(filter),
            detail: detail.to_string(),
        });
    }
    entries.push(MenuEntry {
        command: Command::Ask,
        detail: "ask @bot @bot <text>: one message to each bot named".to_string(),
    });
    // The keys of the opening context follow the commands, each described as the help panel
    // describes it.
    let (stack, facts) = (help_stack(state), cond_with(state, false));
    for (label, _) in palette_keys(state) {
        entries.push(MenuEntry {
            command: Command::Key(label),
            detail: keys::description_in(label, &stack, &facts).to_string(),
        });
    }
    let needle = palette_needle(state);
    // A word-start match names the command the operator is typing, so those rows rank above a near match.
    let (at_start, elsewhere): (Vec<MenuEntry>, Vec<MenuEntry>) = entries
        .into_iter()
        .partition(|entry| entry_at_word_start(entry, &needle));
    // A command whose own name opens with the needle is the one being typed, so it ranks above a
    // command whose detail only names a word that does, such as a bot id inside `bots run -- <id>`.
    let (by_name, by_detail): (Vec<MenuEntry>, Vec<MenuEntry>) = at_start
        .into_iter()
        .partition(|entry| name_at_word_start(entry, &needle));
    // An abbreviation is a looser guess than letters typed in a run, so its rows come last.
    let (inside, rest): (Vec<MenuEntry>, Vec<MenuEntry>) = elsewhere
        .into_iter()
        .partition(|entry| entry_inside_word(entry, &needle));
    by_name
        .into_iter()
        .chain(by_detail)
        .chain(inside)
        .chain(
            rest.into_iter()
                .filter(|entry| initials_at(entry.command.name(), &needle).is_some()),
        )
        .collect()
}

/// The shown page's runs that carry an id, oldest first. A run that wrote a reply folds into that
/// reply on the page, so the runs come from the timeline read itself.
fn timeline_runs(state: &State) -> impl Iterator<Item = (&RunEntry, &String)> {
    super::shown_timeline(state)
        .and_then(|shown| shown.payload.as_ref())
        .map_or(&[][..], |payload| payload.entries.as_slice())
        .iter()
        .filter_map(|entry| match entry {
            TimelineEntry::Run(run) => run.run_id.as_ref().map(|id| (run, id)),
            _ => None,
        })
}

/// The menu entries for the shown bot's runs, newest first, each saying how its run ended.
fn page_runs(state: &State) -> Vec<MenuEntry> {
    let mut runs: Vec<MenuEntry> = timeline_runs(state)
        .map(|(run, id)| {
            let reason = run
                .reason
                .as_deref()
                .map(str::trim)
                .filter(|reason| !reason.is_empty())
                .map_or_else(String::new, |reason| {
                    format!(", {}", reason_headline(reason))
                });
            MenuEntry {
                command: Command::RunDetail(id.clone()),
                detail: printable(&format!("{}{reason}", run.state)),
            }
        })
        .collect();
    runs.reverse();
    runs
}

/// The age and state word of one of the shown page's runs, which its menu entry reads by.
pub fn run_label(state: &State, run_id: &str) -> Option<(String, String)> {
    timeline_runs(state)
        .find(|(_, id)| *id == run_id)
        .map(|(run, _)| (crate::text::age::age(state.now, &run.at), run.state.clone()))
}

/// How many expired questions the shown page folds into its one group.
pub fn expired_count(state: &State) -> usize {
    super::page_items(state)
        .iter()
        .map(|item| match item {
            super::PageItem::Expired(items) => items.len(),
            _ => 0,
        })
        .sum()
}

/// The bots and the text an `ask` line names: `ask @a @b <text>` asks each bot once, by its id or
/// its alias, in the order named. A refusal names what is wrong, so nothing is sent until the line
/// is right.
///
/// # Errors
///
/// Returns the line the menu draws when the line names no bot, names a bot this checkout does not
/// have, or holds no text after the bots.
pub fn ask_line(state: &State, line: &str) -> Result<(Vec<BotId>, String), String> {
    let mut words = line.split_whitespace();
    // The first word is the command the menu matched; the rest is the ask.
    words.next();
    let rest: Vec<&str> = words.collect();
    let named: Vec<&str> = rest
        .iter()
        .take_while(|word| word.starts_with('@'))
        .copied()
        .collect();
    let text = rest[named.len()..].join(" ");
    if named.is_empty() {
        return Err("name a bot first: ask @bot <text>".to_string());
    }
    let known = chat_bots(state);
    let mut bots: Vec<BotId> = Vec::with_capacity(named.len());
    for word in named {
        let wanted = word.trim_start_matches('@').to_lowercase();
        let found = known.iter().find(|bot| {
            bot.0.to_lowercase() == wanted
                || super::bot_alias(state, &bot.0)
                    .is_some_and(|alias| alias.to_lowercase() == wanted)
        });
        match found {
            Some(bot) if !bots.contains(bot) => bots.push(bot.clone()),
            Some(_) => {}
            None => {
                return Err(printable(&format!(
                    "no bot named {word} here; nothing was sent"
                )))
            }
        }
    }
    if text.trim().is_empty() {
        return Err("say what to ask after the bots".to_string());
    }
    Ok((bots, text.trim().to_string()))
}

/// The keys the menu lists where it was opened, each label with the action its key runs there.
///
/// Only the rows of the panel, the page and the screen at rest count, so a prompt row such as approve or deny is never one.
/// A label that names several keys with different actions is left out, because one Enter cannot
/// press them all, and so are the keys that open the menu itself.
pub(crate) fn palette_keys(state: &State) -> Vec<(&'static str, Action)> {
    let stack: Vec<Context> = stack_of(state, false, false)
        .into_iter()
        .filter(|context| matches!(context, Context::Main | Context::Panel | Context::Page))
        .collect();
    let facts = cond_with(state, false);
    let mut found: Vec<(&'static str, Option<Action>)> = Vec::new();
    for row in keys::rows() {
        if !stack.contains(&row.context) || !keys::row_holds(row, &facts) {
            continue;
        }
        let KeyMatch::Exact(key) = row.key else {
            continue;
        };
        // The action is the one the key resolves to, so an entry runs what pressing it would.
        let Some(action) = keys::resolve(&stack, &key, &facts) else {
            continue;
        };
        // The menu's own key is no entry. Nor is an exit: it quits on a second press of the same
        // key, and a run from the menu closes the menu, so the entry would arm the hint and stop.
        if matches!(action, Action::OpenPalette | Action::Exit(_)) {
            continue;
        }
        match found.iter_mut().find(|(label, _)| *label == row.label) {
            Some(entry) if entry.1 != Some(action) => entry.1 = None,
            Some(_) => {}
            None => found.push((row.label, Some(action))),
        }
    }
    found
        .into_iter()
        .filter_map(|(label, action)| action.map(|action| (label, action)))
        .collect()
}

/// Whether a row of the open menu is armed, so Enter runs it.
///
/// A filtered list arms no row while every match lands inside a word, so Enter sends nothing until an arrow
/// arms one.
pub fn palette_armed(state: &State) -> bool {
    let Some(palette) = state.palette.as_ref() else {
        return false;
    };
    if palette.armed_by_move {
        return true;
    }
    let needle = palette_needle(state);
    // An empty filter names nothing to narrow, so the top row is the one Enter runs.
    if needle.is_empty() {
        return true;
    }
    palette_listed(state)
        .iter()
        .any(|entry| entry_at_word_start(entry, &needle))
}

/// The palette's filter up to its first space, lowercased, which is the command name the operator is typing.
pub(super) fn palette_needle(state: &State) -> String {
    state
        .palette
        .as_ref()
        .map_or("", |palette| palette.filter.as_str())
        .split(' ')
        .next()
        .unwrap_or("")
        .to_lowercase()
}

/// Whether one word of the entry's name, or one word of its detail, opens with the needle.
///
/// A key's detail is its help description, prose that would match almost any needle, so a key
/// entry matches on its label alone. An answer's detail is the bot's shown name, then `: ` and
/// the question, and only the name counts here: a question is free text whose words can open
/// with any command's letters, so a word in it would rank the answer first and arm Enter on it
/// where the operator typed a key. The question still matches inside a word, which lists the
/// answer as a near match that only an arrow arms. The split is at the first `: `, so a shown name
/// that holds one is cut short, which arms less and never more.
pub(super) fn entry_at_word_start(entry: &MenuEntry, needle: &str) -> bool {
    let named = name_at_word_start(entry, needle);
    let detail = match entry.command {
        Command::Key(_) => "",
        Command::Answer(_) => entry
            .detail
            .split_once(": ")
            .map_or(entry.detail.as_str(), |(name, _)| name),
        _ => entry.detail.as_str(),
    };
    named
        || detail
            .split_whitespace()
            .any(|word| word.to_lowercase().starts_with(needle))
}

/// Whether one word of the entry's own name opens with the needle.
fn name_at_word_start(entry: &MenuEntry, needle: &str) -> bool {
    entry
        .command
        .name()
        .split_whitespace()
        .any(|word| word.to_lowercase().starts_with(needle))
}

/// Whether the entry holds the needle inside its name or its detail, the near match that ranks after every
/// word-start match. A key entry matches on its label alone.
pub(super) fn entry_inside_word(entry: &MenuEntry, needle: &str) -> bool {
    entry.command.name().to_lowercase().contains(needle)
        || (!matches!(entry.command, Command::Key(_))
            && entry.detail.to_lowercase().contains(needle))
}

/// The character positions in a name whose letters the needle spells as the first letters of the
/// name's words, in order, case-blind, absent when it spells no such run.
///
/// A word may be passed over, so `nw` finds `Alt+N next waiting`. The leftmost word that fits each
/// letter is taken, which finds a match whenever one exists. Only the name is read, because the
/// menu draws its bold on the name and a match it could not show would read as no reason at all.
pub fn initials_at(name: &str, needle: &str) -> Option<Vec<usize>> {
    let mut wanted = needle.chars().flat_map(char::to_lowercase).peekable();
    wanted.peek()?;
    let mut found = Vec::new();
    let mut previous = ' ';
    for (at, c) in name.chars().enumerate() {
        let starts = previous.is_whitespace() && !c.is_whitespace();
        previous = c;
        let Some(&next) = wanted.peek() else {
            break;
        };
        if starts && c.to_lowercase().eq(std::iter::once(next)) {
            found.push(at);
            wanted.next();
        }
    }
    wanted.peek().is_none().then_some(found)
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::model::TimelinePayload;
    use crate::state::Shown;

    /// A verb's line says what it does in plain words, a run's line says how it ended, and the
    /// command names stay what a filter types.
    #[test]
    fn the_menu_says_what_a_command_does() {
        let mut state = State {
            palette: Some(Palette::default()),
            now: parse_utc("2026-11-25T21:10:00.000Z").expect("the instant parses"),
            ..State::default()
        };
        state.chat_view.bot = Some(BotId("digest".to_string()));
        let run = RunEntry {
            at: "2026-11-25T21:04:00.000Z".to_string(),
            run_id: Some("20261125T210400Z-e7d1c0a5".to_string()),
            state: "stopped".to_string(),
            reason: Some("awaiting-decision".to_string()),
            ..RunEntry::default()
        };
        state.timelines.by_bot.insert(
            "digest".to_string(),
            Shown {
                payload: Some(TimelinePayload {
                    entries: vec![TimelineEntry::Run(run)],
                    ..TimelinePayload::default()
                }),
                ..Shown::default()
            },
        );
        let listed = palette_listed(&state);
        let said = |name: &str| {
            listed
                .iter()
                .find(|entry| entry.command.name() == name)
                .map(|entry| entry.detail.as_str())
        };
        for (name, words) in [
            ("run", "start a run now"),
            ("stop", "stop the run at work"),
            ("pause", "hold its schedule"),
            ("resume", "start its schedule again"),
            ("enable", "let it run"),
            ("disable", "keep it from running"),
            ("print", "copy chat to the shell"),
            ("health", "what each bot needs"),
            ("run detail", "stopped, Waiting for your answer"),
        ] {
            assert_eq!(said(name), Some(words), "{name}");
        }
        assert_eq!(
            run_label(&state, "20261125T210400Z-e7d1c0a5"),
            Some(("6m ago".to_string(), "stopped".to_string()))
        );
        if let Some(palette) = state.palette.as_mut() {
            palette.filter = "pau".to_string();
        }
        assert_eq!(
            palette_listed(&state)
                .first()
                .map(|entry| entry.command.name()),
            Some("pause")
        );
    }
}
