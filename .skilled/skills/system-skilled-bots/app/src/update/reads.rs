// ───────────────────────────────────────────────────────────────────
// MODULE: Read Replies
// ───────────────────────────────────────────────────────────────────

//! Reads and their replies in the reducer: refresh, fetches, generations and identity.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::{BotId, EpochMs, ItemId, Surface};
use crate::layout::chat::{
    chat_lines, chat_max_scroll, chat_width, chat_window, chat_window_rows, page_previewed,
    ChatLine,
};
use crate::model::{
    parse_utc, ActivityGroup, ActivityRow, BoardRow, InboxItem, Role, Routine, RunState,
    StatusPayload, Transcript,
};

use super::chat::off_rest_lines;
use super::overlay::reconcile_overlay;
use crate::state::{
    finished_run, open_count, read_failure_text, shown_last_run_id, Announced, Effect, Finished,
    PageReads, Payload, Read, ReadError, Remote, RunRead, Source, State, StatusLine,
};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// How often the poll reads the grants, which only a bypass given or revoked on another terminal
/// changes.
const GRANTS_EVERY_MS: i64 = 30_000;

/// How long a screen goes without a key, a click or a landed write before it counts as left alone.
const AWAY_AFTER_MS: i64 = 5 * 60_000;

/// The wait between two polls of a screen that was left alone and finds nothing new. A new question
/// can ring this much later there, so it stays short.
const AWAY_POLL_MS: i64 = 30_000;

/// Issues a fetch for every surface that is due and not already in flight, the status read alone
/// until one names the own identity.
///
/// One child answers the inbox, the surfaces beside it and the page on the screen, so the fetches a
/// refresh issues together become one `FetchRefresh`. A surface that is the only one due keeps its
/// plain fetch.
pub fn refresh(state: &mut State) -> Vec<Effect> {
    let mut effects = Vec::new();
    // A status read is the only one that names the own identity, so every other read would draw
    // another checkout's rows until one lands.
    if state.identity_pending() {
        if let Some(effect) = issue_fetch(&mut state.status, Surface::Status, None) {
            effects.push(effect);
        }
    } else {
        if let Some(effect) = issue_fetch(&mut state.inbox, Surface::Inbox, None) {
            effects.push(effect);
        }
        // The header line and the bots panel report the Activity read, so every refresh reads it,
        // in the same call as the inbox.
        if let Some(effect) = issue_fetch(&mut state.activity, Surface::Activity, None) {
            effects.push(effect);
        }
        if let Some(effect) = issue_fetch(&mut state.status, Surface::Status, None) {
            effects.push(effect);
        }
        // The bots panel groups by the board.
        if let Some(effect) = issue_fetch(&mut state.board, Surface::Board, None) {
            effects.push(effect);
        }
        effects.extend(issue_page_fetch(state));
        effects = merge_refresh(effects);
        // The panel and the page mark a live bypass, so the poll reads the grants too, but at most
        // every `GRANTS_EVERY_MS`: a bypass ends on the clock without a read, and one given or
        // revoked here reads at once.
        let due = state
            .grants_read_at
            .is_none_or(|at| state.now.saturating_sub(at) >= GRANTS_EVERY_MS);
        if due {
            if let Some(effect) = super::shell::issue_grants_fetch(state) {
                state.grants_read_at = Some(state.now);
                effects.push(effect);
            }
        }
    }
    // An open page of permissions counts down what it lists, so it is read as often as the rest.
    effects.extend(super::permissions::refresh(state));
    // The clock of an untouched screen starts at its first refresh.
    state.touched_at.get_or_insert(state.now);
    state.next_poll_at = state.now
        + match state.quiet {
            true if away(state) && state.chat_view.sending.is_none() => AWAY_POLL_MS,
            true => 10_000,
            false => 5_000,
        };
    state.quiet = true;
    effects
}

/// Whether nobody has touched the screen for so long that its polls may stand further apart.
pub(super) fn away(state: &State) -> bool {
    state
        .touched_at
        .is_some_and(|at| state.now.saturating_sub(at) >= AWAY_AFTER_MS)
}

/// Merges the fetches one refresh issued into the one call that answers them together.
///
/// The inbox read is the call's own verb, so a merge needs it, and a read that is the only one due
/// keeps its plain fetch.
pub(super) fn merge_refresh(effects: Vec<Effect>) -> Vec<Effect> {
    let inbox = effects.iter().any(|effect| {
        matches!(
            effect,
            Effect::Fetch {
                surface: Surface::Inbox,
                ..
            }
        )
    });
    if !inbox || effects.len() < 2 {
        return effects;
    }
    let mut reads = Vec::new();
    let mut page: Option<PageReads> = None;
    let mut kept = Vec::new();
    let page_of = |bot: BotId| PageReads {
        bot,
        conversation: None,
        show: None,
    };
    for effect in effects {
        match effect {
            Effect::Fetch {
                surface,
                bot,
                generation,
            } => {
                reads.push((surface, generation));
                page = page.or(bot.map(page_of));
            }
            Effect::FetchConversation {
                bot,
                conversation,
                generation,
            } => {
                reads.push((Surface::Chat, generation));
                page.get_or_insert_with(|| page_of(bot)).conversation = Some(conversation);
            }
            Effect::FetchShow { bot, generation } => {
                page.get_or_insert_with(|| page_of(bot)).show = Some(generation);
            }
            other => kept.push(other),
        }
    }
    kept.insert(0, Effect::FetchRefresh { reads, page });
    kept
}

/// Stores one read's reply and reconciles the selection and the overlay.
pub fn on_fetched(
    state: &mut State,
    surface: Surface,
    generation: u64,
    outcome: Result<Read, ReadError>,
) {
    // A reply to a fetch that a newer fetch has replaced says nothing about the surface now.
    if generation_of(state, surface) != generation {
        return;
    }
    set_in_flight(state, surface, false);
    keeping_selection(state, |state| on_read(state, surface, generation, outcome));
}

/// Runs a change that may draw other text under the selection, which then goes.
pub(super) fn keeping_selection(state: &mut State, change: impl FnOnce(&mut State)) {
    // A selection holds cells, so the text under it is read before and after the change: one that
    // moves other text under it clears it, and the release then copies nothing.
    let selected = state
        .selection
        .map(|selection| selection.text(&crate::selection::frame(state)));
    change(state);
    if let (Some(before), Some(selection)) = (selected, state.selection) {
        if selection.text(&crate::selection::frame(state)) != before {
            state.selection = None;
            state.press = None;
        }
    }
}

/// The lines of the page under a scrolled window, how far up it stands, and the first line the
/// window draws, absent at rest, where the window follows the newest line.
type ScrolledPage = Option<(usize, usize, Vec<ChatLine>)>;

fn scrolled_page(state: &State) -> ScrolledPage {
    let scroll = state.chat_view.scroll_from_bottom;
    (scroll > 0).then(|| {
        let width = chat_width(state);
        let lines = chat_lines(state, width);
        // The chip over a scrolled window counts the display lines above it, which is the first
        // line the window draws; a window at the very top opens on a blank. Any other window kind
        // keeps the old behavior, whose first row says nothing.
        let window = chat_window(state, width, chat_window_rows(state));
        let start = match window.first() {
            Some(ChatLine::Earlier(_, above) | ChatLine::EarlierLines(above)) => *above,
            Some(ChatLine::Blank) => 0,
            _ => usize::MAX,
        };
        (scroll, start, lines)
    })
}

/// Puts a scrolled window back over the lines it drew, whatever a change added or took away above
/// or below them. A window that was moved since stays where it was moved to.
fn hold_page(state: &mut State, before: ScrolledPage) {
    let scroll = state.chat_view.scroll_from_bottom;
    let Some((_, start, before)) = before.filter(|(was, _, _)| *was == scroll) else {
        return;
    };
    let after = chat_lines(state, chat_width(state));
    if after == before {
        return;
    }
    let end = before.len().saturating_sub(scroll);
    let pairs = before.iter().zip(&after);
    let same_above = pairs.take_while(|(old, new)| old == new).count();
    let pairs = before.iter().rev().zip(after.iter().rev());
    let same_below = pairs.take_while(|(old, new)| old == new).count();
    // The change stands at or above the window's first line, so the way up from the foot is the
    // same. A change that begins inside the window goes to the anchor below instead, which keeps
    // the top row where it stood.
    if end > same_above && scroll < same_below && same_above <= start {
        return;
    }
    // A read can change the page at both ends at once, so the last turn that opens over the
    // window's last line says where that line went. A kept row names its run and step, so it
    // finds itself again when a read lands its steps.
    let turn = before[..end]
        .iter()
        .rposition(|line| matches!(line, ChatLine::Head(_) | ChatLine::Kept(..)));
    let moved = turn.and_then(|at| Some((at, after.iter().position(|line| *line == before[at])?)));
    let end = moved.map_or(end, |(from, to)| end - from + to);
    // At rest the next line would take the window along, so a page that got shorter than the
    // window's place leaves it one line up.
    state.chat_view.scroll_from_bottom = after
        .len()
        .saturating_sub(end)
        .max(1)
        .min(chat_max_scroll(state));
    // The change can leave the kept place among the lines under the window at rest, which the
    // whole-transcript viewer owns.
    off_rest_lines(state);
}

/// Runs a change of the page's lines under a window that keeps its place: a scrolled one draws the
/// lines it drew, and one that moved to show the open card still shows it.
pub(super) fn holding_page<T>(state: &mut State, change: impl FnOnce(&mut State) -> T) -> T {
    if super::overlay::follows_card(state) {
        let done = change(state);
        super::overlay::place_question(state);
        return done;
    }
    let before = uncovered(state, |state| scrolled_page(state));
    let done = change(state);
    uncovered(state, |state| hold_page(state, before));
    done
}

/// Runs a measure of the page as it stands once every layer over it is closed. A view that covers
/// the page draws in rows and columns of its own, which say nothing about the place under it.
fn uncovered<T>(state: &mut State, measure: impl FnOnce(&mut State) -> T) -> T {
    let live = state.live.take();
    let health = state.health.take();
    let help = state.help.take();
    let permissions = state.permissions.take();
    let elsewhere = state.elsewhere.take();
    let measured = measure(state);
    state.live = live;
    state.health = health;
    state.help = help;
    state.permissions = permissions;
    state.elsewhere = elsewhere;
    measured
}

/// Stores one read's reply, once `on_fetched` has matched its generation.
pub(super) fn on_read(
    state: &mut State,
    surface: Surface,
    generation: u64,
    outcome: Result<Read, ReadError>,
) {
    // A card the page moved to show stays in view when the conversation lands under it, so a
    // question opened before its bot's turns had loaded is not pushed off by the newer ones.
    let follow = surface == Surface::Chat && super::overlay::follows_card(state);
    // A transcript read that lands while the window is scrolled keeps the window where it was, so
    // the lines the read added above it do not move it.
    let before = match surface == Surface::Chat && outcome.is_ok() {
        true => uncovered(state, |state| scrolled_page(state)),
        false => None,
    };
    match outcome {
        Ok(read) => {
            let snapshot = rows_snapshot(state, surface);
            // The rows as they stood, so an answered item a read no longer lists stays drawn.
            let previous = if surface == Surface::Inbox {
                std::mem::take(&mut state.inbox.rows)
            } else {
                Vec::new()
            };
            store_read(state, surface, read.payload);
            // The first read of a conversation sets the history from its own human lines, so Up
            // recalls what was said rather than only what this session sent.
            if surface == Surface::Chat {
                seed_history(state);
            }
            match read.warning {
                Some(text) => {
                    state.last_error = Some(StatusLine {
                        source: Source::Read(surface),
                        text,
                    });
                }
                None => {
                    if matches!(&state.last_error, Some(line) if line.source == Source::Read(surface))
                    {
                        state.last_error = None;
                    }
                }
            }
            if surface == Surface::Inbox {
                keep_answered_rows(state, generation, previous);
            }
            // A status read is the only one that names the own identity, so it filters every pane.
            if surface == Surface::Status {
                learn_identity(state);
            }
            keep_own_rows(state);
            if surface == Surface::Status {
                add_defined_bots(state);
            }
            // Any read can drop another identity's status rows, so the trusted aliases are worked
            // out again once the rows are final.
            crate::state::rebuild_aliases(state);
            // A read that finds rows the surface did not hold is news, so the next poll waits five
            // seconds. The comparison runs after the own-rows filter, so another checkout's rows do
            // not count as news.
            if rows_changed(state, &snapshot) {
                state.quiet = false;
            }
            // The header line, the bell and the title count the same rows, so the count is taken once
            // the read's rows are final.
            if surface == Surface::Inbox {
                state.open_count = Some(open_count(state));
            }
        }
        Err(error) => {
            // A failed read is not a quiet poll, so the next one comes sooner.
            state.quiet = false;
            mark_read_failed(state, surface, error.line.clone());
            // The surface keeps the raw line for its fields, and the status row says it in words.
            state.last_error = Some(StatusLine {
                source: Source::Read(surface),
                text: read_failure_text(&error.line),
            });
        }
    }
    uncovered(state, |state| hold_page(state, before));
    if follow {
        super::overlay::place_question(state);
    }
    if surface == Surface::Inbox {
        reconcile_overlay(state);
    }
    // A status read can drop a row an open prompt still names, so it moves now.
    if surface == Surface::Status {
        reconcile_overlay(state);
    }
}

/// The rows one surface held before a read landed, so the read's own rows can be compared to them.
pub(super) enum RowsSnapshot {
    /// The `status --json` rows.
    Status(StatusPayload),
    /// The `activity --json` groups.
    Activity(Vec<ActivityGroup>),
    /// The `inbox --json` items.
    Inbox(Vec<InboxItem>),
    /// The `routines --json` rows.
    Routines(Vec<Routine>),
    /// The `chat --transcript --json` messages.
    Chat(Transcript),
    /// The `list --json` rows.
    Board(Vec<BoardRow>),
}

/// The rows the surface holds now, cloned so a landed read can be compared to them.
pub(super) fn rows_snapshot(state: &State, surface: Surface) -> RowsSnapshot {
    match surface {
        Surface::Status => RowsSnapshot::Status(state.status.rows.clone()),
        Surface::Activity => RowsSnapshot::Activity(state.activity.rows.clone()),
        Surface::Inbox => RowsSnapshot::Inbox(state.inbox.rows.clone()),
        Surface::Routines => RowsSnapshot::Routines(state.routines.rows.clone()),
        Surface::Chat => RowsSnapshot::Chat(state.chat.rows.clone()),
        Surface::Board => RowsSnapshot::Board(state.board.rows.clone()),
    }
}

/// Whether the surface's rows differ from the snapshot taken before the read landed.
pub(super) fn rows_changed(state: &State, snapshot: &RowsSnapshot) -> bool {
    match snapshot {
        RowsSnapshot::Status(rows) => state.status.rows != *rows,
        RowsSnapshot::Activity(rows) => state.activity.rows != *rows,
        RowsSnapshot::Inbox(rows) => state.inbox.rows != *rows,
        RowsSnapshot::Routines(rows) => state.routines.rows != *rows,
        RowsSnapshot::Chat(rows) => state.chat.rows != *rows,
        RowsSnapshot::Board(rows) => state.board.rows != *rows,
    }
}

/// Sets the history from the conversation's own human lines the first time a bot's read lands.
///
/// A line equal to the one before it is stored once, so a repeated line does not fill the history.
/// A later read of the same bot leaves the history alone, so the lines sent since stay in it.
pub(super) fn seed_history(state: &mut State) {
    let bot = state.chat_view.bot.clone();
    if state.chat_view.history_bot == bot {
        return;
    }
    let mut history: Vec<String> = Vec::new();
    for message in &state.chat.rows.messages {
        if message.role != Role::Human {
            continue;
        }
        if history.last() == Some(&message.text) {
            continue;
        }
        history.push(message.text.clone());
    }
    state.chat_view.history = history;
    state.chat_view.history_bot = bot;
    state.chat_view.history_index = None;
}

/// The generation the newest fetch for this surface was issued at.
pub(super) fn generation_of(state: &State, surface: Surface) -> u64 {
    match surface {
        Surface::Status => state.status.generation,
        Surface::Activity => state.activity.generation,
        Surface::Inbox => state.inbox.generation,
        Surface::Routines => state.routines.generation,
        Surface::Chat => state.chat.generation,
        Surface::Board => state.board.generation,
    }
}

/// Marks whether a fetch for this surface is still out.
pub(super) fn set_in_flight(state: &mut State, surface: Surface, in_flight: bool) {
    match surface {
        Surface::Status => state.status.in_flight = in_flight,
        Surface::Activity => state.activity.in_flight = in_flight,
        Surface::Inbox => state.inbox.in_flight = in_flight,
        Surface::Routines => state.routines.in_flight = in_flight,
        Surface::Chat => state.chat.in_flight = in_flight,
        Surface::Board => state.board.in_flight = in_flight,
    }
}

/// Puts a finished run on the status row. A failure still in its window holds the line against
/// runs that only finished well, which join its count, and a newer failure replaces it. A line that
/// already names the same bot and outcome keeps its own window, because a chat send names its run
/// when it returns and the Activity read that sees the same run finish comes later.
pub(super) fn note_finished(state: &mut State, fresh: Finished) {
    let now = state.now;
    if let Some(held) = &state.finished {
        if now < held.until && held.bot == fresh.bot && held.state == fresh.state && fresh.more == 0
        {
            return;
        }
    }
    state.finished = Some(match state.finished.take() {
        Some(held)
            if held.state == RunState::Failed
                && now < held.until
                && fresh.state != RunState::Failed =>
        {
            Finished {
                more: held.more + fresh.more + 1,
                ..held
            }
        }
        _ => fresh,
    });
}

/// The clock difference a run's start may show against the send that started it.
const SEND_SLACK_MS: EpochMs = 2_000;

/// The send's announcement with its run named: the first run of its bot, at work in the last read
/// or listed in this one, that began no earlier than the send. A run already named stays.
fn name_send_run(
    mut announced: Announced,
    before: &[ActivityGroup],
    after: &[ActivityGroup],
) -> Announced {
    if announced.run.is_some() {
        return announced;
    }
    let began_after_send = |row: &ActivityRow| match announced.since {
        Some(since) => parse_utc(&row.at).is_some_and(|at| at + SEND_SLACK_MS >= since),
        None => true,
    };
    let rows = |groups: &[ActivityGroup]| -> Vec<ActivityRow> {
        groups
            .iter()
            .flat_map(|group| group.rows.iter())
            .filter(|row| row.bot_id == announced.bot && row.run_id.is_some())
            .cloned()
            .collect()
    };
    let working_before = rows(before)
        .into_iter()
        .filter(|row| row.state == RunState::Working);
    let run = working_before
        .chain(rows(after))
        .find(|row| began_after_send(row))
        .and_then(|row| row.run_id);
    announced.run = run;
    announced
}

/// The groups of a read with one bot's run left out, so comparing two reads skips that run.
fn without_run(groups: &[ActivityGroup], bot: &str, run: &str) -> Vec<ActivityGroup> {
    groups
        .iter()
        .map(|group| ActivityGroup {
            rows: group
                .rows
                .iter()
                .filter(|row| !(row.bot_id == bot && row.run_id.as_deref() == Some(run)))
                .cloned()
                .collect(),
            ..group.clone()
        })
        .collect()
}

/// Stores a successful read's payload when it belongs to this surface.
pub(super) fn store_read(state: &mut State, surface: Surface, payload: Payload) {
    let now = state.now;
    match surface {
        Surface::Status => {
            if let Payload::Status(rows) = payload {
                state.status.rows = rows;
            }
            state.status.last_ok_at = Some(now);
            state.status.error = None;
        }
        Surface::Activity => {
            if let Payload::Activity(rows) = payload {
                // A run that finished between two reads is news the rows alone would not say,
                // except the run a chat send already named when it returned.
                let announced = state
                    .announced
                    .take()
                    .map(|announced| name_send_run(announced, &state.activity.rows, &rows));
                let before = match announced
                    .as_ref()
                    .and_then(|a| a.run.as_ref().map(|r| (a, r)))
                {
                    Some((announced, run)) => {
                        without_run(&state.activity.rows, &announced.bot, run)
                    }
                    None => state.activity.rows.clone(),
                };
                if let Some(fresh) = finished_run(&before, &rows, now) {
                    note_finished(state, fresh);
                }
                // The note waits only while the send's own run is still at work.
                state.announced = announced.filter(|announced| {
                    rows.iter().flat_map(|group| group.rows.iter()).any(|row| {
                        row.bot_id == announced.bot
                            && row.run_id.is_some()
                            && row.run_id == announced.run
                            && row.state == RunState::Working
                    })
                });
                state.activity.rows = rows;
            }
            state.activity.last_ok_at = Some(now);
            state.activity.error = None;
        }
        Surface::Inbox => {
            if let Payload::Inbox(rows) = payload {
                state.inbox.rows = rows;
            }
            state.inbox.last_ok_at = Some(now);
            state.inbox.error = None;
        }
        Surface::Routines => {
            if let Payload::Routines(rows) = payload {
                state.routines.rows = rows;
            }
            state.routines.last_ok_at = Some(now);
            state.routines.error = None;
        }
        Surface::Chat => {
            if let Payload::Chat(rows) = payload {
                // The page draws one bot's story, so a turn addressed to another bot stays on
                // that bot's page.
                state.chat.rows = match state.chat_view.bot.as_ref() {
                    Some(bot) => crate::state::own_turns(rows, bot),
                    None => rows,
                };
            }
            state.chat.last_ok_at = Some(now);
            state.chat.error = None;
        }
        Surface::Board => {
            if let Payload::Board(rows) = payload {
                // A bot the board no longer names is gone, so its tab closes with it.
                super::tabs::reconcile(state, &rows);
                state.board.rows = rows;
            }
            state.board.last_ok_at = Some(now);
            state.board.error = None;
        }
    }
}

/// Records one failed read's composed line on its surface.
pub(super) fn mark_read_failed(state: &mut State, surface: Surface, line: String) {
    match surface {
        Surface::Status => state.status.error = Some(line),
        Surface::Activity => state.activity.error = Some(line),
        Surface::Inbox => state.inbox.error = Some(line),
        Surface::Routines => state.routines.error = Some(line),
        Surface::Chat => state.chat.error = Some(line),
        Surface::Board => state.board.error = Some(line),
    }
}

/// Issues one fetch for a surface that is not already in flight.
pub(super) fn issue_fetch<T>(
    remote: &mut Remote<T>,
    surface: Surface,
    bot: Option<BotId>,
) -> Option<Effect> {
    if remote.in_flight {
        return None;
    }
    remote.generation += 1;
    remote.in_flight = true;
    Some(Effect::Fetch {
        surface,
        bot,
        generation: remote.generation,
    })
}

/// Issues the chat read of the chosen conversation: the named one when one was chosen, the bot's
/// own otherwise.
pub(super) fn issue_chat_fetch(state: &mut State) -> Option<Effect> {
    let bot = state.chat_view.bot.clone()?;
    let conversation = match state.chat_view.conversation.clone() {
        Some(conversation) => conversation,
        None => return issue_fetch(&mut state.chat, Surface::Chat, Some(bot)),
    };
    if state.chat.in_flight {
        return None;
    }
    state.chat.generation += 1;
    state.chat.in_flight = true;
    Some(Effect::FetchConversation {
        bot,
        conversation,
        generation: state.chat.generation,
    })
}

/// Issues the reads of the chosen bot's page: its chat read, then its timeline read.
///
/// A send's reply reads the transcript alone, since the line it appended is all that changed for
/// the conversation, and the poll brings the runs and questions behind it.
pub(super) fn issue_page_fetch(state: &mut State) -> Vec<Effect> {
    let Some(bot) = state.chat_view.bot.clone() else {
        return Vec::new();
    };
    let mut effects: Vec<Effect> = issue_chat_fetch(state).into_iter().collect();
    effects.extend(issue_show_fetch(state, bot));
    effects
}

/// Issues the run detail read the panel's preview keeps for the shown bot's last run, when the
/// panel holds the keys on it and no read of that run is held yet. The read is the one the health
/// sheet issues, so the preview draws its delivery block without the sheet open. A read already
/// held for the run — in flight, landed or failed — is kept and not asked again, and a run the
/// status read names next replaces the one held.
pub(super) fn issue_preview_run_fetch(state: &mut State) -> Vec<Effect> {
    if !page_previewed(state) {
        return Vec::new();
    }
    let run_id = shown_last_run_id(state).to_string();
    if run_id.is_empty() {
        return Vec::new();
    }
    if state
        .preview_run
        .as_ref()
        .is_some_and(|read| read.run_id == run_id)
    {
        return Vec::new();
    }
    state.preview_run = Some(RunRead {
        run_id: run_id.clone(),
        ..RunRead::default()
    });
    vec![Effect::FetchRun { run_id }]
}

/// Issues the timeline read of one bot, unless a read of that same bot is already out. A read of
/// another bot supersedes the one out, so the page of the bot shown now is never kept waiting.
fn issue_show_fetch(state: &mut State, bot: BotId) -> Option<Effect> {
    let timelines = &mut state.timelines;
    if timelines.in_flight && timelines.asked.as_deref() == Some(bot.0.as_str()) {
        return None;
    }
    timelines.generation += 1;
    timelines.in_flight = true;
    timelines.asked = Some(bot.0.clone());
    Some(Effect::FetchShow {
        bot,
        generation: timelines.generation,
    })
}

/// Stores one timeline read's reply under its bot. A failed read keeps the bot's last good payload,
/// which the page then marks stale, and says nothing on the status row: the page names the failure
/// where the timeline would draw.
pub fn on_shown(state: &mut State, bot: BotId, generation: u64, outcome: Result<Read, ReadError>) {
    if generation != state.timelines.generation {
        return;
    }
    state.timelines.in_flight = false;
    // The timeline's entries stand on the page beside the card, so a card the page moved to show
    // stays in view when they land.
    holding_page(state, |state| {
        let read_bot = bot.0.clone();
        let shown = state.timelines.by_bot.entry(bot.0).or_default();
        match outcome {
            Ok(Read {
                payload: Payload::Timeline(payload),
                ..
            }) => {
                shown.payload = Some(payload);
                shown.error = None;
                // A read issued after the answer says how its question stands now, so it is
                // believed again even where another device reopened or answered it.
                for said in &mut state.last_said {
                    if said.bot == read_bot && said.page_due.is_some_and(|due| generation > due) {
                        said.page_due = None;
                    }
                }
            }
            Ok(_) => {}
            Err(error) => shown.error = Some(error.line),
        }
    });
    // The page read can name an answer or an ending that the older questions read did not, so an
    // open card turns over with it rather than standing open.
    reconcile_overlay(state);
}

/// Keeps the answered marks a read issued after the answer can clear, and the rows they mark.
pub(super) fn keep_answered_rows(state: &mut State, generation: u64, previous: Vec<InboxItem>) {
    state
        .answered
        .retain(|mark| mark.inbox_generation >= generation);
    let mut carried = Vec::new();
    for mark in &state.answered {
        if state.inbox.rows.iter().any(|item| item.id == mark.id) {
            continue;
        }
        if let Some(item) = previous.iter().find(|item| item.id == mark.id) {
            carried.push(item.clone());
        }
    }
    state.inbox.rows.extend(carried);
}

/// A path with one trailing slash removed, so two spellings of one checkout compare equal.
pub(super) fn trim_slash(path: &str) -> &str {
    path.strip_suffix('/').unwrap_or(path)
}

/// The identity of the status bot row whose path is the checkout, absent when no row names it.
pub fn own_identity(status: &StatusPayload, checkout: &str) -> Option<String> {
    let wanted = trim_slash(checkout);
    status
        .rows
        .iter()
        .filter(|row| row.kind == "bot" && !row.identity.is_empty())
        .find(|row| {
            row.path
                .as_deref()
                .is_some_and(|path| trim_slash(path) == wanted)
        })
        .map(|row| row.identity.clone())
}

/// Whether the last status read named the checkout it was made from, so every row of another
/// identity is dropped even while the checkout has no identity of its own.
pub(super) fn scoped(state: &State) -> bool {
    state.status.rows.checkout.is_some()
}

/// Reads the own identity and the foreign items out of the status rows the last read stored.
///
/// A payload that names the checkout gives the identity outright. An older payload leaves it to the
/// bot row whose path is the checkout.
pub(super) fn learn_identity(state: &mut State) {
    let own = match &state.status.rows.checkout {
        Some(scope) => scope.identity.clone(),
        None => state
            .checkout
            .as_deref()
            .and_then(|checkout| own_identity(&state.status.rows, checkout)),
    };
    state.foreign_items = if own.is_some() || scoped(state) {
        state
            .status
            .rows
            .rows
            .iter()
            .filter(|row| row.kind == "needs-you" && own.as_deref() != Some(row.identity.as_str()))
            .filter_map(|row| row.item_id.clone().map(ItemId))
            .collect()
    } else {
        Vec::new()
    };
    state.own_identity = own;
}

/// Adds a bot row for every bot the checkout defines that the status read lists no row for, a bot
/// that has never run or been installed, so the column of bots names every bot the repository
/// holds. The row carries no run, so the column draws it last with its idle mark.
pub(super) fn add_defined_bots(state: &mut State) {
    let Some(scope) = state.status.rows.checkout.clone() else {
        return;
    };
    let identity = state.own_identity.clone().unwrap_or_default();
    for bot in scope.bots {
        let listed = state
            .status
            .rows
            .rows
            .iter()
            .any(|row| row.kind == "bot" && row.bot_id == bot);
        if !listed {
            state.status.rows.rows.push(crate::model::StatusRow {
                kind: "bot".to_string(),
                identity: identity.clone(),
                bot_id: bot,
                state: "never-run".to_string(),
                ..crate::model::StatusRow::default()
            });
        }
    }
}

/// Drops every row the last status read places under another identity, so no pane names one.
pub(super) fn keep_own_rows(state: &mut State) {
    if state.own_identity.is_none() && !scoped(state) {
        return;
    }
    let own = state.own_identity.clone();
    let mine = |identity: &str| own.as_deref() == Some(identity);
    state.status.rows.rows.retain(|row| mine(&row.identity));
    for group in &mut state.activity.rows {
        group.rows.retain(|row| mine(&row.identity));
    }
    state.activity.rows.retain(|group| !group.rows.is_empty());
    let foreign = &state.foreign_items;
    state.inbox.rows.retain(|item| !foreign.contains(&item.id));
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::super::test_support::*;
    use super::*;
    use crate::keys::Key;
    use crate::model::ActivityRow;
    use crate::model::StatusRow;
    use crate::state::{
        AnswerOk, ChatOk, FailKind, Msg, PaneState, Phase, Scope, Size, Verb, FINISHED_MS,
    };
    use crate::update::update;

    /// The one call of a refresh with every surface in it, all at one generation.
    fn merged(generation: u64, page: Option<PageReads>) -> Effect {
        Effect::FetchRefresh {
            reads: vec![
                (Surface::Inbox, generation),
                (Surface::Activity, generation),
                (Surface::Status, generation),
                (Surface::Board, generation),
            ],
            page,
        }
    }

    /// The board is read on every refresh and its fixture lands every bot once; a failed board read keeps the rows of the last good one
    /// and names the failure, which the panel marks stale.
    #[test]
    fn the_board_reads_on_each_refresh_and_a_failure_keeps_its_rows() {
        let mut state = State { ..State::default() };
        let effects = update(&mut state, Msg::Tick { now: 0 });
        assert!(effects.contains(&merged(1, None)), "{effects:?}");
        let payload = crate::cli::parse_payload(
            Surface::Board,
            include_str!("../../tests/fixtures/payloads/board.json"),
        )
        .expect("the board fixture parses");
        deliver(&mut state, Surface::Board, 1, payload);
        let ids: Vec<&str> = state.board.rows.iter().map(|row| row.id.as_str()).collect();
        assert_eq!(ids, ["digest", "hello", "nightly-report", "archive"]);
        assert!(!state.board.in_flight);

        state.board.generation = 2;
        on_fetched(
            &mut state,
            Surface::Board,
            2,
            Err(ReadError {
                kind: FailKind::Exit(1),
                line: "bots: index locked".to_string(),
            }),
        );
        assert_eq!(
            state.board.rows.len(),
            4,
            "the failed read keeps the last rows"
        );
        assert!(state.board.error.is_some());
        let look = crate::style::look::Look::new(
            &crate::style::sheet::SHEET,
            crate::style::look::Tier::C16,
            false,
            false,
        );
        let title: String = crate::screens::bot_panel::title(&state, &look)
            .spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect();
        assert!(title.ends_with("stale"), "{title:?}");
    }

    #[test]
    fn stale_generation_is_dropped() {
        let mut state = State {
            inbox: Remote {
                generation: 2,
                in_flight: true,
                ..Remote::default()
            },
            ..State::default()
        };
        let before = state.inbox.clone();
        on_fetched(&mut state, Surface::Inbox, 1, inbox_read(vec![item("a")]));
        assert_eq!(state.inbox.rows, before.rows);
        assert!(state.inbox.in_flight);
        assert_eq!(state.inbox.last_ok_at, before.last_ok_at);

        on_fetched(&mut state, Surface::Inbox, 2, inbox_read(vec![item("a")]));
        assert_eq!(state.inbox.rows, vec![item("a")]);
        assert!(!state.inbox.in_flight);
    }

    /// Every read pass takes the inbox, Activity, the status and the board in one call.
    #[test]
    fn refresh_reads_activity_on_every_tab() {
        let mut state = State { ..State::default() };
        let effects = update(&mut state, Msg::Tick { now: 0 });
        assert_eq!(
            effects,
            vec![merged(1, None), Effect::FetchGrants { generation: 1 },]
        );
        assert_eq!(state.next_poll_at, 5000);

        let mut state = State { ..State::default() };
        let effects = update(&mut state, Msg::Tick { now: 0 });
        assert_eq!(
            effects,
            vec![merged(1, None), Effect::FetchGrants { generation: 1 },]
        );
    }

    /// The poll reads the grants on its first pass and then at most every thirty seconds.
    #[test]
    fn the_poll_reads_the_grants_at_most_every_thirty_seconds() {
        let mut state = State::default();
        let grants = |effects: &[Effect]| {
            effects
                .iter()
                .filter(|effect| matches!(effect, Effect::FetchGrants { .. }))
                .count()
        };
        assert_eq!(grants(&refresh(&mut state)), 1);
        state.grants.in_flight = false;
        state.now = 10_000;
        assert_eq!(grants(&refresh(&mut state)), 0);
        state.now = 30_000;
        assert_eq!(grants(&refresh(&mut state)), 1);
    }

    #[test]
    fn in_flight_surface_is_not_fetched_twice() {
        let mut state = State { ..State::default() };
        let first = update(&mut state, Msg::Tick { now: 0 });
        assert_eq!(
            first,
            vec![merged(1, None), Effect::FetchGrants { generation: 1 },]
        );

        let second = update(&mut state, Msg::Tick { now: 5000 });
        assert!(second.is_empty());

        on_fetched(&mut state, Surface::Inbox, 1, inbox_read(vec![item("a")]));
        let third = update(&mut state, Msg::Tick { now: 15000 });
        assert_eq!(
            third,
            vec![Effect::Fetch {
                surface: Surface::Inbox,
                bot: None,
                generation: 2,
            }]
        );
    }

    /// One refresh reads everything it has due in one call, the shown bot's page included.
    #[test]
    fn pf_06_refresh_merges_the_due_reads_into_one_call() {
        let mut state = State {
            checkout: Some("/r/hello".to_string()),
            ..State::default()
        };
        state.status.last_ok_at = Some(0);
        let effects = refresh(&mut state);
        assert_eq!(
            effects,
            vec![merged(1, None), Effect::FetchGrants { generation: 1 },]
        );

        let mut state = State {
            checkout: Some("/r/hello".to_string()),
            ..State::default()
        };
        state.status.last_ok_at = Some(0);
        state.chat_view.bot = Some(BotId("hello".to_string()));
        let effects = refresh(&mut state);
        assert_eq!(
            effects,
            vec![
                Effect::FetchRefresh {
                    reads: vec![
                        (Surface::Inbox, 1),
                        (Surface::Activity, 1),
                        (Surface::Status, 1),
                        (Surface::Board, 1),
                        (Surface::Chat, 1),
                    ],
                    page: Some(PageReads {
                        bot: BotId("hello".to_string()),
                        conversation: None,
                        show: Some(1),
                    }),
                },
                Effect::FetchGrants { generation: 1 },
            ]
        );

        let mut state = State {
            checkout: Some("/r/hello".to_string()),
            ..State::default()
        };
        state.status.last_ok_at = Some(0);
        state.inbox.in_flight = true;
        let effects = refresh(&mut state);
        assert_eq!(
            effects,
            vec![
                Effect::Fetch {
                    surface: Surface::Activity,
                    bot: None,
                    generation: 1,
                },
                Effect::Fetch {
                    surface: Surface::Status,
                    bot: None,
                    generation: 1,
                },
                Effect::Fetch {
                    surface: Surface::Board,
                    bot: None,
                    generation: 1
                },
                Effect::FetchGrants { generation: 1 },
            ]
        );
    }

    /// A screen whose reads find nothing new polls every ten seconds, and a key, a landed write or
    /// a read that finds new rows brings the five-second poll back.
    #[test]
    fn pf_06_a_quiet_screen_polls_every_ten_seconds() {
        let mut state = State {
            checkout: Some("/r/hello".to_string()),
            ..State::default()
        };
        state.status.last_ok_at = Some(0);
        let effects = refresh(&mut state);
        assert_eq!(state.next_poll_at, 5_000);
        let reads = match &effects[0] {
            Effect::FetchRefresh { reads, .. } => reads.clone(),
            other => panic!("a refresh issues one merged call, got {other:?}"),
        };
        for (surface, generation) in reads {
            on_fetched(&mut state, surface, generation, unchanged(surface));
        }

        let effects = update(&mut state, Msg::Tick { now: 5_000 });
        assert_eq!(effects, vec![merged(2, None)]);
        assert_eq!(state.next_poll_at, 15_000);

        state.now = 6_000;
        let effects = update(&mut state, Msg::Key(Key::Char('z')));
        assert!(effects.is_empty());
        assert_eq!(state.next_poll_at, 11_000);
        assert!(!state.quiet);

        // Every read is still out, so this refresh issues nothing and the screen is quiet again.
        update(&mut state, Msg::Tick { now: 11_000 });
        assert_eq!(state.next_poll_at, 16_000);
        assert!(state.quiet);
        on_fetched(&mut state, Surface::Inbox, 2, inbox_read(vec![item("a")]));
        assert!(!state.quiet);
        let effects = update(&mut state, Msg::Tick { now: 16_000 });
        assert!(!effects.is_empty());
        assert_eq!(state.next_poll_at, 21_000);
    }

    /// The page of a named conversation joins the call with that name, and a page read still out
    /// stays out of it.
    #[test]
    fn the_merged_call_names_the_conversation_and_only_the_page_reads_due() {
        let bot = BotId("hello".to_string());
        let mut state = State {
            checkout: Some("/r/hello".to_string()),
            ..State::default()
        };
        state.status.last_ok_at = Some(0);
        state.chat_view.bot = Some(bot.clone());
        state.chat_view.conversation = Some("plans".to_string());
        let page_of = |effects: Vec<Effect>| match effects.into_iter().next() {
            Some(Effect::FetchRefresh { reads, page }) => (reads, page),
            other => panic!("a refresh issues one merged call, got {other:?}"),
        };
        let (reads, page) = page_of(refresh(&mut state));
        assert!(reads.contains(&(Surface::Chat, 1)), "{reads:?}");
        assert_eq!(
            page,
            Some(PageReads {
                bot: bot.clone(),
                conversation: Some("plans".to_string()),
                show: Some(1),
            })
        );

        // The transcript is still out, so the next call reads the timeline alone for the page.
        on_fetched(&mut state, Surface::Inbox, 1, unchanged(Surface::Inbox));
        state.timelines.in_flight = false;
        let (reads, page) = page_of(refresh(&mut state));
        assert!(
            !reads.iter().any(|(surface, _)| *surface == Surface::Chat),
            "{reads:?}"
        );
        assert_eq!(
            page,
            Some(PageReads {
                bot,
                conversation: None,
                show: Some(2),
            })
        );
    }

    /// A screen nobody touches for five minutes polls every thirty seconds, never while a send is
    /// out, and the first key reads at once.
    #[test]
    fn a_screen_left_alone_polls_every_thirty_seconds() {
        let mut state = State {
            checkout: Some("/r/hello".to_string()),
            ..State::default()
        };
        state.status.last_ok_at = Some(0);
        refresh(&mut state);
        let wait = |state: &mut State, now: EpochMs| {
            state.now = now;
            state.quiet = true;
            refresh(state);
            state.next_poll_at - now
        };
        assert_eq!(wait(&mut state, 299_999), 10_000);
        assert_eq!(wait(&mut state, 300_000), 30_000);

        // A read that finds something new brings the short wait back.
        state.quiet = false;
        refresh(&mut state);
        assert_eq!(state.next_poll_at, 305_000);

        state.chat_view.sending = Some(crate::state::ChatSending {
            bot: BotId("hello".to_string()),
            text: "go".to_string(),
            removed: 0,
            started_at: 0,
        });
        assert_eq!(wait(&mut state, 400_000), 10_000);
        state.chat_view.sending = None;

        assert_eq!(wait(&mut state, 500_000), 30_000);
        state.now = 510_000;
        update(&mut state, Msg::Key(Key::Char('z')));
        assert_eq!(state.next_poll_at, 510_000);
        assert_eq!(wait(&mut state, 511_000), 10_000);
    }

    /// A landed write is news, so the next poll comes in five seconds from now.
    #[test]
    fn pf_06_a_landed_write_pulls_the_next_poll_in() {
        let mut state = State {
            now: 20_000,
            next_poll_at: 30_000,
            quiet: true,
            ..State::default()
        };

        // An answer that landed.
        update(
            &mut state,
            Msg::Answered {
                id: ItemId("x".to_string()),
                text: "approve".to_string(),
                scope: Scope::Once,
                outcome: Ok(AnswerOk { warning: None }),
            },
        );
        assert_eq!(state.next_poll_at, 25_000);
        assert!(!state.quiet);

        // A verb that landed.
        state.now = 20_000;
        state.next_poll_at = 30_000;
        state.quiet = true;
        update(
            &mut state,
            Msg::VerbSent {
                verb: Verb::Pause,
                bot: BotId("digest".to_string()),
                outcome: Ok(AnswerOk { warning: None }),
            },
        );
        assert_eq!(state.next_poll_at, 25_000);
        // A landed verb reads again at once, and that refresh sets the screen quiet with the poll it
        // just scheduled, so the shorter wait is what the assertion above reads.
        assert!(state.quiet);

        // A chat send that landed.
        state.now = 20_000;
        state.next_poll_at = 30_000;
        state.quiet = true;
        update(
            &mut state,
            Msg::ChatSent {
                bot: BotId("hello".to_string()),
                conversation: None,
                text: "hi".to_string(),
                outcome: Ok(ChatOk {
                    code: 0,
                    warning: None,
                }),
            },
        );
        assert_eq!(state.next_poll_at, 25_000);
        assert!(!state.quiet);
    }

    /// A status read that carries another checkout's row is not news, because the own-rows filter
    /// drops it before the comparison.
    #[test]
    fn pf_06_another_checkouts_rows_are_not_news() {
        let mut state = State {
            checkout: Some("/r/hello".to_string()),
            ..State::default()
        };
        let payload = StatusPayload {
            rows: vec![
                StatusRow {
                    kind: "bot".to_string(),
                    identity: "own/hello".to_string(),
                    path: Some("/r/hello".to_string()),
                    ..StatusRow::default()
                },
                StatusRow {
                    kind: "bot".to_string(),
                    identity: "other/far".to_string(),
                    path: Some("/r/far".to_string()),
                    ..StatusRow::default()
                },
            ],
            ..StatusPayload::default()
        };
        state.status.generation = 1;
        deliver(
            &mut state,
            Surface::Status,
            1,
            Payload::Status(payload.clone()),
        );
        assert_eq!(state.own_identity, Some("own/hello".to_string()));

        state.quiet = true;
        state.status.generation = 2;
        deliver(&mut state, Surface::Status, 2, Payload::Status(payload));
        assert!(state.quiet);
    }

    #[test]
    fn failed_fetch_keeps_rows() {
        let mut state = State {
            inbox: Remote {
                generation: 1,
                ..Remote::default()
            },
            ..State::default()
        };
        on_fetched(
            &mut state,
            Surface::Inbox,
            1,
            inbox_read(vec![item("a"), item("b")]),
        );
        state.inbox.generation = 2;
        let line = "bots: inbox --json exited 1: index locked".to_string();
        on_fetched(
            &mut state,
            Surface::Inbox,
            2,
            Err(ReadError {
                kind: FailKind::Exit(1),
                line: line.clone(),
            }),
        );
        assert_eq!(state.inbox.rows.len(), 2);
        assert_eq!(state.inbox.error, Some(line.clone()));
        assert_eq!(
            state.last_error,
            Some(StatusLine {
                source: Source::Read(Surface::Inbox),
                text: line,
            })
        );
        assert_eq!(state.inbox.pane_state(), PaneState::Stale);
    }

    #[test]
    fn clean_read_clears_only_its_own_line() {
        let mut state = State {
            status: Remote {
                generation: 1,
                ..Remote::default()
            },
            last_error: Some(StatusLine {
                source: Source::Answer,
                text: "bots: answer-not-approver".to_string(),
            }),
            ..State::default()
        };
        on_fetched(
            &mut state,
            Surface::Status,
            1,
            Ok(Read {
                payload: Payload::Status(StatusPayload::default()),
                warning: None,
            }),
        );
        assert_eq!(
            state.last_error,
            Some(StatusLine {
                source: Source::Answer,
                text: "bots: answer-not-approver".to_string(),
            })
        );

        state.status.generation = 2;
        state.last_error = Some(StatusLine {
            source: Source::Read(Surface::Status),
            text: "bots: status --json exited 1".to_string(),
        });
        on_fetched(
            &mut state,
            Surface::Status,
            2,
            Ok(Read {
                payload: Payload::Status(StatusPayload::default()),
                warning: None,
            }),
        );
        assert_eq!(state.last_error, None);
    }

    /// A run id that differs is a different run, so only the same bot's same run id finishing
    /// is named.
    #[test]
    fn tx_08_finished_run_matches_by_bot_and_run() {
        let row = |run_id: &str, state: RunState| ActivityRow {
            bot_id: "hello".to_string(),
            state,
            run_id: Some(run_id.to_string()),
            ..ActivityRow::default()
        };
        let groups = |rows: Vec<ActivityRow>| {
            vec![ActivityGroup {
                id: "today".to_string(),
                title: "Today".to_string(),
                rows,
            }]
        };
        let now = 1_000_000;

        assert_eq!(
            finished_run(
                &groups(vec![row("r1", RunState::Working)]),
                &groups(vec![row("r2", RunState::Done)]),
                now
            ),
            None
        );
        assert_eq!(
            finished_run(
                &groups(vec![row("r1", RunState::Working)]),
                &groups(vec![row("r1", RunState::Failed)]),
                now
            ),
            Some(Finished {
                bot: "hello".to_string(),
                state: RunState::Failed,
                more: 0,
                until: now + FINISHED_MS,
            })
        );
    }

    /// A status read that names the own identity drops every foreign row before a pane draws it.
    #[test]
    fn foreign_identity_rows_reach_no_pane() {
        let mut state = State {
            checkout: Some("/r/hello".to_string()),
            ..State::default()
        };
        state.inbox.generation = 1;
        deliver(
            &mut state,
            Surface::Inbox,
            1,
            Payload::Inbox(inbox_payload()),
        );
        state.activity.generation = 1;
        deliver(
            &mut state,
            Surface::Activity,
            1,
            Payload::Activity(activity_payload()),
        );
        state.status.generation = 1;
        deliver(
            &mut state,
            Surface::Status,
            1,
            Payload::Status(status_payload()),
        );

        assert_eq!(state.own_identity, Some("own/hello".to_string()));
        assert_eq!(
            state
                .status
                .rows
                .rows
                .iter()
                .filter(|row| row.kind == "bot")
                .count(),
            1
        );
        assert!(!state
            .activity
            .rows
            .iter()
            .flat_map(|group| group.rows.iter())
            .any(|row| row.identity == "other/far"));
        assert!(!state.activity.rows.iter().any(|group| group.id == "done"));
        assert_eq!(state.inbox.rows.len(), 1);
        assert_eq!(state.inbox.rows[0].id, ItemId("O1".to_string()));

        state.activity.generation = 2;
        deliver(
            &mut state,
            Surface::Activity,
            2,
            Payload::Activity(activity_payload()),
        );
        assert!(!state
            .activity
            .rows
            .iter()
            .flat_map(|group| group.rows.iter())
            .any(|row| row.identity == "other/far"));
    }

    /// An overlay opened on a foreign item before the identity is known goes gone and answers nothing.
    #[test]
    fn foreign_item_cannot_be_answered() {
        let mut state = State {
            size: Size { cols: 80, rows: 24 },
            checkout: Some("/r/hello".to_string()),
            ..State::default()
        };
        state.inbox.generation = 1;
        deliver(
            &mut state,
            Surface::Inbox,
            1,
            Payload::Inbox(inbox_payload()),
        );

        let effects = crate::update::overlay::open_question(
            &mut state,
            &ItemId("F1".to_string()),
            crate::state::card::Opening::Asked,
        );
        let read = |effect: &Effect| matches!(effect, Effect::FetchRun { .. });
        assert!(effects.iter().all(read), "{effects:?}");
        assert_eq!(phase_of(&state), Some(Phase::Idle));

        state.activity.generation = 1;
        deliver(
            &mut state,
            Surface::Activity,
            1,
            Payload::Activity(activity_payload()),
        );
        state.status.generation = 1;
        deliver(
            &mut state,
            Surface::Status,
            1,
            Payload::Status(status_payload()),
        );
        assert_eq!(phase_of(&state), Some(Phase::Gone));

        for key in [Key::Char('y'), Key::Char('n')] {
            let effects = update(&mut state, Msg::Key(key));
            assert!(!answers(&effects), "{key:?} answered a foreign item");
        }

        let effects = update(&mut state, Msg::Key(Key::Esc));
        assert!(effects.is_empty());
        assert!(state.overlay.is_none());

        let effects = update(&mut state, Msg::Key(Key::Enter));
        assert!(effects.is_empty());
        assert!(state.overlay.is_none());
    }

    /// A checkout no status bot row names leaves the own identity unknown, so nothing is dropped.
    #[test]
    fn unknown_identity_keeps_every_row() {
        let mut state = State {
            checkout: Some("/elsewhere".to_string()),
            ..State::default()
        };
        state.inbox.generation = 1;
        deliver(
            &mut state,
            Surface::Inbox,
            1,
            Payload::Inbox(inbox_payload()),
        );
        state.activity.generation = 1;
        deliver(
            &mut state,
            Surface::Activity,
            1,
            Payload::Activity(activity_payload()),
        );
        state.status.generation = 1;
        deliver(
            &mut state,
            Surface::Status,
            1,
            Payload::Status(status_payload()),
        );

        assert_eq!(state.own_identity, None);
        assert_eq!(state.inbox.rows.len(), 2);
        assert_eq!(state.status.rows.rows.len(), 4);
        assert_eq!(state.activity.rows.len(), 2);
    }

    /// A show read of the same bot waits for the one out, a read of another bot supersedes it, and
    /// the superseded reply is dropped; a failure after a good read keeps the payload.
    #[test]
    fn show_read_supersedes_and_keeps_the_last_good_page() {
        use crate::model::TimelinePayload;

        let mut state = State::default();
        let hello = BotId("hello".to_string());
        let digest = BotId("digest".to_string());
        let first = issue_show_fetch(&mut state, hello.clone());
        assert_eq!(
            first,
            Some(Effect::FetchShow {
                bot: hello.clone(),
                generation: 1
            })
        );
        assert_eq!(issue_show_fetch(&mut state, hello.clone()), None);
        assert!(issue_show_fetch(&mut state, digest.clone()).is_some());

        let landed = |bot: &str| {
            Ok(Read {
                payload: Payload::Timeline(TimelinePayload {
                    bot_id: bot.to_string(),
                    ..TimelinePayload::default()
                }),
                warning: None,
            })
        };
        on_shown(&mut state, hello.clone(), 1, landed("hello"));
        assert!(
            state.timelines.of("hello").is_none(),
            "a superseded reply landed"
        );
        on_shown(&mut state, digest.clone(), 2, landed("digest"));
        assert!(!state.timelines.in_flight);

        assert!(issue_show_fetch(&mut state, digest.clone()).is_some());
        on_shown(
            &mut state,
            digest,
            3,
            Err(ReadError {
                kind: FailKind::Timeout,
                line: "bots-ui: show timed out after 10s".to_string(),
            }),
        );
        let shown = state
            .timelines
            .of("digest")
            .expect("the digest read is kept");
        assert!(
            shown.payload.is_some(),
            "a failed read dropped the last good page"
        );
        assert_eq!(
            shown.error.as_deref(),
            Some("bots-ui: show timed out after 10s")
        );
    }

    /// A read that lands more of the conversation keeps the chosen answer in view, so the next
    /// `Enter` still sends the answer on screen.
    #[test]
    fn a_page_read_keeps_the_chosen_answer_in_view() {
        for (cols, rows) in [(80, 16), (80, 12), (100, 40)] {
            let mut state = chosen_answer(cols, rows);
            assert!(answer_in_view(&mut state), "{cols}x{rows}");
            let generation = state.chat.generation;
            let read = Payload::Chat(crate::model::Transcript {
                messages: conversation(30),
                ..Default::default()
            });
            deliver(&mut state, Surface::Chat, generation, read);
            assert_eq!(state.chat.rows.messages.len(), 30, "the read landed");
            assert!(answer_in_view(&mut state), "{cols}x{rows}");
        }
    }
}
