// ───────────────────────────────────────────────────────────────────
// MODULE: Shell Actions
// ───────────────────────────────────────────────────────────────────

//! The shell's actions in the reducer: the palette, help, the health and settings lists and quit.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::keys::Action;
use crate::layout::palette::{help_visible, palette_visible};

use super::answers::send_verb;
use super::apply;
use super::lists::{open_bot, open_card, type_search};
use crate::state::status::{Toast, TOAST_MS};
use crate::state::{
    change_setting, menu_bot, palette_armed, palette_keys, palette_listed, pass_offer, picked_bot,
    picked_health, picked_setting, ChatMode, Command, Effect, Health, HealthPick, Help, MenuEntry,
    Palette, Payload, Read, ReadError, RunRead, State, PASS_HOURS,
};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Arms the first row of the open menu when an arrow is pressed with no row armed, so the move lands on a row
/// Enter runs.
pub(super) fn arm_first_row(state: &mut State) {
    if palette_listed(state).is_empty() {
        return;
    }
    if let Some(palette) = state.palette.as_mut() {
        palette.armed_by_move = true;
        palette.selected = 0;
    }
}

/// Moves the first row of the open help panel or health page by one row or one page, kept between
/// the first row and the last page.
pub(super) fn scroll_help(state: &mut State, up: bool, by: usize) {
    // The rows are the ones the panel draws, read before the panel is borrowed, so the last page
    // starts where a whole page of them still fits.
    let body = crate::layout::frame::body_rect(state);
    let main = crate::layout::palette::panels_main(state, body);
    // The health and settings lists move by their pick, so no page key scrolls them.
    if state.health.is_some() && !state.run_sheet() {
        return;
    }
    if state.health.is_some() {
        let placed = crate::layout::palette::health(state, main);
        let last = placed.rows.len().saturating_sub(placed.room);
        // The sheet stands above the composer, so a page is the rows it draws, never the whole
        // body, or a page step on a short screen would pass rows no frame ever showed.
        // Its last row may count the lines below, so a page is one row short of the room.
        let by = by.min(placed.room.saturating_sub(1).max(1));
        if let Some(health) = state.health.as_mut() {
            health.scroll = if up {
                health.scroll.saturating_sub(by)
            } else {
                health.scroll.saturating_add(by).min(last)
            };
        }
        return;
    }
    let placed = crate::layout::palette::help(state, main);
    let last = placed.rows.len().saturating_sub(placed.room);
    let by = by.min(placed.room.saturating_sub(1).max(1));
    if let Some(help) = state.help.as_mut() {
        help.scroll = if up {
            help.scroll.saturating_sub(by)
        } else {
            help.scroll.saturating_add(by).min(last)
        };
    }
}

/// The shell's own actions: the palette, the help panel and the quit a palette entry can run.
pub fn on_shell_action(state: &mut State, action: Action) -> Vec<Effect> {
    match action {
        Action::OpenPalette => {
            // Over the bots list the menu acts on the picked bot, so that bot is shown first. A
            // search that matches none leaves nothing to act on.
            let mut effects = Vec::new();
            if state.list_open && state.picked_elsewhere().is_none() {
                match picked_bot(state).map(str::to_string) {
                    Some(bot) if menu_bot(state).is_none_or(|shown| shown.0 != bot) => {
                        effects = super::lists::show_bot(state, &bot);
                    }
                    None if !state.bots_search.is_empty() => return Vec::new(),
                    _ => {}
                }
            }
            // A prompt on the card gives the keys up to the menu, keeping any typed answer for its
            // item, so the menu opens from the card as it does from everywhere else.
            if state.overlay.is_some() {
                super::overlay::on_overlay_action(state, Action::Close);
            }
            // A sheet hides the page whose keys the menu lists, so the menu opened from one closes
            // it and lists the page's commands, the same menu Ctrl+P opens everywhere else.
            state.help = None;
            state.health = None;
            super::live::close(state);
            super::permissions::close(state);
            state.timelines.stop_asks = None;
            state.chat_detail = false;
            state.palette = Some(Palette::default());
            // The grants change only on an answer or a permission taken back, and the menu lists the
            // shown bot's conversations, so both are read each time the menu opens: a conversation
            // started elsewhere is listed.
            effects.extend(issue_grants_fetch(state));
            effects.extend(super::chat::list_conversations(state));
            effects
        }
        Action::OpenHelp => {
            state.help = Some(Help::default());
            Vec::new()
        }
        // The page reads the status the screen already holds, so opening it starts no read.
        Action::OpenHealth => {
            state.health = Some(Health::default());
            Vec::new()
        }
        Action::HelpUp => {
            scroll_help(state, true, 1);
            Vec::new()
        }
        Action::HelpDown => {
            scroll_help(state, false, 1);
            Vec::new()
        }
        Action::HelpPageUp => {
            scroll_help(state, true, help_visible(state));
            Vec::new()
        }
        Action::HelpPageDown => {
            scroll_help(state, false, help_visible(state));
            Vec::new()
        }
        Action::PaletteUp => {
            // A row no match armed is armed by the first move, so the arrow never walks a list Enter ignores.
            if !palette_armed(state) {
                arm_first_row(state);
                return Vec::new();
            }
            if let Some(palette) = state.palette.as_mut() {
                palette.selected = palette.selected.saturating_sub(1);
                if palette.selected < palette.scroll {
                    palette.scroll = palette.selected;
                }
            }
            Vec::new()
        }
        Action::PaletteDown => {
            // A row no match armed is armed by the first move, so the arrow never walks a list Enter ignores.
            if !palette_armed(state) {
                arm_first_row(state);
                return Vec::new();
            }
            let count = palette_listed(state).len();
            let visible = palette_visible(state);
            if let Some(palette) = state.palette.as_mut() {
                if palette.selected + 1 < count {
                    palette.selected += 1;
                }
                if palette.selected >= palette.scroll + visible {
                    palette.scroll = palette.selected + 1 - visible;
                }
            }
            Vec::new()
        }
        Action::PaletteType(c) => {
            if let Some(palette) = state.palette.as_mut() {
                palette.filter.push(c);
                palette.selected = 0;
                palette.scroll = 0;
                palette.refusal = None;
                // The typed filter decides again which row Enter runs, so a move that armed the old list no longer holds.
                palette.armed_by_move = false;
            }
            Vec::new()
        }
        Action::PaletteDelete => {
            if let Some(palette) = state.palette.as_mut() {
                palette.filter.pop();
                palette.selected = 0;
                palette.scroll = 0;
                palette.refusal = None;
                // The shortened filter decides again which row Enter runs, so a move that armed the old list no longer holds.
                palette.armed_by_move = false;
            }
            Vec::new()
        }
        Action::PaletteRun => {
            // Where the menu rides under the input and the window leaves the list no row, no row
            // is drawn, so Enter runs nothing rather than a command no row shows. The menu stays
            // open, the filter stands and Esc still closes it; the docked panel keeps its rules.
            if crate::layout::slash_list::rides_under_input(state)
                && !crate::layout::slash_list::row_free(state)
            {
                return Vec::new();
            }
            // A filtered list that armed no row runs nothing on Enter, so a near match never sends a command.
            if !palette_armed(state) {
                return Vec::new();
            }
            let entries = palette_listed(state);
            let Some(selected) = state.palette.as_ref().map(|palette| palette.selected) else {
                return Vec::new();
            };
            let Some(entry) = entries.get(selected) else {
                return Vec::new();
            };
            match entry.command.clone() {
                // A verb waits on the confirm line, so one stray Enter never acts on a bot.
                Command::Verb(verb) => {
                    let confirm = menu_bot(state).map(|bot| (verb, bot));
                    if let Some(palette) = state.palette.as_mut() {
                        palette.confirm = confirm;
                    }
                    state.footer_unseen = true;
                    Vec::new()
                }
                Command::Key(label) => {
                    let action = palette_keys(state)
                        .into_iter()
                        .find(|(listed, _)| *listed == label)
                        .map(|(_, action)| action);
                    state.palette = None;
                    match action {
                        // The menu is the way back while the message box holds words, where the key
                        // does nothing.
                        Some(Action::TakeBack) => super::answers::take_back_newest(state),
                        Some(action @ Action::RenameConversation) => {
                            state.chat_view.mode = ChatMode::Main;
                            // The rename prompt draws on the page, so the list closes over it.
                            crate::state::close_list(state);
                            apply(state, action)
                        }
                        Some(action) => apply(state, action),
                        None => Vec::new(),
                    }
                }
                Command::Conversation(conversation) => {
                    state.palette = None;
                    match menu_bot(state) {
                        Some(bot) => super::chat::choose_conversation(state, bot, conversation),
                        None => Vec::new(),
                    }
                }
                Command::Bots => {
                    state.palette = None;
                    apply(state, Action::ToggleBotsList)
                }
                Command::Health => {
                    state.palette = None;
                    state.health = Some(Health::default());
                    Vec::new()
                }
                Command::Help => {
                    state.palette = None;
                    apply(state, Action::OpenHelp)
                }
                Command::Live => {
                    state.palette = None;
                    apply(state, Action::OpenLive)
                }
                Command::Transcript => {
                    state.palette = None;
                    apply(state, Action::OpenViewer)
                }
                Command::OlderSteps(run_id) => {
                    state.palette = None;
                    super::live::open(state, Some(run_id));
                    Vec::new()
                }
                Command::Settings => {
                    state.palette = None;
                    state.health = Some(Health {
                        settings: true,
                        ..Health::default()
                    });
                    Vec::new()
                }
                // The pass waits on its confirm line, since it says yes without a person after.
                // One whose card was not read to its end opens there with nothing chosen.
                Command::NoQuestions(id) if pass_offer(state).is_none_or(|it| it.id != id) => {
                    state.palette = None;
                    // A card opens on its page, so the list closes over it.
                    crate::state::close_list(state);
                    open_card(state, id)
                }
                Command::NoQuestions(id) => {
                    if let Some(palette) = state.palette.as_mut() {
                        palette.pass = Some(id);
                    }
                    state.footer_unseen = true;
                    Vec::new()
                }
                // The run's detail opens on the sheet the health page draws on, which reads it.
                Command::RunDetail(run_id) => {
                    state.palette = None;
                    state.health = Some(Health {
                        run: Some(RunRead {
                            run_id: run_id.clone(),
                            ..RunRead::default()
                        }),
                        ..Health::default()
                    });
                    vec![Effect::FetchRun { run_id }]
                }
                Command::Expired => {
                    state.palette = None;
                    if let Some(bot) = menu_bot(state) {
                        let open = &mut state.timelines.expired_open;
                        if !open.remove(&bot.0) {
                            open.insert(bot.0);
                        }
                    }
                    Vec::new()
                }
                Command::Ask => {
                    // The whole line is the ask, so a refusal stays in the menu with the line
                    // kept, and the operator mends it rather than types it again.
                    let line = state
                        .palette
                        .as_ref()
                        .map(|palette| palette.filter.clone())
                        .unwrap_or_default();
                    match crate::state::ask_line(state, &line) {
                        Ok((bots, text)) => {
                            state.palette = None;
                            let names: Vec<String> = bots
                                .iter()
                                .map(|bot| crate::state::bot_name(state, &bot.0))
                                .collect();
                            state.toast = Some(Toast {
                                text: crate::text::printable(&format!(
                                    "Asked {}",
                                    names.join(", ")
                                )),
                                failed: false,
                                until: state.now.saturating_add(TOAST_MS),
                            });
                            super::chat::send_asks(state, bots, &text)
                        }
                        Err(refusal) => {
                            if let Some(palette) = state.palette.as_mut() {
                                palette.refusal = Some(refusal);
                            }
                            Vec::new()
                        }
                    }
                }
                Command::Print => {
                    // The text is taken at exit, so a reply that lands after the command is printed too.
                    state.palette = None;
                    state.print_on_exit = true;
                    state.toast = Some(Toast {
                        text: "The conversation prints on exit".to_string(),
                        failed: false,
                        until: state.now.saturating_add(TOAST_MS),
                    });
                    Vec::new()
                }
                Command::Answer(id) => {
                    // The entry lands where the next-waiting key would, on the question's card,
                    // with nothing armed, so choosing the entry sends nothing.
                    state.palette = None;
                    // A card opens on its page, so the list closes over it.
                    crate::state::close_list(state);
                    open_card(state, id)
                }
            }
        }
        Action::PaletteConfirm => {
            // Some terminals send `Enter` as another key, so the line itself waits for its frame.
            if state.footer_unseen {
                return Vec::new();
            }
            // The yes counts only for the line the last frame drew whole, in the same words.
            if !crate::layout::palette::confirm_was_drawn(state) {
                return Vec::new();
            }
            if let Some(id) = state.palette.as_ref().and_then(|menu| menu.pass.clone()) {
                // A question that changed since the line came up is asked about anew.
                if pass_offer(state).is_none_or(|item| item.id != id) {
                    return Vec::new();
                }
                state.palette = None;
                return super::overlay::send_pass(state, id, PASS_HOURS);
            }
            let Some((verb, bot)) = state
                .palette
                .as_ref()
                .and_then(|palette| palette.confirm.clone())
            else {
                return Vec::new();
            };
            state.palette = None;
            send_verb(state, verb, bot)
        }
        Action::PaletteBack => {
            if let Some(palette) = state.palette.as_mut() {
                palette.confirm = None;
                palette.pass = None;
            }
            Vec::new()
        }
        Action::Close => {
            state.palette = None;
            state.help = None;
            state.health = None;
            Vec::new()
        }
        Action::Quit => vec![Effect::Quit { code: 0 }],
        _ => Vec::new(),
    }
}

/// `Enter` on the health or the settings list: opens the picked bot's page or changes the picked
/// setting. A listener, a note and a run's page have nothing to open.
pub(super) fn open_pick(state: &mut State) -> Vec<Effect> {
    match state.health.as_ref() {
        Some(open) if open.run.is_some() => Vec::new(),
        Some(open) if open.settings => {
            change_pick(state);
            Vec::new()
        }
        Some(_) => match picked_health(state) {
            Some(HealthPick::Bot(bot)) => open_bot(state, &bot),
            _ => Vec::new(),
        },
        None => Vec::new(),
    }
}

/// Moves the picked setting on to its next value. The loop applies the value and saves it.
pub(super) fn change_pick(state: &mut State) {
    if !state.health.as_ref().is_some_and(|open| open.settings) {
        return;
    }
    if let Some(setting) = picked_setting(state) {
        change_setting(state, setting);
    }
}

/// `i` names the ids on the health list, and is a letter of the search on the settings list.
pub(super) fn show_ids(state: &mut State) {
    match state.health.as_mut() {
        Some(open) if open.settings => type_search(state, "i"),
        Some(open) if open.run.is_none() => {
            open.ids = !open.ids;
            open.scroll = 0;
        }
        _ => {}
    }
}

/// Issues the live grants read, unless one is already out.
pub(super) fn issue_grants_fetch(state: &mut State) -> Option<Effect> {
    let grants = &mut state.grants;
    if grants.in_flight {
        return None;
    }
    grants.generation += 1;
    grants.in_flight = true;
    Some(Effect::FetchGrants {
        generation: grants.generation,
    })
}

/// Takes the live grants read's reply. A failed read keeps the grants of the last one that landed
/// and says nothing on the status row, because the page of permissions says it.
pub fn on_grants_listed(state: &mut State, generation: u64, outcome: Result<Read, ReadError>) {
    if generation != state.grants.generation {
        return;
    }
    state.grants.in_flight = false;
    match outcome {
        Ok(Read {
            payload: Payload::Grants(rows),
            ..
        }) => {
            // A read that lands while the menu is open can add or drop an entry, so the selection
            // follows the one it was on.
            let held = state
                .palette
                .as_ref()
                .and_then(|palette| palette_listed(state).get(palette.selected).cloned());
            state.grants.rows = rows;
            if let Some(held) = held {
                let same = |entry: &MenuEntry| entry.command == held.command;
                if let Some(at) = palette_listed(state).iter().position(same) {
                    if let Some(palette) = state.palette.as_mut() {
                        palette.selected = at;
                    }
                }
            }
            state.grants.last_ok_at = Some(state.now);
            state.grants.error = None;
        }
        Ok(_) => {}
        Err(error) => state.grants.error = Some(error.line),
    }
}

/// Takes one run's detail read's reply onto every read that asked for it: the sheet that shows
/// the run and the panel preview keeping it. A reply for a run no read holds is dropped.
pub fn on_run_shown(state: &mut State, run_id: &str, outcome: Result<Read, ReadError>) {
    fill_run_read(
        state.health.as_mut().and_then(|health| health.run.as_mut()),
        run_id,
        &outcome,
    );
    fill_run_read(state.preview_run.as_mut(), run_id, &outcome);
}

/// Stores one run detail read's reply on a read that asked for it, when the read holds that run;
/// a reply for another run is dropped.
fn fill_run_read(read: Option<&mut RunRead>, run_id: &str, outcome: &Result<Read, ReadError>) {
    let Some(read) = read.filter(|read| read.run_id == run_id) else {
        return;
    };
    match outcome {
        Ok(Read {
            payload: Payload::Run(detail),
            ..
        }) => {
            read.detail = Some((**detail).clone());
            read.error = None;
        }
        Ok(_) => {}
        Err(error) => read.error = Some(error.line.clone()),
    }
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod on_shell_action {
    use super::*;
    use crate::ids::BotId;
    use crate::keys::Key;
    use crate::state::{Msg, Size};
    use crate::update::update;

    /// A state at a size the shell draws, so keys resolve against the shell and not the too-small context.
    fn state_on() -> State {
        State {
            size: Size { cols: 80, rows: 24 },
            ..State::default()
        }
    }

    /// Ctrl+P opens the palette, Esc and Ctrl+C close it, and Ctrl+C quits once it is closed.
    #[test]
    fn palette_opens_and_closes() {
        let mut state = state_on();
        update(&mut state, Msg::Key(Key::Ctrl('p')));
        assert!(state.palette.is_some());

        let effects = update(&mut state, Msg::Key(Key::Esc));
        assert!(state.palette.is_none());
        assert!(effects.is_empty());

        update(&mut state, Msg::Key(Key::Ctrl('p')));
        assert!(state.palette.is_some());

        let effects = update(&mut state, Msg::Key(Key::Ctrl('c')));
        assert!(state.palette.is_none());
        assert!(!effects
            .iter()
            .any(|effect| matches!(effect, Effect::Quit { .. })));

        let effects = update(&mut state, Msg::Key(Key::Ctrl('c')));
        assert!(effects.is_empty());
        let effects = update(&mut state, Msg::Key(Key::Ctrl('c')));
        assert_eq!(effects, vec![Effect::Quit { code: 0 }]);
    }

    /// Enter runs the command the menu holds where it was opened, and the same name elsewhere runs
    /// nothing: the panel's `Enter open` gives the page the keys, and the page has no such entry.
    #[test]
    fn palette_run_takes_the_row_bound_where_it_opened() {
        let mut state = state_on();
        state.zone = crate::state::Zone::Panel;
        update(&mut state, Msg::Key(Key::Ctrl('p')));
        for c in ['o', 'p', 'e', 'n'] {
            update(&mut state, Msg::Key(Key::Char(c)));
        }
        update(&mut state, Msg::Key(Key::Enter));
        assert!(state.palette.is_none());
        assert_eq!(state.zone, crate::state::Zone::Pane);

        let mut state = state_on();
        update(&mut state, Msg::Key(Key::Ctrl('p')));
        for c in ['o', 'p', 'e', 'n'] {
            update(&mut state, Msg::Key(Key::Char(c)));
        }
        let effects = update(&mut state, Msg::Key(Key::Enter));
        assert!(effects.is_empty());
        assert_eq!(state.zone, crate::state::Zone::Pane);
        assert!(state.overlay.is_none());
    }

    /// The menu selection stops at the last command and the scroll keeps it inside the drawn window.
    #[test]
    fn palette_selection_stays_in_view() {
        let mut state = state_on();
        // The shown bot is the one the six verbs act on, so the menu holds rows to walk.
        state.chat_view.bot = Some(BotId("digest".to_string()));
        update(&mut state, Msg::Key(Key::Ctrl('p')));
        for _ in 0..40 {
            update(&mut state, Msg::Key(Key::Down));
        }
        let palette = state.palette.as_ref().expect("the palette is open");
        assert_eq!(palette.selected, palette_listed(&state).len() - 1);
        assert!(palette.selected >= palette.scroll);
        assert!(palette.selected < palette.scroll + palette_visible(&state));

        for _ in 0..40 {
            update(&mut state, Msg::Key(Key::Up));
        }
        let palette = state.palette.as_ref().expect("the palette is open");
        assert_eq!(palette.selected, 0);
        assert_eq!(palette.scroll, 0);
    }
}
