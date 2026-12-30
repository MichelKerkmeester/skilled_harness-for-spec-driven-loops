// ───────────────────────────────────────────────────────────────────
// MODULE: Chat Paging
// ───────────────────────────────────────────────────────────────────

//! Paging alone draws every line of the talk, at every size and whatever stands under it.

use std::collections::BTreeSet;
use std::ops::RangeInclusive;

use bots_tui::ids::{BotId, Surface};
use bots_tui::keys::Key;
use bots_tui::layout::chat::{
    chat_lines, chat_max_scroll, chat_transcript_rows, chat_width, chat_window, chat_window_rows,
    ChatLine,
};
use bots_tui::model::{InboxItem, ItemState, Transcript};
use bots_tui::state::{ChatMode, ChatQueued, ChatSending, Msg, Payload, State};
use bots_tui::update::update;
use serde_json::json;

use super::support::*;

/// What stands under the talk or in it while it is paged.
#[derive(Clone, Copy, Debug)]
enum Under {
    Nothing,
    Working,
    Queued,
    WorkingAndQueued,
    Question,
    Draft,
    DraftWorking,
    DraftWorkingAndQueued,
}

const UNDER: [Under; 8] = [
    Under::Nothing,
    Under::Working,
    Under::Queued,
    Under::WorkingAndQueued,
    Under::Question,
    Under::Draft,
    Under::DraftWorking,
    Under::DraftWorkingAndQueued,
];

/// A draft tall enough to press the talk down to the few rows the input leaves it.
const TALL_DRAFT: &str = "one\ntwo\nthree\nfour\nfive";

/// A talk over three days whose text lines are numbered in reading order, with some turns longer
/// than a small window.
fn numbered_talk() -> (Transcript, u32) {
    let mut last = 0_u32;
    let mut messages = Vec::new();
    for day in [23, 24, 25] {
        for turn in 0..3 {
            for (role, count) in [("human", 1), ("bot", if turn == 1 { 7 } else { 3 })] {
                let text: Vec<String> = (0..count)
                    .map(|_| {
                        last += 1;
                        format!("L{last:03}")
                    })
                    .collect();
                messages.push(json!({
                    "id": format!("{role}{day}{turn}"),
                    "botId": HELLO,
                    "role": role,
                    "text": text.join("\n"),
                    "at": format!("2026-11-{day}T1{turn}:00:00.000Z"),
                    "runId": null,
                    "by": "ada",
                }));
            }
        }
    }
    let talk = serde_json::from_value(
        json!({"version": 1, "conversationId": HELLO, "messages": messages}),
    );
    (talk.expect("the talk parses"), last)
}

fn paged_state(cols: u16, rows: u16, under: Under) -> State {
    let mut state = base(cols, rows);
    no_question(&mut state);
    state.chat_view.mode = ChatMode::Typing;
    land(&mut state, Surface::Chat, Payload::Chat(numbered_talk().0));
    if matches!(
        under,
        Under::Draft | Under::DraftWorking | Under::DraftWorkingAndQueued
    ) {
        state.chat_view.draft = TALL_DRAFT.to_string();
        state.chat_view.caret = TALL_DRAFT.len();
    }
    if matches!(
        under,
        Under::Working
            | Under::WorkingAndQueued
            | Under::DraftWorking
            | Under::DraftWorkingAndQueued
    ) {
        state.chat_view.sending = Some(ChatSending {
            bot: hello(),
            text: "go".to_string(),
            removed: 0,
            started_at: state.now,
        });
    }
    if matches!(
        under,
        Under::Queued | Under::WorkingAndQueued | Under::DraftWorkingAndQueued
    ) {
        state.chat_view.queued = Some(ChatQueued {
            bot: hello(),
            conversation: None,
            text: "next one".to_string(),
            removed: 0,
        });
    }
    if matches!(under, Under::Question) {
        let item = InboxItem {
            id: bots_tui::ids::ItemId("i9".to_string()),
            bot_id: BotId(HELLO.to_string()).0,
            question: "Go on?".to_string(),
            state: ItemState::Open,
            options: vec!["yes".to_string(), "no".to_string()],
            at: "2026-11-25T20:00:00.000Z".to_string(),
            ..InboxItem::default()
        };
        state.closed_questions.push(item.id.clone());
        land(&mut state, Surface::Inbox, Payload::Inbox(vec![item]));
    }
    state
}

/// The numbered lines the frame draws.
fn drawn(state: &State) -> BTreeSet<u32> {
    let (cols, rows) = (state.size.cols, state.size.rows);
    let mut out = BTreeSet::new();
    for row in draw_frame(state, cols, rows) {
        let cells: Vec<char> = row.chars().collect();
        for word in cells.windows(4) {
            if word[0] == 'L' && word[1..].iter().all(char::is_ascii_digit) {
                out.insert(word[1..].iter().collect::<String>().parse().unwrap_or(0));
            }
        }
    }
    out
}

/// The display line of the talk that holds this numbered line.
fn line_index(state: &State, number: u32) -> usize {
    let word = format!("L{number:03}");
    chat_lines(state, chat_width(state))
        .iter()
        .position(|line| format!("{line:?}").contains(&word))
        .expect("the numbered line stands in the talk")
}

/// Whether the window holds a line with words, numbered or not, rather than only days, names,
/// blanks and markers.
fn says_something(state: &State) -> bool {
    chat_window(state, chat_width(state), chat_window_rows(state))
        .iter()
        .any(|line| match line {
            ChatLine::Text(text) => !text.line.is_empty(),
            ChatLine::Day(_) | ChatLine::DayMarked(..) | ChatLine::Head(_) | ChatLine::Blank => {
                false
            }
            ChatLine::EarlierLines(_) | ChatLine::Newer(_) | ChatLine::Below(_) => false,
            _ => true,
        })
}

/// Whether any scroll position draws a numbered line of the talk. The answer comes from the frames
/// alone, so what stands under the talk may take every row and a lost line still counts.
fn any_position_draws_a_line(state: &State) -> bool {
    let mut state = state.clone();
    (0..=chat_lines(&state, chat_width(&state)).len()).any(|scroll| {
        state.chat_view.scroll_from_bottom = scroll;
        !drawn(&state).is_empty()
    })
}

/// Presses the page key until the frame stops changing, returning every line drawn on the way.
fn page_through(state: &mut State, key: Key, at: &str) -> BTreeSet<u32> {
    let mut before = drawn(state);
    let mut seen = before.clone();
    for _ in 0..200 {
        let scroll = state.chat_view.scroll_from_bottom;
        state.footer_unseen = false;
        update(state, Msg::Key(key));
        if state.chat_view.scroll_from_bottom == scroll {
            return seen;
        }
        let now = drawn(state);
        // Two successive pages share a line. Only where the next line stands further off than the
        // window has rows between its two markers can they not.
        if before.intersection(&now).next().is_none() {
            let (lower, upper) = if key == Key::PageUp {
                (&now, &before)
            } else {
                (&before, &now)
            };
            if let (Some(last), Some(first)) = (lower.last(), upper.first()) {
                let gap = line_index(state, *first) - line_index(state, *last) + 1;
                let room = chat_window_rows(state).saturating_sub(2).max(1);
                assert!(
                    gap > room,
                    "{at} {key:?}: no shared line, {before:?} then {now:?}"
                );
            }
        }
        // Every page a press lands on says something, short of the top of the conversation.
        let at_end = state.chat_view.scroll_from_bottom == 0;
        let at_top = state.chat_view.scroll_from_bottom == chat_max_scroll(state);
        assert!(
            !now.is_empty() || at_end || at_top || says_something(state),
            "{at} {key:?}: a page with no words"
        );
        seen.extend(now.iter().copied());
        before = now;
    }
    panic!("{at} {key:?}: paging never came to rest");
}

fn sweep(cols: u16, heights: RangeInclusive<u16>) {
    let all: BTreeSet<u32> = (1..=numbered_talk().1).collect();
    let mut wrong = Vec::new();
    let mut paged = 0;
    for rows in heights {
        for under in UNDER {
            let at = format!("{cols}x{rows} {under:?}");
            let mut state = paged_state(cols, rows, under);
            assert!(!state.too_small(), "{at}: no frame is drawn");
            // Where what stands under the talk takes every row, no key can draw a line of it. A
            // size is passed over only when no frame draws one, and the layout must agree that
            // the talk has no row there.
            if !any_position_draws_a_line(&state) {
                assert_eq!(
                    chat_transcript_rows(&state),
                    0,
                    "{at}: the talk has rows and no position draws a line"
                );
                continue;
            }
            paged += 1;
            let up = page_through(&mut state, Key::PageUp, &at);
            let top = state.chat_view.scroll_from_bottom;
            let down = page_through(&mut state, Key::PageDown, &at);
            assert_eq!(
                state.chat_view.scroll_from_bottom, 0,
                "{at}: not back at the end"
            );
            for (way, seen) in [("up", up), ("down", down)] {
                let missed: Vec<_> = all.difference(&seen).collect();
                if !missed.is_empty() {
                    wrong.push(format!("{at} {way} from {top}: {missed:?}"));
                }
            }
            // The first page down from the very top moves the talk.
            let mut state = paged_state(cols, rows, under);
            page_through(&mut state, Key::PageUp, &at);
            let before = draw_frame(&state, cols, rows);
            let named = before.iter().any(|row| row.contains("PgDn"));
            state.footer_unseen = false;
            update(&mut state, Msg::Key(Key::PageDown));
            if named && draw_frame(&state, cols, rows) == before {
                wrong.push(format!("{at}: PgDn is named at the top and moves nothing"));
            }
        }
    }
    assert!(wrong.is_empty(), "{}", wrong.join("\n"));
    assert!(paged > 0, "no size was paged");
}

#[test]
fn paging_draws_every_line_at_24_columns_on_low_windows() {
    sweep(24, 8..=27);
}

#[test]
fn paging_draws_every_line_at_24_columns_on_tall_windows() {
    sweep(24, 28..=40);
}

#[test]
fn paging_draws_every_line_at_40_columns_on_low_windows() {
    sweep(40, 8..=27);
}

#[test]
fn paging_draws_every_line_at_40_columns_on_tall_windows() {
    sweep(40, 28..=40);
}

#[test]
fn paging_draws_every_line_at_60_columns_on_low_windows() {
    sweep(60, 8..=27);
}

#[test]
fn paging_draws_every_line_at_60_columns_on_tall_windows() {
    sweep(60, 28..=40);
}

#[test]
fn paging_draws_every_line_at_80_columns_on_low_windows() {
    sweep(80, 8..=27);
}

#[test]
fn paging_draws_every_line_at_80_columns_on_tall_windows() {
    sweep(80, 28..=40);
}

#[test]
fn paging_draws_every_line_at_120_columns_on_low_windows() {
    sweep(120, 8..=27);
}

#[test]
fn paging_draws_every_line_at_120_columns_on_tall_windows() {
    sweep(120, 28..=40);
}
