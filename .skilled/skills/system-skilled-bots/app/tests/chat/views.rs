// ───────────────────────────────────────────────────────────────────
// MODULE: Chat View Tests
// ───────────────────────────────────────────────────────────────────

//! Every view of the app opens by its key and by its slash command, and the bots list opens and
//! closes over a half-written draft without touching it.

use super::support::*;
use bots_tui::keys::Key;
use bots_tui::state::{ChatMode, Msg, State, Zone};
use bots_tui::update::update;

/// A state on the chat page at 80x24 with the transcript landed and no question waiting, so a
/// view test starts from the page at rest.
fn page_state() -> State {
    let mut state = base(80, 24);
    no_question(&mut state);
    land_chat(&mut state, "chat-transcript.json");
    state
}

/// Types a slash command into the open menu and runs it with Enter. The menu opens with Ctrl+P
/// rather than `/`, because `/` is text while a draft holds words and the draft tests need the
/// menu over a half-written line.
fn run_slash(state: &mut State, name: &str) {
    update(state, Msg::Key(Key::Ctrl('p')));
    assert!(state.palette.is_some(), "Ctrl+P opened no menu");
    for c in name.chars() {
        update(state, Msg::Key(Key::Char(c)));
    }
    update(state, Msg::Key(Key::Enter));
    assert!(
        state.palette.is_none(),
        "the menu stayed open after /{name}"
    );
}

/// One row of the view table: the view's name, the key that opens it, how to tell it is open,
/// and the slash command that opens it too.
struct ViewRow {
    /// The view's name in the table's failure messages.
    name: &'static str,
    /// The key that opens the view from the page at rest.
    key: Key,
    /// The slash command that opens the same view.
    slash: &'static str,
    /// Whether the view is open in this state.
    is_open: fn(&State) -> bool,
}

/// Every view of the app opens by its key and by its slash command, and Esc closes it again.
///
/// The bots list closes on its own key again rather than on Esc, because Esc on the panel at
/// rest binds nothing: the list is a zone the keys move to, not a sheet that opens over the
/// page, until a later change makes it a layer.
#[test]
fn every_view_opens_by_its_key_and_its_slash_command() {
    let rows = [
        ViewRow {
            name: "bots list",
            key: Key::Alt('s'),
            slash: "bots",
            is_open: |state| state.zone == Zone::Panel,
        },
        ViewRow {
            name: "health",
            key: Key::Alt('e'),
            slash: "health",
            is_open: |state| state.health.is_some(),
        },
        ViewRow {
            name: "help",
            key: Key::Char('?'),
            slash: "help",
            is_open: |state| state.help.is_some(),
        },
        ViewRow {
            name: "steps",
            key: Key::Ctrl('t'),
            slash: "steps",
            is_open: |state| state.live.is_some(),
        },
    ];

    for row in &rows {
        // The key opens the view.
        let mut state = page_state();
        update(&mut state, Msg::Key(row.key));
        assert!(
            (row.is_open)(&state),
            "{} did not open by its key",
            row.name
        );

        // Esc closes it again, except the bots list, which its own key closes.
        if row.name != "bots list" {
            update(&mut state, Msg::Key(Key::Esc));
            assert!(!(row.is_open)(&state), "{} did not close on Esc", row.name);
        } else {
            update(&mut state, Msg::Key(row.key));
            assert!(
                !(row.is_open)(&state),
                "{} did not close on its own key again",
                row.name
            );
        }

        // The slash command opens the same view.
        let mut state = page_state();
        run_slash(&mut state, row.slash);
        assert!(
            (row.is_open)(&state),
            "{} did not open by /{}",
            row.name,
            row.slash
        );
    }
}

/// The permissions page and the conversation's fields open by their slash commands, which the
/// menu has always listed, and Esc closes them.
#[test]
fn the_menu_only_views_open_by_their_slash_commands() {
    for (name, slash, is_open) in [
        (
            "permissions",
            "permissions",
            (|s: &State| s.permissions.is_some()) as fn(&State) -> bool,
        ),
        (
            "fields",
            "fields",
            (|s: &State| s.chat_detail) as fn(&State) -> bool,
        ),
    ] {
        let mut state = page_state();
        run_slash(&mut state, slash);
        assert!(is_open(&state), "{name} did not open by /{slash}");
        update(&mut state, Msg::Key(Key::Esc));
        assert!(!is_open(&state), "{name} did not close on Esc");
    }
}

/// A half-written draft is unchanged after the bots list opens by its key and closes again, and
/// after it opens by /bots and closes on Esc.
#[test]
fn the_bots_list_leaves_a_half_written_draft_unchanged() {
    // By key: Alt+S opens the list, Alt+S closes it again.
    let mut state = page_state();
    update(&mut state, Msg::Key(Key::Enter));
    for c in "half a thought".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    assert_eq!(state.chat_view.draft, "half a thought");
    assert_eq!(state.chat_view.mode, ChatMode::Typing);

    update(&mut state, Msg::Key(Key::Alt('s')));
    assert_eq!(state.zone, Zone::Panel, "Alt+S did not open the bots list");
    assert_eq!(
        state.chat_view.draft, "half a thought",
        "opening the bots list changed the draft"
    );

    update(&mut state, Msg::Key(Key::Alt('s')));
    assert_eq!(state.zone, Zone::Pane, "Alt+S did not close the bots list");
    assert_eq!(
        state.chat_view.draft, "half a thought",
        "closing the bots list changed the draft"
    );

    // By slash command: /bots opens the list, and the same key closes it. The menu opens with
    // Ctrl+P here, because `/` is text while the draft holds words.
    let mut state = page_state();
    update(&mut state, Msg::Key(Key::Enter));
    for c in "half a thought".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    assert_eq!(state.chat_view.draft, "half a thought");

    run_slash(&mut state, "bots");
    assert_eq!(state.zone, Zone::Panel, "/bots did not open the bots list");
    assert_eq!(
        state.chat_view.draft, "half a thought",
        "/bots changed the draft"
    );

    update(&mut state, Msg::Key(Key::Alt('s')));
    assert_eq!(state.zone, Zone::Pane, "Alt+S did not close the bots list");
    assert_eq!(
        state.chat_view.draft, "half a thought",
        "closing the bots list after /bots changed the draft"
    );
}

/// Esc closes the bots list layer and keeps the conversation's draft, caret and scroll exactly as
/// they were: the list is a layer over the page, not a change to it.
#[test]
fn esc_closes_the_list_and_keeps_draft_caret_and_scroll() {
    let mut state = page_state();
    update(&mut state, Msg::Key(Key::Enter));
    for c in "half a thought".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    state.chat_view.caret = 4;
    state.chat_view.scroll_from_bottom = 3;
    let draft_before = state.chat_view.draft.clone();
    let caret_before = state.chat_view.caret;
    let scroll_before = state.chat_view.scroll_from_bottom;

    // Open the list by its key, which gives the list the keys and keeps the draft.
    update(&mut state, Msg::Key(Key::Alt('s')));
    assert!(state.list_open, "Alt+S did not open the list layer");

    // Esc closes it.
    update(&mut state, Msg::Key(Key::Esc));
    assert!(!state.list_open, "Esc did not close the list layer");
    assert_eq!(state.chat_view.draft, draft_before, "Esc changed the draft");
    assert_eq!(state.chat_view.caret, caret_before, "Esc changed the caret");
    assert_eq!(
        state.chat_view.scroll_from_bottom, scroll_before,
        "Esc changed the scroll"
    );
}

/// Enter on the picked bot of the list opens that bot's page: the list closes and the picked bot
/// becomes the shown one. Moving the pick shows nothing on its own; only Enter opens it.
#[test]
fn enter_opens_the_picked_bot() {
    let mut state = page_state();
    let before = bots_tui::state::shown_bot(&state).map(str::to_string);
    // Open the list by its key, which gives the list the keys.
    update(&mut state, Msg::Key(Key::Alt('s')));
    assert!(state.list_open, "Alt+S did not open the list layer");

    // Down moves the pick to another bot and shows nothing yet.
    update(&mut state, Msg::Key(Key::Down));
    let picked = bots_tui::state::picked_bot(&state).map(str::to_string);
    assert!(picked.is_some(), "Down moved the pick to no bot: {state:?}");
    assert_eq!(
        bots_tui::state::shown_bot(&state).map(str::to_string),
        before,
        "moving the pick showed a bot before Enter"
    );

    // Once the list stands on the screen, Enter opens the picked bot and closes the list.
    state.footer_unseen = false;
    update(&mut state, Msg::Key(Key::Enter));
    assert!(!state.list_open, "Enter did not close the list layer");
    let after = bots_tui::state::shown_bot(&state).map(str::to_string);
    assert_eq!(
        after, picked,
        "Enter did not open the picked bot: picked {picked:?}, shown {after:?}"
    );
    // Where the pick moved, the shown bot changed.
    if picked != before {
        assert_ne!(after, before, "the shown bot did not change");
    }
}
