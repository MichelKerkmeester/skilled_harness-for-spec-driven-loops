// ───────────────────────────────────────────────────────────────────
// MODULE: Bot Tabs
// ───────────────────────────────────────────────────────────────────

//! The bots open as tabs above the page, in the order they were opened, and the page each one
//! left behind when another took the page, so coming back to a bot finds it as it was.
//!
//! The active tab is the bot the page shows, `chat_view.bot`, so the strip, the panel's band and
//! the page can never name two different bots.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::{BotId, ItemId};
use crate::model::Transcript;

use super::{ChatMode, Receipt, Remote, State};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// What one bot's page held when another bot took the page: its conversation, what was typed
/// and where the window stood. A send in flight, a queued line and the history are left out,
/// because each already names the bot it belongs to and stays with the screen.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct BotPage {
    /// The transcript read of the bot's conversation, drawn at once when the tab comes back.
    pub chat: Remote<Transcript>,
    /// The named conversation the page showed, absent for the bot's own.
    pub conversation: Option<String>,
    /// Whether the message box held the keys.
    pub mode: ChatMode,
    /// The line being written.
    pub draft: String,
    /// The caret inside the line being written.
    pub caret: usize,
    /// The question the line being written answers.
    pub draft_answers: Option<ItemId>,
    /// The draft kept aside while a sent line was recalled.
    pub saved_draft: String,
    /// The draft set aside with Ctrl+S.
    pub stash: String,
    /// The long pastes the draft holds as chips.
    pub pastes: Vec<(String, String)>,
    /// The recalled sent line, absent while the draft was being edited.
    pub history_index: Option<usize>,
    /// How far the transcript window stood from its newest line.
    pub scroll_from_bottom: usize,
    /// The line the last card answer left on this bot's page.
    pub receipt: Option<Receipt>,
}

/// The open tabs and the pages the inactive ones left behind.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct BotTabs {
    /// The bots open as tabs, in the order they were opened. Never holds a bot twice.
    pub open: Vec<BotId>,
    /// The page each inactive tab left behind, by bot.
    pub pages: Vec<(BotId, BotPage)>,
    /// Whether a tab has been opened this session, so closing every tab leaves the choice of the
    /// next bot to the operator rather than opening the only one again.
    pub opened: bool,
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

impl BotTabs {
    /// Adds a tab for one bot at the end of the order, or leaves the order as it is when the bot
    /// already has one.
    pub fn open_tab(&mut self, bot: &BotId) {
        if !self.open.contains(bot) {
            self.open.push(bot.clone());
        }
        self.opened = true;
    }

    /// Takes the page one bot left behind, absent when it left none.
    pub fn take_page(&mut self, bot: &BotId) -> Option<BotPage> {
        let at = self.pages.iter().position(|(owner, _)| owner == bot)?;
        Some(self.pages.remove(at).1)
    }

    /// Keeps the page one bot leaves behind, in place of any it left before.
    pub fn keep_page(&mut self, bot: &BotId, page: BotPage) {
        self.pages.retain(|(owner, _)| owner != bot);
        self.pages.push((bot.clone(), page));
    }

    /// Mutable access to the page one inactive bot left behind.
    pub fn page_mut(&mut self, bot: &BotId) -> Option<&mut BotPage> {
        self.pages
            .iter_mut()
            .find(|(owner, _)| owner == bot)
            .map(|(_, page)| page)
    }

    /// Drops one bot's tab and its page, and returns where it stood in the order.
    pub fn drop_tab(&mut self, bot: &BotId) -> Option<usize> {
        let at = self.open.iter().position(|open| open == bot)?;
        self.open.remove(at);
        self.pages.retain(|(owner, _)| owner != bot);
        Some(at)
    }
}

/// The tabs in the order the strip draws them: the open ones, and the bot the page shows when
/// nothing opened a tab for it, so a page always has its tab.
pub fn tab_order(state: &State) -> Vec<BotId> {
    let mut order = state.tabs.open.clone();
    if let Some(bot) = state.chat_view.bot.as_ref() {
        if !order.contains(bot) {
            order.push(bot.clone());
        }
    }
    order
}

/// The tab one step forward or back from the active one, wrapping, absent with fewer than two
/// tabs or no active one.
pub fn step_tab(state: &State, forward: bool) -> Option<BotId> {
    let order = tab_order(state);
    if order.len() < 2 {
        return None;
    }
    let active = state.chat_view.bot.as_ref()?;
    let at = order.iter().position(|bot| bot == active)?;
    let count = order.len();
    let next = if forward {
        (at + 1) % count
    } else {
        (at + count - 1) % count
    };
    order.get(next).cloned()
}

/// The tab that takes the page when the tab at `at` closes: the one that stood to its right,
/// else the one to its left, out of the order left once it is gone.
pub fn neighbour_after_close(order: &[BotId], at: usize) -> Option<BotId> {
    order
        .get(at)
        .or_else(|| at.checked_sub(1).and_then(|left| order.get(left)))
        .cloned()
}

/// Captures the page the shown bot holds now, so it can be put back when its tab comes back.
pub fn capture_page(state: &State) -> BotPage {
    let view = &state.chat_view;
    BotPage {
        chat: state.chat.clone(),
        conversation: view.conversation.clone(),
        mode: view.mode,
        draft: view.draft.clone(),
        caret: view.caret,
        draft_answers: view.draft_answers.clone(),
        saved_draft: view.saved_draft.clone(),
        stash: view.stash.clone(),
        pastes: view.pastes.clone(),
        history_index: view.history_index,
        scroll_from_bottom: view.scroll_from_bottom,
        receipt: state.receipt.clone(),
    }
}

/// Puts a page back as the shown one. The transcript keeps the newest generation the screen
/// issued, so a reply to a read made while the page was away is never taken for this one's.
pub fn restore_page(state: &mut State, page: BotPage) {
    let generation = state.chat.generation;
    state.chat = page.chat;
    state.chat.generation = generation;
    state.chat.in_flight = false;
    let view = &mut state.chat_view;
    view.conversation = page.conversation;
    view.mode = page.mode;
    view.draft = page.draft;
    view.caret = page.caret;
    view.draft_answers = page.draft_answers;
    view.saved_draft = page.saved_draft;
    view.stash = page.stash;
    view.pastes = page.pastes;
    view.history_index = page.history_index;
    view.scroll_from_bottom = page.scroll_from_bottom;
    state.receipt = page.receipt;
}

/// A fresh page for a bot opened for the first time: nothing typed and the window at rest. The
/// transcript generation is kept, so a reply to the page left behind is dropped.
pub fn fresh_page(state: &mut State) {
    let generation = state.chat.generation;
    state.chat = Remote {
        generation,
        ..Remote::default()
    };
    let view = &mut state.chat_view;
    view.conversation = None;
    view.mode = ChatMode::Main;
    view.draft.clear();
    view.caret = 0;
    view.draft_answers = None;
    view.saved_draft.clear();
    view.stash.clear();
    view.pastes.clear();
    view.history_index = None;
    view.scroll_from_bottom = 0;
    state.receipt = None;
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    /// One bot id.
    fn bot(id: &str) -> BotId {
        BotId(id.to_string())
    }

    /// Opening a bot twice keeps one tab, in the order the bots were first opened.
    #[test]
    fn tabs_open_once_in_order() {
        let mut tabs = BotTabs::default();
        tabs.open_tab(&bot("digest"));
        tabs.open_tab(&bot("hello"));
        tabs.open_tab(&bot("digest"));
        assert_eq!(tabs.open, vec![bot("digest"), bot("hello")]);
        assert!(tabs.opened);
    }

    /// A page kept for a bot comes back whole, and taking it leaves none behind.
    #[test]
    fn tabs_snapshot_round_trip() {
        let mut state = State::default();
        state.chat_view.bot = Some(bot("digest"));
        state.chat_view.draft = "half a line".to_string();
        state.chat_view.caret = 4;
        state.chat_view.mode = ChatMode::Typing;
        state.chat_view.scroll_from_bottom = 3;
        state.chat_view.stash = "set aside".to_string();
        state.chat.generation = 2;
        let page = capture_page(&state);
        state.tabs.keep_page(&bot("digest"), page.clone());
        state.chat.generation = 7;
        fresh_page(&mut state);
        assert!(state.chat_view.draft.is_empty());
        let back = state
            .tabs
            .take_page(&bot("digest"))
            .expect("the page was kept");
        assert_eq!(back, page);
        restore_page(&mut state, back);
        assert_eq!(state.chat_view.draft, "half a line");
        assert_eq!(state.chat_view.caret, 4);
        assert_eq!(state.chat_view.mode, ChatMode::Typing);
        assert_eq!(state.chat_view.scroll_from_bottom, 3);
        assert_eq!(state.chat_view.stash, "set aside");
        assert_eq!(state.chat.generation, 7, "the newest generation stays");
        assert!(state.tabs.take_page(&bot("digest")).is_none());
    }

    /// Closing a tab hands the page to its right neighbour, or its left one at the end.
    #[test]
    fn tabs_close_focus_right_then_left() {
        let order = vec![bot("a"), bot("c")];
        assert_eq!(neighbour_after_close(&order, 1), Some(bot("c")));
        assert_eq!(neighbour_after_close(&order, 2), Some(bot("c")));
        assert_eq!(neighbour_after_close(&[], 0), None);
        let mut tabs = BotTabs::default();
        for id in ["a", "b", "c"] {
            tabs.open_tab(&bot(id));
        }
        assert_eq!(tabs.drop_tab(&bot("b")), Some(1));
        assert_eq!(tabs.open, order);
    }

    /// The step wraps both ways and needs two tabs.
    #[test]
    fn tabs_step_wraps() {
        let mut state = State::default();
        for id in ["a", "b", "c"] {
            state.tabs.open_tab(&bot(id));
        }
        state.chat_view.bot = Some(bot("c"));
        assert_eq!(step_tab(&state, true), Some(bot("a")));
        assert_eq!(step_tab(&state, false), Some(bot("b")));
        state.tabs = BotTabs::default();
        assert_eq!(step_tab(&state, true), None, "one tab steps nowhere");
    }

    /// A fresh state holds no tab, so a restart opens only what the startup choice opens.
    #[test]
    fn tabs_restart_posture() {
        let state = crate::state::start_state(None);
        assert!(state.tabs.open.is_empty());
        assert!(state.tabs.pages.is_empty());
        assert!(!state.tabs.opened);
    }
}
