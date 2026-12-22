// ───────────────────────────────────────────────────────────────────
// MODULE: Live View Actions
// ───────────────────────────────────────────────────────────────────

//! The live view in the reducer: opening, moving, folding and closing it, and the one follow that
//! reads a run's steps.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::BotId;
use crate::keys::Action;
use crate::layout::live::{areas, step_rows};
use crate::model::{StepRecord, TimelineEntry};
use crate::state::{
    menu_bot, newer_run, newest_run, shown_timeline, Effect, FollowEnd, Health, LiveView, Place,
    ReaderState, RunRead, State, StepRows, StepStore,
};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Opens the live view on the shown bot's newest run, or on the run named.
///
/// The draft, the page's place and the zone stay as they are, so closing the view gives them back.
pub(super) fn open(state: &mut State, run: Option<String>) {
    if state.overlay.is_some() || menu_bot(state).is_none() {
        return;
    }
    state.health = None;
    // The run detail was opened from this very view, which stands under it at its place.
    if state.live.is_some() && run.is_some() && run == state.steps.run_id {
        return;
    }
    // The newest run is what a view that names none reads, and only that one moves on to the next.
    let newest = newest_run(state).and_then(|newest| newest.run_id.as_ref());
    let run = run.filter(|run| Some(run) != newest);
    super::chat::close_chat_lines(state);
    state.selection = None;
    state.press = None;
    // With no follow out the store may hold an older run, or one that went on since.
    if state.steps.reader == ReaderState::Idle {
        state.steps.bot = None;
    }
    state.live = Some(LiveView {
        run,
        ..LiveView::default()
    });
}

/// Closes the live view, which leaves its follow to `settle`.
pub(super) fn close(state: &mut State) {
    state.live = None;
}

/// The live view's own actions.
pub(super) fn on_action(state: &mut State, action: Action) -> Vec<Effect> {
    match action {
        Action::OpenLive => {
            let run = state.health.as_ref().and_then(|health| health.run.as_ref());
            let run = run.map(|run| run.run_id.clone());
            open(state, run);
        }
        Action::Close => close(state),
        Action::MoveUp => move_pick(state, true),
        Action::MoveDown => move_pick(state, false),
        Action::PageUp | Action::PageDown => {
            // One row of the last window stays, so the eye finds its place.
            let page = height(state).saturating_sub(1).max(1);
            scroll(state, action == Action::PageUp, page);
        }
        Action::LiveFold => fold(state),
        Action::LiveTop => {
            hold_at(state, 0);
            pick_top(state);
        }
        Action::LiveNewest => follow_newest(state),
        Action::OpenRun => return open_run(state),
        _ => {}
    }
    Vec::new()
}

/// One wheel step over the live view: one row.
pub(super) fn on_wheel(state: &mut State, up: bool) {
    scroll(state, up, 1);
}

/// Takes the records of the follow that is out.
pub(super) fn on_steps(state: &mut State, id: u64, records: Vec<StepRecord>, unread: usize) {
    if !is_out(&state.steps, id) {
        return;
    }
    for record in records {
        state.steps.add(record);
    }
    state.steps.unread += unread;
}

/// Takes the end of the follow that is out. A CLI without the verb is not asked again.
pub(super) fn on_ended(state: &mut State, id: u64, end: FollowEnd) {
    if !is_out(&state.steps, id) {
        return;
    }
    state.live_unsupported |= end == FollowEnd::NoVerb;
    state.steps.finish(end);
}

/// Goes on with a follow that stopped early while its run still works, from the record after the
/// last one read. Only a landed page read asks for it, so a follow that keeps failing starts again
/// no faster than the page is read.
pub(super) fn on_page_read(state: &mut State) -> Vec<Effect> {
    let Some((bot, _)) = wanted(state) else {
        return Vec::new();
    };
    let steps = &state.steps;
    let failed = matches!(steps.outcome, Some(FollowEnd::Failed(_)));
    if !failed || steps.bot.as_ref() != Some(&bot) || !still_works(state) {
        return Vec::new();
    }
    let steps = &mut state.steps;
    steps.outcome = None;
    vec![start(steps, bot)]
}

/// The bot, and the run when one is named, whose steps must be read now. A view that follows moves
/// on to a run that started since.
fn wanted(state: &State) -> Option<(BotId, Option<String>)> {
    if state.live_unsupported {
        return None;
    }
    let live = state.live.as_ref()?;
    let run = match live.place {
        Place::Follow => live.run.clone().or_else(|| newer_run(state)),
        Place::Held { .. } => live.run.clone(),
    };
    Some((menu_bot(state)?, run))
}

/// Brings the view and the follow in line with the state a message left: a question closes the
/// view, one follow at most reads what is wanted, and every step has its rows.
pub(super) fn settle(state: &mut State) -> Vec<Effect> {
    if state.overlay.is_some() || menu_bot(state).is_none() {
        close(state);
    }
    let effects = settle_follow(state);
    lay_out(state);
    effects
}

/// Starts or stops the follow when what is read is not what is wanted.
fn settle_follow(state: &mut State) -> Vec<Effect> {
    // A named run belongs to the bot it was opened on.
    if state.steps.bot.is_some() && state.steps.bot != state.chat_view.bot {
        if let Some(live) = state.live.as_mut() {
            live.run = None;
        }
    }
    let Some((bot, run)) = wanted(state) else {
        let out = std::mem::take(&mut state.steps.reader) == ReaderState::Reading;
        return match out {
            true => vec![Effect::FollowStop],
            false => Vec::new(),
        };
    };
    let steps = &state.steps;
    let same = steps.bot.as_ref() == Some(&bot) && (run.is_none() || run == steps.run_id);
    if same && (steps.reader == ReaderState::Reading || steps.outcome.is_some()) {
        return Vec::new();
    }
    // The page names the run a follow without one will read, so a follow that ends before its
    // first record is still known to be of that run.
    let known = run
        .clone()
        .or_else(|| newest_run(state).and_then(|newest| newest.run_id.clone()));
    state.steps = StepStore {
        bot: Some(bot.clone()),
        run_id: run,
        reader_id: state.steps.reader_id,
        ..StepStore::default()
    };
    if let Some(live) = state.live.as_mut() {
        *live = LiveView {
            run: live.run.take(),
            ..LiveView::default()
        };
    }
    let effect = start(&mut state.steps, bot);
    state.steps.run_id = known;
    vec![effect]
}

/// Starts a follow of the store's run after the last record the store holds.
fn start(steps: &mut StepStore, bot: BotId) -> Effect {
    steps.reader_id += 1;
    steps.reader = ReaderState::Reading;
    steps.named = steps.run_id.is_some();
    Effect::Follow {
        id: steps.reader_id,
        bot,
        run: steps.run_id.clone(),
        after: steps.last_seq,
    }
}

/// Whether a message is of the follow that is out. A stopped follow may have sent one just before.
fn is_out(steps: &StepStore, id: u64) -> bool {
    steps.reader == ReaderState::Reading && steps.reader_id == id
}

/// Whether the shown bot's page says the run that is read still works.
fn still_works(state: &State) -> bool {
    let page = shown_timeline(state).and_then(|shown| shown.payload.as_ref());
    page.is_some_and(|page| {
        page.entries.iter().any(|entry| {
            matches!(entry, TimelineEntry::Run(run)
                if run.state == "working" && run.run_id == state.steps.run_id)
        })
    })
}

/// Wraps the steps whose record, width or fold changed and forgets the ones that left the store.
fn lay_out(state: &mut State) {
    // The size line is all a too small screen draws, so the rows wait for a width to wrap at.
    if state.live.is_none() || state.too_small() {
        return;
    }
    let area = areas(state).steps;
    let steps = &state.steps;
    let Some(live) = state.live.as_mut() else {
        return;
    };
    let oldest = steps.steps.front().map_or(steps.next_number, |s| s.number);
    live.rows = live.rows.split_off(&oldest);
    live.open = live.open.split_off(&oldest);
    live.picked = live.picked.map(|picked| picked.max(oldest));
    for step in &steps.steps {
        let (seq, width, open) = (
            step.record.seq,
            area.width,
            live.open.contains(&step.number),
        );
        let known = live.rows.get(&step.number);
        if known.is_some_and(|rows| (rows.seq, rows.width, rows.open) == (seq, width, open)) {
            continue;
        }
        let lines = step_rows(step, open, width);
        live.rows.insert(
            step.number,
            StepRows {
                seq,
                width,
                open,
                lines,
            },
        );
    }
    // The place is written down as the window draws it, so a later step cannot move a row by
    // making room under it.
    if matches!(live.place, Place::Held { .. }) {
        let top = live.top(usize::from(area.height));
        hold(live, top, steps.next_number);
    }
}

/// The rows of the window the steps are drawn in.
fn height(state: &State) -> usize {
    usize::from(areas(state).steps.height)
}

/// Holds the view with this row at the window's top. The steps that came since it was first held
/// stay the new ones.
fn hold(live: &mut LiveView, top: usize, next_number: u64) {
    let seen = match live.place {
        Place::Held { seen, .. } => seen,
        Place::Follow => next_number,
    };
    // Before the first step there is no place to hold.
    let Some((step, row)) = live.all_rows().nth(top) else {
        return;
    };
    live.place = Place::Held { step, row, seen };
}

/// Holds the open view with this row at the window's top.
fn hold_at(state: &mut State, top: usize) {
    let next_number = state.steps.next_number;
    if let Some(live) = state.live.as_mut() {
        hold(live, top, next_number);
    }
}

/// Picks the first step in the window.
fn pick_top(state: &mut State) {
    let height = height(state);
    if let Some(live) = state.live.as_mut() {
        live.picked = live.window(height).first().map(|(step, _)| *step);
    }
}

/// Follows the newest step again, and the newest run with it.
fn follow_newest(state: &mut State) {
    if let Some(live) = state.live.as_mut() {
        live.place = Place::Follow;
        live.picked = None;
    }
}

/// Picks the step above or below. Down on the last step follows again.
fn move_pick(state: &mut State, up: bool) {
    let Some(live) = state.live.as_ref() else {
        return;
    };
    let Some(pick) = live.pick() else {
        return;
    };
    let next = match up {
        true => live.drawn_steps().rfind(|step| *step < pick).or(Some(pick)),
        false => live.drawn_steps().find(|step| *step > pick),
    };
    match next {
        Some(next) => reveal(state, next),
        None => follow_newest(state),
    }
}

/// Picks a step and holds the view where its first row, and as many more as fit, are drawn.
fn reveal(state: &mut State, step: u64) {
    let height = height(state);
    let Some(live) = state.live.as_mut() else {
        return;
    };
    live.picked = Some(step);
    let head = live.rows_before(step);
    let end = live.rows_before(step + 1);
    let top = live.top(height).max(end.saturating_sub(height)).min(head);
    hold_at(state, top);
}

/// Scrolls the window by this many rows and picks its first step. Reaching the last row follows
/// again.
fn scroll(state: &mut State, up: bool, by: usize) {
    let height = height(state);
    let Some(live) = state.live.as_ref() else {
        return;
    };
    let top = live.top(height);
    if up {
        hold_at(state, top.saturating_sub(by));
    } else if top + by >= live.last_top(height) {
        return follow_newest(state);
    } else {
        hold_at(state, top + by);
    }
    pick_top(state);
}

/// Opens the picked step, or folds it, and holds the view so no new step moves what was opened.
fn fold(state: &mut State) {
    let height = height(state);
    let Some(live) = state.live.as_mut() else {
        return;
    };
    let Some(pick) = live.pick() else {
        return;
    };
    let top = live.top(height);
    if !live.open.remove(&pick) {
        live.open.insert(pick);
    }
    hold_at(state, top);
    lay_out(state);
    reveal(state, pick);
}

/// Opens the detail of the run the view shows, over the view.
fn open_run(state: &mut State) -> Vec<Effect> {
    let Some(run_id) = state.steps.run_id.clone() else {
        return Vec::new();
    };
    state.health = Some(Health {
        run: Some(RunRead {
            run_id: run_id.clone(),
            ..RunRead::default()
        }),
        ..Health::default()
    });
    vec![Effect::FetchRun { run_id }]
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::ids::ItemId;
    use crate::keys::Key;
    use crate::model::{InboxItem, ItemState, RunEntry, StatusRow, TimelinePayload};
    use crate::state::{ChatMode, Msg, Palette, Payload, Read, Size, Zone};
    use crate::update::test_support::inbox_read;
    use crate::update::update;

    /// The page of `hello`, one of two bots, with a draft typed and its runs read.
    fn page(runs: &[(&str, &str)]) -> State {
        let mut state = State {
            size: Size { cols: 80, rows: 24 },
            mouse: true,
            ..State::default()
        };
        state.status.rows.rows = ["digest", "hello"]
            .iter()
            .map(|id| StatusRow {
                kind: "bot".to_string(),
                bot_id: (*id).to_string(),
                ..StatusRow::default()
            })
            .collect();
        state.inbox.last_ok_at = Some(0);
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.chat_view.mode = ChatMode::Typing;
        state.chat_view.draft = "half a line".to_string();
        state.chat_view.caret = 4;
        land_page(&mut state, runs);
        state
    }

    /// Lands a read of the shown bot's page that names these runs, oldest first.
    fn land_page(state: &mut State, runs: &[(&str, &str)]) -> Vec<Effect> {
        let entries = runs
            .iter()
            .map(|(id, word)| {
                TimelineEntry::Run(RunEntry {
                    run_id: Some((*id).to_string()),
                    state: (*word).to_string(),
                    ..RunEntry::default()
                })
            })
            .collect();
        let bot = state.chat_view.bot.clone().expect("a bot is shown");
        let generation = state.timelines.generation;
        let outcome = Ok(Read {
            payload: Payload::Timeline(TimelinePayload {
                entries,
                ..TimelinePayload::default()
            }),
            warning: None,
        });
        update(
            state,
            Msg::Shown {
                bot,
                generation,
                outcome,
            },
        )
    }

    fn press(state: &mut State, key: Key) -> Vec<Effect> {
        update(state, Msg::Key(key))
    }

    /// The follows a message asked for: the id, the bot, the run and the record to go on after.
    fn follows(effects: &[Effect]) -> Vec<(u64, &str, Option<&str>, u64)> {
        effects
            .iter()
            .filter_map(|effect| match effect {
                Effect::Follow {
                    id,
                    bot,
                    run,
                    after,
                } => Some((*id, bot.0.as_str(), run.as_deref(), *after)),
                _ => None,
            })
            .collect()
    }

    /// Lands this many one-row steps from the follow that is out.
    fn land_steps(state: &mut State, count: u64) {
        let from = state.steps.last_seq + 1;
        let records = (from..from + count)
            .map(|seq| StepRecord {
                seq,
                record: "tool".to_string(),
                id: Some(format!("t{seq}")),
                title: Some(format!("step {seq}")),
                ..StepRecord::default()
            })
            .collect();
        let id = state.steps.reader_id;
        update(
            state,
            Msg::Steps {
                id,
                records,
                unread: 0,
            },
        );
    }

    /// Lands the end of the follow that is out.
    fn land_end(state: &mut State, end: FollowEnd) -> Vec<Effect> {
        let id = state.steps.reader_id;
        update(state, Msg::FollowEnded { id, end })
    }

    /// Lands a questions read in which the shown bot asks.
    fn land_question(state: &mut State) -> Vec<Effect> {
        let asked = InboxItem {
            id: ItemId("q".to_string()),
            bot_id: "hello".to_string(),
            question: "Which channel?".to_string(),
            state: ItemState::Open,
            ..InboxItem::default()
        };
        let generation = state.inbox.generation;
        update(
            state,
            Msg::Fetched {
                surface: crate::ids::Surface::Inbox,
                generation,
                outcome: inbox_read(vec![asked]),
            },
        )
    }

    /// An open view on a working run with this many one-row steps.
    fn watching(count: u64) -> State {
        let mut state = page(&[("r1", "working")]);
        press(&mut state, Key::Ctrl('t'));
        land_steps(&mut state, count);
        state
    }

    fn live(state: &State) -> &LiveView {
        state.live.as_ref().expect("the live view is open")
    }

    /// The numbers of the steps the window draws, top to bottom.
    fn drawn(state: &State) -> Vec<u64> {
        let rows = live(state).window(height(state));
        rows.into_iter().map(|(step, _)| step).collect()
    }

    /// Every way in opens the view and every way out gives the page back as it was.
    #[test]
    fn open_and_close_leaves_the_page_as_it_was() {
        for close in [Key::Ctrl('t'), Key::Esc, Key::Ctrl('c')] {
            for zone in [Zone::Pane, Zone::Panel] {
                let mut state = page(&[("r1", "working")]);
                state.zone = zone;
                state.chat_view.scroll_from_bottom = 3;
                let before = (state.chat_view.clone(), state.zone);
                let effects = press(&mut state, Key::Ctrl('t'));
                assert_eq!(follows(&effects), [(1, "hello", None, 0)]);
                for key in [Key::Char('x'), Key::Alt('n'), Key::Up, Key::PageUp] {
                    press(&mut state, key);
                }
                update(&mut state, Msg::Paste("pasted".to_string()));
                assert!(state.live.is_some());
                let effects = press(&mut state, close);
                assert!(state.live.is_none(), "{close:?}");
                assert_eq!(effects, [Effect::FollowStop]);
                let after = (state.chat_view.clone(), state.zone);
                assert_eq!(after, before, "{close:?}");
            }
        }
    }

    /// A search in the history shows an old line in the draft's place, so opening the view puts the
    /// draft back.
    #[test]
    fn open_and_close_gives_a_searched_draft_back() {
        let mut state = page(&[]);
        press(&mut state, Key::Ctrl('r'));
        assert!(state.history_search.is_some());
        state.chat_view.draft = "an older line".to_string();
        crate::update::apply(&mut state, Action::OpenLive);
        assert!(state.live.is_some() && state.history_search.is_none());
        assert_eq!(state.chat_view.draft, "half a line");
        assert_eq!(state.chat_view.caret, 4);
    }

    /// The menu opens the same view, and a menu opened over the view's help closes it.
    #[test]
    fn open_and_close_through_the_menu() {
        let mut state = page(&[]);
        press(&mut state, Key::Ctrl('p'));
        for c in "live".chars() {
            press(&mut state, Key::Char(c));
        }
        let effects = press(&mut state, Key::Enter);
        assert_eq!(state.palette, None);
        assert_eq!(follows(&effects).len(), 1);
        press(&mut state, Key::Char('?'));
        assert!(state.live.is_some() && state.help.is_some());
        let effects = press(&mut state, Key::Ctrl('p'));
        assert_eq!(state.palette, Some(Palette::default()));
        assert!(state.live.is_none() && effects.contains(&Effect::FollowStop));
    }

    /// Whatever moves the view, one follow at most is out, and what an older one still sends is
    /// dropped.
    #[test]
    fn reader_runs_one_follow_at_most() {
        let mut state = watching(2);
        for msg in [
            Msg::Tick { now: 1 },
            Msg::Key(Key::Up),
            Msg::Resize { cols: 40, rows: 12 },
        ] {
            assert_eq!(follows(&update(&mut state, msg)), []);
        }
        // Another bot takes the one follow over, with a store and a place of its own.
        let effects = press(&mut state, Key::Alt('j'));
        assert_eq!(follows(&effects), [(2, "digest", None, 0)]);
        assert!(!effects.contains(&Effect::FollowStop));
        let late = Msg::Steps {
            id: 1,
            records: vec![StepRecord {
                seq: 9,
                record: "say".to_string(),
                ..StepRecord::default()
            }],
            unread: 1,
        };
        assert_eq!(update(&mut state, late), []);
        assert_eq!((state.steps.steps.len(), state.steps.unread), (0, 0));
        assert_eq!(live(&state), &LiveView::default());
        // Closed and opened again, the run is read anew.
        press(&mut state, Key::Esc);
        assert_eq!(
            follows(&press(&mut state, Key::Ctrl('t'))),
            [(3, "digest", None, 0)]
        );
    }

    /// The view shows the newest step until the reader moves up. Then new steps move no row and are
    /// counted, also when a step above the window leaves the full store, until End.
    #[test]
    fn hold_keeps_the_window_while_steps_come_and_go() {
        let mut state = watching(crate::state::STEPS_KEPT as u64);
        let rows = height(&state) as u64;
        let newest = crate::state::STEPS_KEPT as u64;
        assert_eq!(drawn(&state).last(), Some(&(newest - 1)));
        press(&mut state, Key::Up);
        let held = drawn(&state);
        assert_eq!(live(&state).pick(), Some(newest - 2));
        assert_eq!(held.len() as u64, rows);
        land_steps(&mut state, 500);
        assert_eq!(state.steps.dropped, 500);
        assert_eq!(drawn(&state), held);
        let Place::Held { seen, .. } = live(&state).place else {
            panic!("the view follows");
        };
        assert_eq!(state.steps.next_number - seen, 500);
        // Once the held steps themselves are gone the window starts on the oldest one left.
        land_steps(&mut state, newest);
        assert_eq!(drawn(&state).first(), Some(&(newest - 500 + 1000)));
        assert_eq!(live(&state).pick(), Some(newest - 500 + 1000));
        press(&mut state, Key::End);
        assert_eq!(live(&state).place, Place::Follow);
        assert_eq!(drawn(&state).last(), Some(&(2 * newest + 499)));
    }

    /// Down on the last step, a page to the last row and the wheel there each follow again, and
    /// paging picks the first step in the window.
    #[test]
    fn hold_ends_at_the_last_row() {
        let mut state = watching(60);
        let rows = height(&state) as u64;
        for back in [Key::Down, Key::PageDown] {
            press(&mut state, Key::Up);
            press(&mut state, back);
            press(&mut state, back);
            assert_eq!(live(&state).place, Place::Follow, "{back:?}");
        }
        press(&mut state, Key::PageUp);
        let first = 60 - rows - (rows - 1);
        assert_eq!(drawn(&state).first(), Some(&first));
        assert_eq!(live(&state).pick(), Some(first));
        press(&mut state, Key::Home);
        assert_eq!(live(&state).pick(), Some(0));
        press(&mut state, Key::End);
        update(&mut state, Msg::Wheel { up: true });
        assert_eq!(drawn(&state).last(), Some(&58));
        update(&mut state, Msg::Wheel { up: false });
        assert_eq!(live(&state).place, Place::Follow);
    }

    /// Enter opens the picked step and folds it again. Either one holds the view, so a new step
    /// moves nothing that was opened.
    #[test]
    fn fold_opens_the_picked_step_and_holds_the_view() {
        let mut state = watching(3);
        let id = state.steps.reader_id;
        let output = (1..=9).map(|n| format!("line {n}")).collect::<Vec<_>>();
        let record = StepRecord {
            seq: 4,
            record: "tool".to_string(),
            output: Some(output.join("\n")),
            ..StepRecord::default()
        };
        update(
            &mut state,
            Msg::Steps {
                id,
                records: vec![record],
                unread: 0,
            },
        );
        let folded = live(&state).rows[&3].lines.len();
        press(&mut state, Key::Enter);
        assert!(live(&state).open.contains(&3));
        assert!(live(&state).rows[&3].lines.len() > folded);
        let opened = drawn(&state);
        land_steps(&mut state, 40);
        assert_eq!(drawn(&state)[..opened.len()], opened);
        press(&mut state, Key::Enter);
        assert!(live(&state).open.is_empty());
        assert_eq!(live(&state).rows[&3].lines.len(), folded);
    }

    /// A question that opens by itself closes the view and stops the follow, and while it is open
    /// the key opens nothing.
    #[test]
    fn question_closes_the_view() {
        let mut state = watching(3);
        state.chat_view.mode = ChatMode::Main;
        state.chat_view.draft.clear();
        let effects = land_question(&mut state);
        assert!(state.overlay.is_some() && state.live.is_none());
        assert!(effects.contains(&Effect::FollowStop));
        press(&mut state, Key::Ctrl('t'));
        assert!(state.live.is_none());
        // Closed by the operator, the question waits, and Alt+N in the view opens it again.
        press(&mut state, Key::Esc);
        press(&mut state, Key::Ctrl('t'));
        assert!(state.live.is_some());
        press(&mut state, Key::Alt('n'));
        assert!(state.overlay.is_some() && state.live.is_none());
    }

    /// Where the frame has room for one view the live view takes the whole screen, also over the
    /// list drawn alone, and gives that list back. A question opens by itself only over the page,
    /// and from the list it waits for its key.
    #[test]
    fn question_and_list_under_a_view_that_fills_a_narrow_screen() {
        for (cols, rows) in [(24, 8), (40, 24), (59, 20)] {
            for zone in [Zone::Panel, Zone::Pane] {
                let at = format!("{cols}x{rows} {zone:?}");
                let mut state = page(&[("r1", "working")]);
                state.chat_view.mode = ChatMode::Main;
                state.chat_view.draft.clear();
                state.zone = zone;
                update(&mut state, Msg::Resize { cols, rows });
                let on_list = zone == Zone::Panel;
                assert_eq!(state.list_shown(), on_list, "{at}");
                press(&mut state, Key::Ctrl('t'));
                land_steps(&mut state, 3);
                let drawn = areas(&state);
                assert_eq!((drawn.title.x, drawn.title.y), (1, 0), "{at}");
                assert_eq!(drawn.title.width, cols - 2, "{at}");
                assert_eq!(drawn.steps.bottom(), rows - 3, "{at}");
                let before = state.chat_view.clone();
                for row in 0..rows - 1 {
                    for column in 0..cols {
                        update(&mut state, Msg::Click { column, row });
                    }
                }
                assert!(state.live.is_some() && state.zone == zone, "{at}");
                assert_eq!(state.chat_view, before, "{at}");
                press(&mut state, Key::Esc);
                assert_eq!(state.list_shown(), on_list, "{at}");

                press(&mut state, Key::Ctrl('t'));
                land_question(&mut state);
                assert_eq!(state.overlay.is_none(), on_list, "{at}");
                assert_eq!(state.live.is_some(), on_list, "{at}");
                press(&mut state, Key::Alt('n'));
                assert!(state.overlay.is_some() && state.live.is_none(), "{at}");
            }
        }
    }

    /// A follow that stopped early goes on after the last record it read, once per page read, and
    /// only while its run works.
    #[test]
    fn reader_that_failed_goes_on_with_the_next_page_read() {
        let mut state = watching(5);
        press(&mut state, Key::Up);
        let place = live(&state).place;
        let failed = || FollowEnd::Failed("bots: steps-unreadable: EIO".to_string());
        assert_eq!(land_end(&mut state, failed()), []);
        assert_eq!(update(&mut state, Msg::Branch { name: None }), []);
        let effects = land_page(&mut state, &[("r1", "working")]);
        assert_eq!(follows(&effects), [(2, "hello", Some("r1"), 5)]);
        assert_eq!((state.steps.steps.len(), live(&state).place), (5, place));
        let effects = land_page(&mut state, &[("r1", "working")]);
        assert_eq!(follows(&effects), []);
        land_end(&mut state, failed());
        let effects = land_page(&mut state, &[("r1", "done")]);
        assert_eq!(follows(&effects), []);
    }

    /// Every other end is an answer, so the run is not asked for again until the view is opened anew.
    #[test]
    fn reader_that_got_an_answer_asks_no_more() {
        for end in [
            FollowEnd::Ended,
            FollowEnd::NoEnd,
            FollowEnd::NothingKept,
            FollowEnd::NewerFormat,
        ] {
            let mut state = page(&[("r1", "working")]);
            assert_eq!(follows(&press(&mut state, Key::Ctrl('t'))).len(), 1);
            assert_eq!(land_end(&mut state, end.clone()), []);
            let effects = land_page(&mut state, &[("r1", "working")]);
            assert_eq!(follows(&effects), [], "{end:?}");
            press(&mut state, Key::Esc);
            let effects = press(&mut state, Key::Ctrl('t'));
            assert_eq!(follows(&effects), [(2, "hello", None, 0)], "{end:?}");
        }
    }

    /// A bots CLI without the verb is asked once in a session, for whatever bot.
    #[test]
    fn reader_asks_an_old_cli_once() {
        let mut state = page(&[("r1", "working")]);
        press(&mut state, Key::Ctrl('t'));
        assert_eq!(land_end(&mut state, FollowEnd::NoVerb), []);
        assert!(state.live_unsupported);
        for key in [Key::Alt('j'), Key::Esc, Key::Ctrl('t')] {
            assert_eq!(follows(&press(&mut state, key)), [], "{key:?}");
        }
        assert!(state.live.is_some());
    }

    /// A view that follows moves on to a new run. A held one stays on its run and knows of the new
    /// one, until End.
    #[test]
    fn new_run_waits_while_the_view_is_held() {
        let mut state = watching(5);
        let effects = land_page(&mut state, &[("r1", "done"), ("r2", "working")]);
        assert_eq!(follows(&effects), [(2, "hello", Some("r2"), 0)]);
        assert!(state.steps.steps.is_empty());
        land_steps(&mut state, 5);
        press(&mut state, Key::Up);
        let runs = [("r2", "done"), ("r3", "working")];
        assert_eq!(follows(&land_page(&mut state, &runs)), []);
        assert_eq!(newer_run(&state).as_deref(), Some("r3"));
        assert_eq!(state.steps.steps.len(), 5);
        let effects = press(&mut state, Key::End);
        assert_eq!(follows(&effects), [(3, "hello", Some("r3"), 0)]);
        assert_eq!(newer_run(&state), None);
        // A run the page has not named yet is no reason to go back to the one it names.
        let mut state = page(&[("r1", "done")]);
        press(&mut state, Key::Ctrl('t'));
        let id = state.steps.reader_id;
        let first = StepRecord {
            seq: 1,
            record: "run".to_string(),
            run_id: Some("r2".to_string()),
            ..StepRecord::default()
        };
        update(
            &mut state,
            Msg::Steps {
                id,
                records: vec![first],
                unread: 0,
            },
        );
        assert_eq!(follows(&land_page(&mut state, &[("r1", "done")])), []);
    }

    /// `i` opens the detail of the run over the view, and leaving it finds the view at its place.
    #[test]
    fn run_detail_opens_over_the_view() {
        for back in [Key::Esc, Key::Ctrl('t')] {
            let mut state = watching(60);
            press(&mut state, Key::PageUp);
            let before = state.live.clone();
            let effects = press(&mut state, Key::Char('i'));
            let run_id = "r1".to_string();
            assert_eq!(effects, [Effect::FetchRun { run_id }]);
            assert!(state.run_sheet());
            assert_eq!(press(&mut state, back), []);
            assert!(state.health.is_none());
            assert_eq!(state.live, before, "{back:?}");
        }
    }

    /// Ctrl+T in the detail of an older run reads that run, which no newer run takes away. Another
    /// bot in the view is read from its newest run.
    #[test]
    fn run_detail_opens_the_view_of_its_run() {
        let runs = [("r1", "done"), ("r2", "working")];
        let mut state = page(&runs);
        state.health = Some(Health {
            run: Some(RunRead {
                run_id: "r1".to_string(),
                ..RunRead::default()
            }),
            ..Health::default()
        });
        let effects = press(&mut state, Key::Ctrl('t'));
        assert_eq!(follows(&effects), [(1, "hello", Some("r1"), 0)]);
        land_steps(&mut state, 3);
        land_end(&mut state, FollowEnd::Ended);
        assert_eq!(follows(&land_page(&mut state, &runs)), []);
        assert_eq!(newer_run(&state), None);
        let effects = press(&mut state, Key::Alt('j'));
        assert_eq!(follows(&effects), [(2, "digest", None, 0)]);
        press(&mut state, Key::Alt('k'));
        press(&mut state, Key::Esc);
        let effects = press(&mut state, Key::Ctrl('t'));
        assert_eq!(follows(&effects), [(4, "hello", None, 0)]);
    }

    /// Nothing of the page under the view takes the mouse. The bots panel does where it is drawn.
    #[test]
    fn mouse_reaches_only_what_is_drawn() {
        let mut state = watching(3);
        state.zone = Zone::Panel;
        let before = state.chat_view.clone();
        for row in 0..23 {
            for column in (0..80).step_by(3) {
                update(&mut state, Msg::Click { column, row });
                update(&mut state, Msg::Drag { column: 40, row: 9 });
                assert_eq!((state.press, state.selection), (None, None));
                update(&mut state, Msg::Release);
            }
        }
        assert_eq!(state.chat_view, before);
        assert!(state.live.is_some() && state.zone == Zone::Panel);

        update(
            &mut state,
            Msg::Resize {
                cols: 120,
                rows: 24,
            },
        );
        let shown = |state: &State| state.chat_view.bot.clone().expect("a bot is shown").0;
        for row in 0..23 {
            update(&mut state, Msg::Click { column: 8, row });
            if shown(&state) == "digest" {
                break;
            }
        }
        assert_eq!(shown(&state), "digest");
        assert!(state.live.is_some());
    }

    /// A follow that was asked for by name reads that run, so a record that calls the run something
    /// else never starts the follow again.
    #[test]
    fn reader_of_a_named_run_is_started_once() {
        let mut state = watching(1);
        let effects = land_page(&mut state, &[("r1", "done"), ("r2", "working")]);
        assert_eq!(follows(&effects), [(2, "hello", Some("r2"), 0)]);
        let run = StepRecord {
            seq: 1,
            record: "run".to_string(),
            run_id: Some("r1".to_string()),
            ..StepRecord::default()
        };
        let msg = Msg::Steps {
            id: 2,
            records: vec![run],
            unread: 0,
        };
        assert_eq!(update(&mut state, msg), []);
        assert_eq!(state.steps.run_id.as_deref(), Some("r2"));
    }

    /// Ctrl+T in the detail of the newest run opens the view as the page does, so it moves on when
    /// the next run starts.
    #[test]
    fn run_detail_of_the_newest_run_follows_the_next_one() {
        let mut state = page(&[("r1", "done"), ("r2", "working")]);
        state.health = Some(Health {
            run: Some(RunRead {
                run_id: "r2".to_string(),
                ..RunRead::default()
            }),
            ..Health::default()
        });
        let effects = press(&mut state, Key::Ctrl('t'));
        assert_eq!(follows(&effects), [(1, "hello", None, 0)]);
        assert_eq!(state.steps.run_id.as_deref(), Some("r2"));
        let effects = land_page(&mut state, &[("r2", "done"), ("r3", "working")]);
        assert_eq!(follows(&effects), [(2, "hello", Some("r3"), 0)]);
    }

    /// A click on the bot that is already shown changes nothing of its page, which the view hides.
    #[test]
    fn mouse_on_the_shown_bot_leaves_its_page() {
        let mut state = watching(3);
        update(
            &mut state,
            Msg::Resize {
                cols: 120,
                rows: 24,
            },
        );
        state.chat_view.conversation = Some("release".to_string());
        let before = state.chat_view.clone();
        for row in 0..23 {
            update(&mut state, Msg::Click { column: 8, row });
            if state.chat_view.bot != before.bot {
                press(&mut state, Key::Alt('j'));
            }
            assert_eq!(state.chat_view, before, "row {row}");
        }
        assert!(state.live.is_some());
    }

    /// A held view keeps its first step through every width, and through a screen too small to draw
    /// while the steps under it go on.
    #[test]
    fn hold_survives_a_resize() {
        let mut state = watching(200);
        press(&mut state, Key::PageUp);
        let first = drawn(&state)[0];
        for (cols, rows) in [(59, 20), (100, 30), (99, 24), (10, 4), (24, 8), (160, 50)] {
            update(&mut state, Msg::Resize { cols, rows });
            land_steps(&mut state, 50);
            if !state.too_small() {
                assert_eq!(drawn(&state)[0], first, "{cols}x{rows}");
            }
        }
        assert_eq!(live(&state).pick(), Some(first));
    }

    /// A shown bot that is gone hands the view to the bot that takes the page, with one follow, and
    /// with no bot left the view closes.
    #[test]
    fn reader_leaves_a_removed_bot() {
        let mut state = watching(3);
        press(&mut state, Key::Alt('j'));
        press(&mut state, Key::Alt('k'));
        let id = state.steps.reader_id;
        let digest = crate::model::BoardRow {
            id: "digest".to_string(),
            ..crate::model::BoardRow::default()
        };
        crate::update::tabs::reconcile(&mut state, &[digest]);
        let effects = update(&mut state, Msg::Branch { name: None });
        assert_eq!(follows(&effects), [(id + 1, "digest", None, 0)]);
        crate::update::tabs::reconcile(&mut state, &[]);
        let effects = update(&mut state, Msg::Branch { name: None });
        assert_eq!(effects, [Effect::FollowStop]);
        assert!(state.live.is_none());
    }
}
