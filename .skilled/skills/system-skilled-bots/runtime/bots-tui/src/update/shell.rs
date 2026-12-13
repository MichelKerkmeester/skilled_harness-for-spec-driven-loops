// ───────────────────────────────────────────────────────────────────
// MODULE: Shell Actions
// ───────────────────────────────────────────────────────────────────

//! The shell's actions in the reducer: the palette, help and quit.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::keys::Action;
use crate::layout::palette::{help_visible, palette_visible};

use super::answers::send_verb;
use super::apply;
use super::lists::open_card;
use crate::state::status::{Toast, TOAST_MS};
use crate::state::{
    menu_bot, palette_armed, palette_keys, palette_listed, Command, Effect, Health, Help, Palette,
    State,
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
    if state.health.is_some() {
        let placed = crate::layout::palette::health(state, main);
        let last = placed.rows.len().saturating_sub(placed.room);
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
            // A prompt on the card gives the keys up to the menu, keeping any typed answer for its
            // item, so the menu opens from the card as it does from everywhere else.
            if state.overlay.is_some() {
                super::overlay::on_overlay_action(state, Action::Close);
            }
            // A sheet hides the page whose keys the menu lists, so the menu opened from one closes
            // it and lists the page's commands, the same menu Ctrl+P opens everywhere else.
            state.help = None;
            state.health = None;
            state.chat_detail = false;
            state.palette = Some(Palette::default());
            // The menu lists the shown bot's conversations, so the list is read each time it opens
            // and a conversation started elsewhere is listed.
            super::chat::list_conversations(state)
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
                    Vec::new()
                }
                Command::Key(label) => {
                    let action = palette_keys(state)
                        .into_iter()
                        .find(|(listed, _)| *listed == label)
                        .map(|(_, action)| action);
                    state.palette = None;
                    match action {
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
                Command::Health => {
                    state.palette = None;
                    state.health = Some(Health::default());
                    Vec::new()
                }
                Command::Settings => {
                    state.palette = None;
                    state.health = Some(Health {
                        scroll: 0,
                        settings: true,
                    });
                    Vec::new()
                }
                Command::Filter(filter) => {
                    state.palette = None;
                    super::lists::set_filter(state, Some(filter))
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
                    open_card(state, id)
                }
            }
        }
        Action::PaletteConfirm => {
            let Some((verb, bot)) = state
                .palette
                .as_ref()
                .and_then(|palette| palette.confirm.clone())
            else {
                return Vec::new();
            };
            // A line the operator cannot read whole must not send.
            if !crate::layout::palette::palette_confirm_shown(state) {
                return Vec::new();
            }
            state.palette = None;
            send_verb(state, verb, bot)
        }
        Action::PaletteBack => {
            if let Some(palette) = state.palette.as_mut() {
                palette.confirm = None;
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
