// ───────────────────────────────────────────────────────────────────
// MODULE: Palette
// ───────────────────────────────────────────────────────────────────

//! The command palette's data and its entries.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::{BotId, ItemId};
use crate::keys::{self, Action, Context, KeyMatch};
use crate::model::{asked_text, InboxItem, RunEntry, TimelineEntry};
use crate::text::{count, printable};

use super::attention::{waiting_items, PanelFilter};
use super::chat::chat_bots;
use super::identity::{bot_name, conversation_title};
use super::messages::Verb;
use super::{
    cond_with, help_stack, run_standing, stack_of, step_count, RunStanding, State, Timelines,
};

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
    /// The question the pass would answer, while its confirm line stands.
    pub pass: Option<ItemId>,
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
    /// Open the bots list over the page, or close it when it is open.
    Bots,
    /// Open the health page: what each bot needs from the operator.
    Health,
    /// Open the help panel: every key of where the menu was opened from.
    Help,
    /// Open the live view: every step of the shown bot's run.
    Live,
    /// Open the whole transcript full screen, read-only.
    Transcript,
    /// Open the steps of the run with this id, an older one of the shown page's runs.
    OlderSteps(String),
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
    /// Say yes to this question and let its bot ask nothing for a while, after a confirm line.
    NoQuestions(ItemId),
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
    /// The key that does the same, for an entry whose name does not hold it.
    pub key: Option<&'static str>,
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
            Command::Bots => "bots",
            Command::Health => "health",
            Command::Help => "help",
            Command::Live | Command::OlderSteps(_) => "steps",
            Command::Transcript => "transcript",
            Command::Settings => "settings",
            Command::Filter(filter) => filter.word(),
            Command::Ask => "ask",
            Command::Print => "print",
            Command::Answer(_) => "answer",
            Command::NoQuestions(_) => "no questions",
            Command::RunDetail(_) => "run detail",
            Command::Expired => "expired",
        }
    }
}

impl Palette {
    /// Whether a confirm line holds the menu: a verb's or the pass's.
    pub fn confirming(&self) -> bool {
        self.confirm.is_some() || self.pass.is_some()
    }
}

/// The most runs of the shown page the menu offers to open, newest first.
const RUN_ENTRIES: usize = 10;

/// The kinds the pass for every question never answers.
const NEVER_PASSED: [&str; 5] = ["pay", "send", "merge", "deploy", "credentials"];

/// How long the pass the menu offers lasts.
pub const PASS_HOURS: u32 = 1;

/// The menu's name for taking an answer back.
const TAKE_BACK: &str = "take back";

/// The menu's name for the page of permissions, where each one is listed and can be ended.
const PERMISSIONS: &str = "permissions";

/// The menu's names for what a letter does in the bots list or did on the page.
const EDIT: &str = "edit";
const ASK_WHY: &str = "ask why";
const RENAME: &str = "rename";
const FIELDS: &str = "fields";
const REFRESH: &str = "refresh";

/// The bot the menu acts on: the bot the page shows.
pub fn menu_bot(state: &State) -> Option<BotId> {
    // An empty id names no bot, so no command can act on it. While the list's pick stands on another
    // repository no bot is picked, so no key acts on the one that was shown before.
    let bot = state.chat_view.bot.clone();
    bot.filter(|bot| !bot.0.is_empty() && state.picked_elsewhere().is_none())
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
            key: None,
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
            key: None,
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

/// The commands the menu lists where it was opened: the names a word of which opens with the
/// needle, then the names that hold the needle inside a word, then the commands that match only in
/// their description, a word-start match above a near one, then the names whose word initials spell
/// the needle, each group in table order.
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
                key: None,
            });
        }
        // The page shows one conversation, so the command that prints it follows the verbs.
        entries.push(MenuEntry {
            command: Command::Print,
            detail: "copy chat to the shell".to_string(),
            key: None,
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
            let permissions = super::page_items(state).iter().all(|item| match item {
                super::PageItem::Expired(items) => super::all_permissions(items),
                _ => true,
            });
            let noun = match (permissions, expired) {
                (true, 1) => "permission",
                (true, _) => "permissions",
                (false, 1) => "question",
                (false, _) => "questions",
            };
            entries.push(MenuEntry {
                command: Command::Expired,
                detail: match open {
                    true => format!("fold the {expired} expired {noun} again"),
                    false => format!("show the {expired} expired {noun} on this page"),
                },
                key: None,
            });
        }
    }
    entries.push(MenuEntry {
        command: Command::Bots,
        detail: "open the bots list over the page, or close it".to_string(),
        key: None,
    });
    entries.push(MenuEntry {
        command: Command::Health,
        detail: "what each bot needs".to_string(),
        key: None,
    });
    entries.push(MenuEntry {
        command: Command::Help,
        detail: "every key of where you are".to_string(),
        key: None,
    });
    // The views read one bot's run and conversation, so with no bot shown there is nothing to open.
    if bot.is_some() {
        entries.push(MenuEntry {
            command: Command::Live,
            detail: "read the steps of the last run".to_string(),
            key: None,
        });
        // The transcript opens from here and its slash command alone, so the entry names no key.
        entries.push(MenuEntry {
            command: Command::Transcript,
            detail: "read the whole conversation full screen".to_string(),
            key: None,
        });
        // The menu lists each run once already, so its steps wait until their name is typed.
        let needle = palette_needle(state);
        if !needle.is_empty() && Command::Live.name().starts_with(&needle) {
            entries.extend(older_steps(state));
        }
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
                asked_text(&item.facts, &item.question)
            )),
            key: None,
        });
    }
    // A question nobody read to its end only gets the way to its card from here.
    if let Some(item) = pass_offer(state).or_else(|| pass_candidates(state).next()) {
        let detail = match state.was_read(item) {
            true => format!("yes to this one and no questions for {PASS_HOURS} h"),
            false => "read its question to the end first".to_string(),
        };
        entries.push(MenuEntry {
            command: Command::NoQuestions(item.id.clone()),
            detail,
            key: None,
        });
    }
    // Both act on answers already given, so they stand after the questions still open.
    for (label, _, detail) in menu_actions(state) {
        entries.push(MenuEntry {
            command: Command::Key(label),
            detail: detail.to_string(),
            key: None,
        });
    }
    entries.push(MenuEntry {
        command: Command::Settings,
        detail: "the flags this screen started with".to_string(),
        key: None,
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
            key: None,
        });
    }
    entries.push(MenuEntry {
        command: Command::Ask,
        detail: "ask @bot @bot <text>: one message to each bot named".to_string(),
        key: None,
    });
    // The keys of the opening context follow the commands, each described as the help panel
    // describes it.
    let (stack, facts) = (help_stack(state), cond_with(state, false));
    let listed_above = menu_actions(state);
    for (label, action) in palette_keys(state) {
        if listed_above.iter().any(|(name, ..)| *name == label) {
            continue;
        }
        // An action with an entry of its own stands there once, and that entry names the key.
        let named = match action {
            Action::ToggleBotsList => Some(Command::Bots),
            Action::OpenLive => Some(Command::Live),
            Action::OpenHealth => Some(Command::Health),
            Action::OpenHelp => Some(Command::Help),
            Action::PauseBot => bot
                .as_ref()
                .map(|bot| Command::Verb(pause_verb(state, &bot.0))),
            _ => None,
        };
        let entry = named.and_then(|named| entries.iter_mut().find(|it| it.command == named));
        if let (Some(entry), Some((key, _))) = (entry, label.split_once(' ')) {
            entry.key = Some(key);
            continue;
        }
        entries.push(MenuEntry {
            command: Command::Key(label),
            detail: keys::description_in(label, &stack, &facts).to_string(),
            key: None,
        });
    }
    let needle = palette_needle(state);
    // A name that opens with the needle is the command the operator is typing, so those rows stand
    // first, then the names that hold the needle inside them, then the commands that match only in
    // their description. Within each group the table's own order stays.
    let (by_name, no_name): (Vec<MenuEntry>, Vec<MenuEntry>) = entries
        .into_iter()
        .partition(|entry| name_at_word_start(entry, &needle));
    let (name_inside, no_name): (Vec<MenuEntry>, Vec<MenuEntry>) = no_name
        .into_iter()
        .partition(|entry| name_holds_needle(entry, &needle));
    // A match only in the description ranks below every name match, a word-start one above a near
    // one, as the menu has always ranked them.
    let (by_detail, no_name): (Vec<MenuEntry>, Vec<MenuEntry>) = no_name
        .into_iter()
        .partition(|entry| entry_at_word_start(entry, &needle));
    // An abbreviation is a looser guess than letters typed in a run, so its rows come last.
    let (inside, rest): (Vec<MenuEntry>, Vec<MenuEntry>) = no_name
        .into_iter()
        .partition(|entry| entry_inside_word(entry, &needle));
    by_name
        .into_iter()
        .chain(name_inside)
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

/// The menu entries for the steps of the shown bot's runs, without the newest run, which `steps`
/// opens by itself.
fn older_steps(state: &State) -> Vec<MenuEntry> {
    let newest = super::newest_run(state).and_then(|run| run.run_id.as_ref());
    let mut entries = page_runs(state);
    entries.truncate(RUN_ENTRIES);
    entries.retain_mut(|entry| match &entry.command {
        Command::RunDetail(id) if Some(id) != newest => {
            entry.command = Command::OlderSteps(id.clone());
            true
        }
        _ => false,
    });
    entries
}

/// The menu entries for the shown bot's runs, newest first, each saying how its run stands: the
/// words every place uses, then how many steps it took where they were read to its end, then why.
fn page_runs(state: &State) -> Vec<MenuEntry> {
    let mut runs: Vec<MenuEntry> = timeline_runs(state)
        .map(|(run, id)| {
            let standing = run_standing(state, run);
            let steps = match Timelines::read_to_end(state, run) {
                true => step_count(&state.steps),
                false => 0,
            };
            let steps = (steps > 0).then(|| count(steps, "step", "steps"));
            let words = [Some(standing.words), steps, standing.reason];
            MenuEntry {
                command: Command::RunDetail(id.clone()),
                detail: Vec::from_iter(words.into_iter().flatten()).join(" \u{b7} "),
                key: None,
            }
        })
        .collect();
    runs.reverse();
    runs
}

/// The age of one of the shown page's runs, which its menu entry reads by, and how it stands.
pub fn run_label(state: &State, run_id: &str) -> Option<(String, RunStanding)> {
    timeline_runs(state)
        .find(|(_, id)| *id == run_id)
        .map(|(run, _)| {
            (
                crate::text::age::day_age(state.now, &run.at, state.local_offset),
                run_standing(state, run),
            )
        })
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

/// The open question the pass for every question can be given on: the oldest one that takes it and
/// whose card was read to its end. The pass says yes to it, and a yes counts only for what stood on
/// the screen.
pub fn pass_offer(state: &State) -> Option<&InboxItem> {
    pass_candidates(state).find(|item| state.was_read(item))
}

/// The open questions of the shown bot that could take the pass, oldest first, read or not. The pass
/// says yes without a person, so anything hidden, cut, masked, at odds with its question or of a
/// kind that always asks is none. The runtime checks again when it is asked.
fn pass_candidates(state: &State) -> impl Iterator<Item = &InboxItem> {
    let bot = menu_bot(state);
    waiting_items(state).into_iter().filter(move |item| {
        let facts = &item.facts;
        let kinds = facts
            .kind_shown
            .iter()
            .chain(facts.command_kinds.iter().flatten());
        let refused = facts
            .standing
            .as_ref()
            .and_then(|standing| standing.because.as_deref())
            .is_some_and(|because| {
                matches!(
                    because,
                    "kind-always-asks"
                        | "has-options"
                        | "not-shown"
                        | "masked"
                        | "cut"
                        | "odd-letters"
                        | "full-access"
                        | "unsafe-state-folder"
                        | "command-differs"
                        | "two-actions"
                )
            });
        bot.as_ref().is_some_and(|bot| item.bot_id == bot.0)
            && facts.clash.is_none()
            && facts.asks.as_deref() == Some("approval")
            && item.options.is_empty()
            && facts.notice.is_none()
            && facts.masked != Some(true)
            && !refused
            && !kinds
                .into_iter()
                .any(|kind| NEVER_PASSED.contains(&kind.as_str()))
    })
}

/// Whether an answer may still be taken back: one was given in this window, or the shown bot's
/// run has not started on it yet. The runtime decides for good when it is asked.
fn can_take_back(state: &State) -> bool {
    !state.answered.is_empty()
        || menu_bot(state).is_some_and(|bot| {
            state
                .status
                .rows
                .rows
                .iter()
                .any(|row| row.kind == "bot" && row.bot_id == bot.0 && row.resume_pending)
        })
}

/// The entries that run an action no key row has to name, each with its action and what it does.
fn menu_actions(state: &State) -> Vec<(&'static str, Action, &'static str)> {
    let mut actions = Vec::new();
    if can_take_back(state) {
        actions.push((
            TAKE_BACK,
            Action::TakeBack,
            "take an answer back before its run starts",
        ));
    }
    actions.push((
        PERMISSIONS,
        Action::OpenPermissions,
        "what runs without asking",
    ));
    // A letter on the page is text, so these have no key there and stand here by name.
    if menu_bot(state).is_some() {
        actions.push((EDIT, Action::EditBot, "open its BOT.md in your editor"));
        if super::failed_draft(state).is_some() {
            actions.push((ASK_WHY, Action::AskFailed, "ask why its last run failed"));
        }
        actions.push((
            RENAME,
            Action::RenameConversation,
            "rename the conversation on screen",
        ));
        actions.push((FIELDS, Action::OpenDetail, "show the conversation's fields"));
    }
    actions.push((REFRESH, Action::Refresh, "read everything again now"));
    actions
}

/// The actions the menu lists where it was opened, each label with the action it runs there: the
/// keys of that place and the entries that have no key row.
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
    let named: Vec<Action> = menu_actions(state)
        .into_iter()
        .map(|(_, action, _)| action)
        .collect();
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
        // One action stands in the menu once, under the name it has everywhere.
        if named.contains(&action) {
            continue;
        }
        // The menu's own key is no entry. Nor is an exit: it quits on a second press of the same
        // key, and a run from the menu closes the menu, so the entry would arm the hint and stop.
        // Nor is a letter that is text on this page.
        if matches!(
            action,
            Action::OpenPalette | Action::Exit(_) | Action::TypeChar(_)
        ) {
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
        .chain(
            menu_actions(state)
                .into_iter()
                .map(|(label, action, _)| (label, action)),
        )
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
        || entry
            .key
            .is_some_and(|key| key.to_lowercase().starts_with(needle))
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

/// Whether the entry's own name holds the needle inside it, the near name match that ranks above
/// a match only in the description.
fn name_holds_needle(entry: &MenuEntry, needle: &str) -> bool {
    entry.command.name().to_lowercase().contains(needle)
}

/// Whether the entry holds the needle inside its name or its detail, the near match that ranks after every
/// word-start match. A key entry matches on its label alone.
pub(super) fn entry_inside_word(entry: &MenuEntry, needle: &str) -> bool {
    entry.command.name().to_lowercase().contains(needle)
        || (!matches!(entry.command, Command::Key(_))
            && entry.detail.to_lowercase().contains(needle))
        || entry
            .key
            .is_some_and(|key| key.to_lowercase().contains(needle))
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

    use crate::model::{parse_utc, TimelinePayload};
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
            ("steps", "read the steps of the last run"),
            ("transcript", "read the whole conversation full screen"),
            ("permissions", "what runs without asking"),
            ("run detail", "asked you a question"),
        ] {
            assert_eq!(said(name), Some(words), "{name}");
        }
        let (age, standing) =
            run_label(&state, "20261125T210400Z-e7d1c0a5").expect("the run is listed");
        assert_eq!((age.as_str(), standing.settled), ("6m ago", true));
        // A run of the day before reads as the day once a count of hours says less.
        for (now, words) in [
            ("2026-11-26T03:04:00.000Z", "6h ago"),
            ("2026-11-26T22:04:00.000Z", "yesterday"),
            ("2026-11-27T01:04:00.000Z", "1d ago"),
        ] {
            state.now = parse_utc(now).expect("the instant parses");
            let read = run_label(&state, "20261125T210400Z-e7d1c0a5").map(|(age, _)| age);
            assert_eq!(read.as_deref(), Some(words), "{now}");
        }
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

    /// An action with an entry of its own is listed once, and that entry names its key, except
    /// the transcript, which opens by its slash command alone and so names none.
    #[test]
    fn the_menu_lists_an_action_once_with_its_key() {
        let mut state = State {
            palette: Some(Palette::default()),
            size: crate::state::Size { cols: 80, rows: 24 },
            ..State::default()
        };
        state.chat_view.bot = Some(BotId("digest".to_string()));
        let listed = palette_listed(&state);
        for (name, key) in [
            ("steps", "Ctrl+T"),
            ("health", "Alt+E"),
            ("bots", "Alt+S"),
            ("help", "?"),
        ] {
            let found: Vec<&str> = listed
                .iter()
                .filter(|entry| entry.command.name() == name)
                .map(|entry| entry.key.unwrap_or_default())
                .collect();
            assert_eq!(found, [key], "{name}");
        }
        let found: Vec<Option<&str>> = listed
            .iter()
            .filter(|entry| entry.command.name() == "transcript")
            .map(|entry| entry.key)
            .collect();
        assert_eq!(found, [None], "transcript");
    }

    /// `take back` is offered only while an answer could still be taken back, and it and
    /// `permissions` run their own actions, each listed once.
    #[test]
    fn the_menu_offers_take_back_only_when_there_is_an_answer() {
        let mut state = State {
            palette: Some(Palette::default()),
            ..State::default()
        };
        let count = |state: &State, name: &str| {
            palette_listed(state)
                .iter()
                .filter(|entry| entry.command.name() == name)
                .count()
        };
        assert_eq!(count(&state, "take back"), 0);
        assert_eq!(count(&state, "permissions"), 1);
        assert_eq!(count(&state, "revoke"), 0);
        state.chat_view.bot = Some(BotId("digest".to_string()));
        state.status.rows.rows = vec![crate::model::StatusRow {
            kind: "bot".to_string(),
            bot_id: "digest".to_string(),
            resume_pending: true,
            ..crate::model::StatusRow::default()
        }];
        assert_eq!(count(&state, "take back"), 1);
        let actions = palette_keys(&state);
        assert!(actions.contains(&("take back", Action::TakeBack)));
        assert!(actions.contains(&("permissions", Action::OpenPermissions)));
    }
}
