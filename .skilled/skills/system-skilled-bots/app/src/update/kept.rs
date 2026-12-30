// ───────────────────────────────────────────────────────────────────
// MODULE: Kept Run Reads
// ───────────────────────────────────────────────────────────────────

//! Which finished runs near the window are read, and how their reads land.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::BotId;
use crate::layout::chat::{chat_lines, chat_max_scroll, chat_width, chat_window_rows, ChatLine};
use crate::model::StepRecord;
use crate::state::{
    item_run_id, page_items, working_run, Effect, FollowEnd, PageItem, State, RUNS_KEPT,
};

use super::reads::holding_page;

// ───────────────────────────────────────────────────────────────────
// 2. TYPES AND CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The most reads of finished runs one pass asks for, nearest to the window first.
const KEPT_READS_PER_PASS: usize = 4;

/// The most reads of finished runs out at the same time.
const KEPT_READS_OUT: usize = 4;

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The runs near the window whose steps are not held yet, nearest first, at most
/// `KEPT_READS_PER_PASS`. Near the window means the rows in view plus one page above and one
/// page below. The run the live store holds, the working run and every run already held are left
/// out: their steps come from the follow or from a read already asked.
pub(super) fn wanted_kept(state: &State) -> Vec<(BotId, String)> {
    let Some(bot) = state.chat_view.bot.clone() else {
        return Vec::new();
    };
    let lines = chat_lines(state, chat_width(state));
    let rows = chat_window_rows(state);
    let len = lines.len();
    let scroll = state
        .chat_view
        .scroll_from_bottom
        .min(chat_max_scroll(state));
    // The window ends this many lines above the transcript's last line and is one page tall.
    let bottom = len.saturating_sub(scroll);
    let top = bottom.saturating_sub(rows);
    // One page of margin above the window and one below it.
    let lo = top.saturating_sub(rows);
    let hi = bottom.saturating_add(rows).min(len);
    let items = page_items(state);
    let messages = &state.chat.rows.messages;
    // How far a line stands from the window: none inside it, else the gap to its nearer edge.
    let distance = |at: usize| {
        if at < top {
            top - at
        } else if at >= bottom {
            at - bottom + 1
        } else {
            0
        }
    };
    // Each candidate run and the distance of its nearest line, in the order first seen.
    let mut found: Vec<(String, usize)> = Vec::new();
    // A text line belongs to the message whose head stands above it.
    let mut message: Option<usize> = None;
    for (at, line) in lines.iter().enumerate() {
        let near = at >= lo && at < hi;
        match line {
            ChatLine::Head(index) => {
                message = Some(*index);
                if near {
                    if let Some(run_id) = messages
                        .get(*index)
                        .and_then(|message| message.run_id.as_deref())
                    {
                        note(&mut found, run_id, distance(at));
                    }
                }
            }
            ChatLine::Text(_) if near => {
                if let Some(run_id) = message
                    .and_then(|index| messages.get(index))
                    .and_then(|message| message.run_id.as_deref())
                {
                    note(&mut found, run_id, distance(at));
                }
            }
            ChatLine::Event(item, _) | ChatLine::Closing(item) if near => {
                if let Some(PageItem::Run(run)) = items.get(*item) {
                    if let Some(run_id) = run.run_id.as_deref() {
                        note(&mut found, run_id, distance(at));
                    }
                }
            }
            ChatLine::Answer(item, _) | ChatLine::Card(item, _) if near => {
                // A decision item stands for the run that asked it while the page lists no run
                // for it: the item's id is the run's id, so its steps are read from here.
                if let Some(run_id) = items.get(*item).and_then(|item| item_run_id(state, item)) {
                    note(&mut found, run_id, distance(at));
                }
            }
            _ => {}
        }
    }
    // The run the live store holds and the working run are read by the follow, not here, and a
    // run with an entry is held, out or ended, so none of them is asked for again.
    let live_run = state.steps.run_id.as_deref();
    let working = working_run(state).and_then(|run| run.run_id.as_deref());
    // Nearest to the window first; the stable sort keeps the page's order among equals. Only as
    // many runs as the store holds count as near: one more would push out a run just read, which
    // would then be asked for again, and the page would never stop reading.
    found.sort_by_key(|(_, distance)| *distance);
    found.truncate(RUNS_KEPT);
    found
        .into_iter()
        .filter(|(run_id, _)| {
            Some(run_id.as_str()) != live_run
                && Some(run_id.as_str()) != working
                && state.kept.kept(run_id).is_none()
        })
        .take(KEPT_READS_PER_PASS)
        .map(|(run_id, _)| (bot.clone(), run_id))
        .collect()
}

/// Notes one candidate run, keeping the distance of its nearest line to the window.
fn note(found: &mut Vec<(String, usize)>, run_id: &str, distance: usize) {
    match found.iter_mut().find(|(id, _)| id == run_id) {
        Some((_, far)) => *far = (*far).min(distance),
        None => found.push((run_id.to_string(), distance)),
    }
}

/// Issues the reads `wanted_kept` names, as `Effect::FetchRunSteps`, and marks them asked. At
/// most `KEPT_READS_OUT` reads are out at the same time, so a pass issues only as many as are
/// free. A read that broke for a passing reason is forgotten once another bot's conversation is
/// shown, so opening the conversation anew asks for the run again; while the same conversation
/// is shown it is never asked again, and no pass loops on it.
pub(super) fn settle_kept(state: &mut State) -> Vec<Effect> {
    // A broken read belongs to the conversation it was asked under. Once another bot is shown
    // that conversation was left, and opening it anew may read the run again; the entries of
    // runs read well stay held whatever bot is shown.
    if let Some(shown) = state.chat_view.bot.clone() {
        state.kept.by_run.retain(|_, kept| {
            let broke = matches!(kept.outcome, Some(FollowEnd::Failed(_)));
            let elsewhere = kept.store.bot.as_ref().is_some_and(|bot| *bot != shown);
            !(broke && elsewhere)
        });
    }
    let out = state
        .kept
        .by_run
        .values()
        .filter(|kept| kept.reading)
        .count();
    let room = KEPT_READS_OUT.saturating_sub(out);
    let mut effects = Vec::new();
    for (bot, run_id) in wanted_kept(state).into_iter().take(room) {
        let id = state.kept.begin(&run_id);
        // The store names the bot whose run it reads, so a later pass knows the conversation
        // the read was asked under.
        if let Some(kept) = state.kept.by_run.get_mut(&run_id) {
            kept.store.bot = Some(bot.clone());
        }
        effects.push(Effect::FetchRunSteps { id, bot, run_id });
    }
    effects
}

/// Takes the records of a kept read. A reply of a read that was superseded, or whose run left
/// the bound, is dropped by the store itself.
pub(super) fn on_kept_steps(
    state: &mut State,
    id: u64,
    run_id: String,
    records: Vec<StepRecord>,
    unread: usize,
) {
    holding_page(state, |state| {
        state.kept.add(id, &run_id, records, unread);
    });
}

/// Takes the end of a kept read. A refusal that names no steps kept stays on the run, so the
/// page can say the work was not kept instead of asking again every pass.
pub(super) fn on_kept_ended(state: &mut State, id: u64, run_id: String, end: FollowEnd) {
    holding_page(state, |state| {
        state.kept.finish(id, &run_id, end);
    });
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::layout::chat::chat_window;
    use crate::model::{RunEntry, StatusRow, TimelineEntry, TimelinePayload};
    use crate::state::{Msg, Size};
    use crate::update::update;

    /// One `say` record, the smallest step a read can bring back.
    fn say(seq: u64, text: &str) -> StepRecord {
        StepRecord {
            seq,
            record: "say".to_string(),
            text: Some(text.to_string()),
            ..StepRecord::default()
        }
    }

    /// The page of `hello` with these runs, oldest first, each with a detail row under its head.
    fn page(runs: &[(&str, &str)]) -> State {
        let mut state = State {
            size: Size { cols: 80, rows: 24 },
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
        state.chat_view.bot = Some(BotId("hello".to_string()));
        let entries = runs
            .iter()
            .map(|(id, word)| {
                TimelineEntry::Run(RunEntry {
                    run_id: Some((*id).to_string()),
                    state: (*word).to_string(),
                    detail: Some("detail".to_string()),
                    ..RunEntry::default()
                })
            })
            .collect();
        state
            .timelines
            .by_bot
            .entry("hello".to_string())
            .or_default()
            .payload = Some(TimelinePayload {
            entries,
            ..TimelinePayload::default()
        });
        state
    }

    /// The page of `hello` with this many finished runs, `r0` oldest.
    fn many_page(count: usize) -> State {
        let runs: Vec<(String, String)> = (0..count)
            .map(|n| (format!("r{n}"), "done".to_string()))
            .collect();
        let refs: Vec<(&str, &str)> = runs
            .iter()
            .map(|(id, word)| (id.as_str(), word.as_str()))
            .collect();
        page(&refs)
    }

    /// The kept reads an effect list asks for: the read's number and its run.
    fn asked(effects: &[Effect]) -> Vec<(u64, String)> {
        effects
            .iter()
            .filter_map(|effect| match effect {
                Effect::FetchRunSteps { id, run_id, .. } => Some((*id, run_id.clone())),
                _ => None,
            })
            .collect()
    }

    /// Adds one finished run to the shown bot's page, newest last.
    fn add_run(state: &mut State, run_id: &str) {
        let shown = state
            .timelines
            .by_bot
            .get_mut("hello")
            .and_then(|shown| shown.payload.as_mut())
            .expect("the page holds a payload");
        shown.entries.push(TimelineEntry::Run(RunEntry {
            run_id: Some(run_id.to_string()),
            state: "done".to_string(),
            detail: Some("detail".to_string()),
            ..RunEntry::default()
        }));
    }

    /// Only the runs near the window are asked for: on a page far taller than three windows the
    /// oldest runs stand outside the window and its one-page margin, and never asked.
    #[test]
    fn only_the_runs_near_the_window_are_asked_for() {
        let mut state = many_page(60);
        let wanted = asked(&settle_kept(&mut state));
        assert!(!wanted.is_empty(), "the runs in view are asked for");
        assert!(wanted.len() <= KEPT_READS_PER_PASS);
        // The window at rest stands at the page's end with one page of margin above it. On a
        // screen of 24 rows no window is taller than 24 rows, so no run of the oldest half can
        // be near it on a page of 120 rows.
        for (_, run_id) in &wanted {
            let n: usize = run_id[1..].parse().expect("a numbered run");
            assert!(n >= 24, "{run_id} stands far above the window");
        }
        assert!(!wanted.iter().any(|(_, run_id)| run_id == "r0"));
    }

    /// A run already held is not asked again, while a run that comes near the window later is.
    #[test]
    fn a_run_already_held_is_not_asked_again() {
        let mut state = page(&[("r1", "done"), ("r2", "done"), ("r3", "done")]);
        let first = asked(&settle_kept(&mut state));
        assert_eq!(first.len(), 3, "the three runs in view are asked for");
        for (id, run_id) in &first {
            on_kept_steps(&mut state, *id, run_id.clone(), vec![say(1, "step")], 0);
            on_kept_ended(&mut state, *id, run_id.clone(), FollowEnd::Ended);
        }
        assert!(
            asked(&settle_kept(&mut state)).is_empty(),
            "a held run is not asked again"
        );
        add_run(&mut state, "r4");
        let later = asked(&settle_kept(&mut state));
        assert_eq!(later.len(), 1, "only the new run is asked for");
        assert_eq!(later[0].1, "r4");
    }

    /// A run whose steps were not kept is remembered and not asked again, while a run that comes
    /// near the window later is asked.
    #[test]
    fn a_run_whose_steps_were_not_kept_is_not_asked_again() {
        let mut state = page(&[("r1", "done"), ("r2", "done")]);
        let first = asked(&settle_kept(&mut state));
        assert_eq!(first.len(), 2);
        for (id, run_id) in &first {
            let end = match run_id.as_str() {
                "r1" => FollowEnd::NothingKept,
                _ => FollowEnd::Ended,
            };
            on_kept_ended(&mut state, *id, run_id.clone(), end);
        }
        assert_eq!(
            state.kept.kept("r1").and_then(|kept| kept.outcome.as_ref()),
            Some(&FollowEnd::NothingKept),
            "the refusal is remembered on the run"
        );
        assert!(
            asked(&settle_kept(&mut state)).is_empty(),
            "neither run is asked again"
        );
        add_run(&mut state, "r3");
        let later = asked(&settle_kept(&mut state));
        assert_eq!(later.len(), 1, "only the new run is asked for");
        assert_eq!(later[0].1, "r3");
    }

    /// A landing read does not move a scrolled window: the rows it drew stay under the window,
    /// and the read lands in its run's own store.
    #[test]
    fn a_landing_read_does_not_move_a_scrolled_window() {
        let mut state = many_page(60);
        state.chat_view.scroll_from_bottom = 20;
        let width = chat_width(&state);
        let rows = chat_window_rows(&state);
        let before = chat_window(&state, width, rows);
        let (id, run_id) = asked(&settle_kept(&mut state))
            .into_iter()
            .next()
            .expect("a read is asked for");
        update(
            &mut state,
            Msg::KeptSteps {
                id,
                run_id: run_id.clone(),
                records: vec![say(1, "step")],
                unread: 0,
            },
        );
        update(
            &mut state,
            Msg::KeptEnded {
                id,
                run_id: run_id.clone(),
                end: FollowEnd::Ended,
            },
        );
        assert_eq!(state.chat_view.scroll_from_bottom, 20);
        // The count of the lines above may grow with the read; every row under it stays.
        let under = |window: Vec<ChatLine>| -> Vec<ChatLine> {
            let counts = |line: &ChatLine| matches!(line, ChatLine::EarlierLines(_));
            assert_eq!(window.iter().filter(|line| counts(line)).count(), 1);
            window.into_iter().filter(|line| !counts(line)).collect()
        };
        assert_eq!(
            under(chat_window(&state, width, rows)),
            under(before),
            "the scrolled window keeps its rows"
        );
        assert_eq!(
            state.kept.of(&run_id).map(|store| store.steps.len()),
            Some(1),
            "the read landed in the run's own store"
        );
    }

    /// One pass asks for at most four reads, and with four out no pass asks for more until one
    /// lands.
    #[test]
    fn at_most_four_reads_are_issued_in_one_pass() {
        let mut state = page(&[
            ("r1", "done"),
            ("r2", "done"),
            ("r3", "done"),
            ("r4", "done"),
            ("r5", "done"),
            ("r6", "done"),
        ]);
        let first = asked(&settle_kept(&mut state));
        assert_eq!(
            first.len(),
            KEPT_READS_PER_PASS,
            "one pass asks for at most four reads"
        );
        assert!(
            asked(&settle_kept(&mut state)).is_empty(),
            "four reads out leave no room"
        );
        let (id, run_id) = first[0].clone();
        on_kept_ended(&mut state, id, run_id, FollowEnd::Ended);
        let second = asked(&settle_kept(&mut state));
        assert_eq!(second.len(), 1, "a landed read frees one place");
        let out = state
            .kept
            .by_run
            .values()
            .filter(|kept| kept.reading)
            .count();
        assert_eq!(out, KEPT_READS_OUT, "at most four reads are out at once");
    }

    /// A window with more runs near it than the store holds comes to rest: once every place is
    /// filled no pass pushes a run out to read another one.
    #[test]
    fn a_window_with_more_runs_than_the_store_holds_comes_to_rest() {
        let mut state = many_page(200);
        state.size = Size {
            cols: 80,
            rows: 100,
        };
        let mut reads = 0;
        for _ in 0..RUNS_KEPT * 2 {
            for (id, run_id) in asked(&settle_kept(&mut state)) {
                reads += 1;
                on_kept_ended(&mut state, id, run_id, FollowEnd::Ended);
            }
        }
        assert_eq!(reads, RUNS_KEPT, "each place is filled once");
    }

    /// A page without finished runs asks for nothing: no bot shown, only a working run, whose
    /// steps the follow reads, or no runs at all.
    #[test]
    fn a_page_without_finished_runs_asks_for_nothing() {
        let mut state = State::default();
        assert!(settle_kept(&mut state).is_empty(), "no bot is shown");
        let mut state = page(&[("r1", "working")]);
        assert!(
            asked(&settle_kept(&mut state)).is_empty(),
            "the working run is read by the follow"
        );
        let mut state = page(&[]);
        assert!(
            asked(&settle_kept(&mut state)).is_empty(),
            "the page holds no runs"
        );
    }

    /// A read that broke for a passing reason is never asked again while the same conversation
    /// is shown, and is asked again once another conversation was opened in between.
    #[test]
    fn a_broken_read_is_asked_again_only_after_another_conversation_is_opened() {
        let mut state = page(&[("r1", "done")]);
        let (id, run_id) = asked(&settle_kept(&mut state))
            .into_iter()
            .next()
            .expect("r1 is asked for");
        on_kept_ended(
            &mut state,
            id,
            run_id,
            FollowEnd::Failed("bots: steps-unreadable: EIO".to_string()),
        );
        for _ in 0..3 {
            assert!(
                asked(&settle_kept(&mut state)).is_empty(),
                "no pass loops on a broken read"
            );
        }
        // Another bot's conversation is opened, and the broken read is forgotten with it.
        state.chat_view.bot = Some(BotId("digest".to_string()));
        assert!(settle_kept(&mut state).is_empty());
        assert!(
            state.kept.kept("r1").is_none(),
            "the broken read is forgotten once another conversation is shown"
        );
        // Opening the first conversation anew asks for the run again.
        state.chat_view.bot = Some(BotId("hello".to_string()));
        let again = asked(&settle_kept(&mut state));
        assert_eq!(again.len(), 1, "the run is asked for again");
        assert_eq!(again[0].1, "r1");
    }

    /// The page of `hello` whose only entry is one item, open, whose id is its run's id.
    fn item_page(kind: Option<&str>, notice: Option<&str>) -> State {
        let mut state = page(&[]);
        let shown = state
            .timelines
            .by_bot
            .get_mut("hello")
            .and_then(|shown| shown.payload.as_mut())
            .expect("the page holds a payload");
        shown
            .entries
            .push(TimelineEntry::Item(crate::model::ItemEntry {
                id: crate::ids::ItemId("r1".to_string()),
                at: "2026-11-25T21:01:00.000Z".to_string(),
                question: "Ship it?".to_string(),
                state: crate::model::ItemState::Open,
                expires_at: "2026-11-26T01:14:04.000Z".to_string(),
                item_kind: kind.map(str::to_string),
                facts: crate::model::QuestionFacts {
                    notice: notice.map(str::to_string),
                    ..crate::model::QuestionFacts::default()
                },
                ..crate::model::ItemEntry::default()
            }));
        state
    }

    /// The run behind an open question is asked for by the item's id, which is its run's id,
    /// while the page lists no run for it, and not again once its steps are held.
    #[test]
    fn the_run_behind_an_open_question_is_asked_for_once() {
        let mut state = item_page(None, None);
        let first = asked(&settle_kept(&mut state));
        assert_eq!(first.len(), 1, "the asking run is asked for: {first:?}");
        assert_eq!(first[0].1, "r1");
        let (id, run_id) = first[0].clone();
        on_kept_steps(&mut state, id, run_id.clone(), vec![say(1, "step")], 0);
        on_kept_ended(&mut state, id, run_id, FollowEnd::Ended);
        for _ in 0..3 {
            assert!(
                asked(&settle_kept(&mut state)).is_empty(),
                "no pass loops on a held run"
            );
        }
    }

    /// An item that is no decision, and a notice, stand for no run: neither is asked for.
    #[test]
    fn an_item_that_is_no_decision_is_not_asked_for() {
        for mut state in [
            item_page(Some("memory-proposal"), None),
            item_page(None, Some("config-changed")),
        ] {
            assert!(
                asked(&settle_kept(&mut state)).is_empty(),
                "no read is asked for an item that stands for no run"
            );
        }
    }
}
