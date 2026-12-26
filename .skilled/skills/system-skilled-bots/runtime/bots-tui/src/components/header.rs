// ───────────────────────────────────────────────────────────────────
// MODULE: Top Bar
// ───────────────────────────────────────────────────────────────────

//! The header says what needs the operator, what failed and what may be wrong about both.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::collections::HashSet;

use ratatui::layout::Rect;
use ratatui::style::Style;
use ratatui::text::{Line, Span};
use ratatui::widgets::Paragraph;
use ratatui::Frame;
use unicode_width::UnicodeWidthStr;

use crate::layout::chat::question_page;
use crate::model::parse_utc;
use crate::state::{
    bot_count, group_counts, questions_unread, waiting, Group, State, HOLD_SECONDS,
};
use crate::style::look::{Look, Tier};
use crate::style::metrics::NARROW_BELOW;
use crate::style::sheet::SHEET;
use crate::text::age::{age_label, stale_label};
use crate::text::printable;

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// The product name at the header line's left edge.
pub const BRAND: &str = "BOTS";

/// Below this width only the first news of the row stands, without the product's name.
const BRANDED_FROM: usize = 40;

/// The age from which the screen says how old its reading is.
const STALE_AFTER_MS: i64 = 60_000;

/// The words that take the place of the waiting count while no questions read has landed.
const QUESTIONS_NOT_READ: &str = "Questions not read";

/// The name of a role the bar draws in, so the caller resolves it with the sheet that caller holds.
///
/// A component names a part and never a value, and a role copied out of the sheet const would keep
/// the weights of that const even when the caller draws with another one.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum RoleName {
    /// The product name at the row's left edge.
    AppTitle,
    /// The read age, in the quiet ink of times and meta.
    Quiet,
    /// A flag for a failed read, which a colour cannot carry alone.
    FlagFailed,
    /// The warning that the readings are old.
    FlagStale,
    /// The count of what waits on an answer at the strip's right edge, in the needs-you ink.
    Waiting,
}

impl RoleName {
    /// The style this role draws in, read from the look the caller draws with.
    pub fn style(self, look: &Look) -> Style {
        match self {
            RoleName::AppTitle => look.role(|roles| roles.app_title),
            RoleName::Quiet => look.role(|roles| roles.row_meta),
            RoleName::FlagFailed => look.role(|roles| roles.flag_failed),
            RoleName::FlagStale => look.role(|roles| roles.flag_stale),
            RoleName::Waiting => look.role(|roles| roles.mark_needs_you),
        }
    }
}

/// The top bar at one width: the runs it draws and the warning it had no room for.
pub struct TopBar {
    /// The styled runs of the row, in the order they draw, with the blanks between them.
    pub spans: Vec<Span<'static>>,
    /// The warning the row could not hold, which the caller draws somewhere else.
    pub overflow: Option<String>,
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The look a sentence with no frame behind it reads: the 16-colour tier with both flags off.
///
/// A sentence is text and not a style, so its glyph is the same at every tier and in Mono, and the
/// frame's last ASCII pass draws the stand-in of a terminal that cannot take it. One fixed look
/// therefore reads every glyph a line's words carry.
fn plain_look() -> Look {
    Look::new(&SHEET, Tier::C16, false, false)
}

/// The header's one line, the bot count and the age of the index it came from.
pub fn title(state: &State) -> String {
    let separator = plain_look().glyph(|glyphs| glyphs.separator);
    let bots = bot_label(state);
    let age = match state.status.rows.updated_at.as_deref().or(state
        .status
        .rows
        .built_at
        .as_deref())
    {
        None => "never".to_string(),
        Some(text) => match parse_utc(text) {
            Some(at) => age_label(state.now, at),
            None => "?".to_string(),
        },
    };
    format!("bots {separator} {bots} {separator} index {age}")
}

/// The warning the bar draws on the right: a failed read first, then the stale label, then each
/// channel whose listener needs a look.
pub fn flag(state: &State) -> Option<String> {
    if state.status.error.is_some() {
        return Some("status failed".to_string());
    }
    if !state.status.rows.stale {
        return listener_flag(state);
    }
    match state.status.rows.updated_at.as_deref().and_then(parse_utc) {
        Some(at) => Some(stale_label(state.now, at)),
        None => Some("stale".to_string()),
    }
}

/// The listener states the bar flags, most urgent first: a credential the provider refused, a stop
/// the provider forced for a setting a relaunch cannot fix, no listener running, and polls that
/// keep failing. `up` and any word the bar does not know are left off.
const FLAGGED_LISTENER_STATES: [&str; 4] = ["credential-rejected", "halted", "down", "degraded"];

/// The listener warning: the channels in each flagged state, grouped by state, absent while every
/// listener is up. With only down listeners it reads `listener down: a, b` as it always has.
pub fn listener_flag(state: &State) -> Option<String> {
    let parts: Vec<String> = FLAGGED_LISTENER_STATES
        .iter()
        .filter_map(|word| {
            let mut channels: Vec<&str> = state
                .status
                .rows
                .listeners
                .iter()
                .filter(|listener| listener.state == *word)
                .map(|listener| listener.channel.as_str())
                .collect();
            channels.sort_unstable();
            channels.dedup();
            (!channels.is_empty()).then(|| format!("{word}: {}", channels.join(", ")))
        })
        .collect();
    if parts.is_empty() {
        None
    } else {
        Some(format!("listener {}", parts.join("; ")))
    }
}

/// Whether a flag word reports a failure, which outranks a reading that is only old. Every
/// listener flag is one, whichever states it names.
pub fn is_failure(text: &str) -> bool {
    text == "status failed" || text.starts_with("listener ")
}

/// The bot count as a sentence, singular for one bot.
fn bot_label(state: &State) -> String {
    let count = bot_count(state);
    if count == 1 {
        "1 bot".to_string()
    } else {
        format!("{count} bots")
    }
}

/// How many open items the other identities the state root serves hold, none in a payload that
/// does not say.
pub fn waiting_elsewhere(state: &State) -> u64 {
    state.status.rows.checkout.as_ref().map_or(0, |scope| {
        scope
            .waiting_elsewhere
            .iter()
            .map(|other| other.waiting)
            .fold(0, u64::saturating_add)
    })
}

/// How old the screen's numbers are in words, once that is a minute or more. A younger reading is
/// not worth a place on the row. The page's own read counts while it has one, else the status read
/// the bots panel draws from, so a preview with no conversation read still says how old it is.
pub fn updated_label(state: &State) -> Option<String> {
    let at = state.chat.last_ok_at.or(state.status.last_ok_at)?;
    (state.now.saturating_sub(at) >= STALE_AFTER_MS)
        .then(|| format!("Updated {}", age_label(state.now, at)))
}

/// Whether a question waits that no open card is showing, which is what the key to the next one
/// is for.
fn another_waits(state: &State) -> bool {
    let open = state
        .card
        .as_ref()
        .map(|card| &card.facts().item)
        .or_else(|| state.overlay.as_ref().map(|overlay| &overlay.item_id));
    state
        .inbox
        .rows
        .iter()
        .any(|item| waiting(state, item) && Some(&item.id) != open)
}

/// Whether the only question that waits is one the operator put off, which is no next one.
fn put_off_alone(state: &State) -> bool {
    let mut waits = crate::state::waiting_items(state).into_iter();
    let first = waits.next();
    waits.next().is_none() && first.is_some_and(|item| state.later_questions.contains(&item.id))
}

/// What takes the right end of the row ahead of the key to the next question.
enum Notice {
    /// A send failed after its card was left, so only this row still says so.
    NotSent(String),
    /// The words after the key, longest first.
    TakeBack(Vec<String>),
    /// The answer of the open question was just taken back, and the card hides the row of the talk
    /// that says so.
    TakenBack,
}

/// Whether the question that takes the whole window is open again because its answer was taken back
/// a moment ago.
fn just_reopened(state: &State) -> bool {
    let open = state.overlay.as_ref().map(|open| &open.item_id);
    let since = state.now - i64::from(HOLD_SECONDS) * 1_000;
    let mut said = state.last_said.iter();
    said.any(|said| Some(&said.id) == open && said.taken_back_at.is_some_and(|at| at > since))
        && question_page(state)
}

/// The failed send, else the answer that can still be taken back while its bot is not on screen.
fn right_notice(state: &State, width: usize) -> Option<Notice> {
    let name = |bot: &str| printable(&crate::state::bot_name(state, bot));
    if let Some(id) = &state.overlay_view.unsent {
        let bot = state
            .inbox
            .rows
            .iter()
            .find(|item| &item.id == id)
            .map(|item| name(&item.bot_id));
        if let Some(bot) = bot {
            return Some(Notice::NotSent(bot));
        }
    }
    if just_reopened(state) {
        return Some(Notice::TakenBack);
    }
    let offer = state.take_back_offer()?;
    let seconds = offer.seconds?;
    if crate::state::shown_bot(state) == Some(offer.bot.as_str()) {
        return None;
    }
    let bot = name(&offer.bot);
    let forms = match width {
        w if w >= usize::from(NARROW_BELOW) => vec![
            format!(" Take back {bot} {seconds}s"),
            format!(" Take back {seconds}s"),
        ],
        w if w >= BRANDED_FROM => vec![format!(" Take back {seconds}s")],
        _ => vec![format!(" {bot} {seconds}s"), format!(" {seconds}s")],
    };
    Some(Notice::TakeBack(forms))
}

/// The header line. It holds no key to the other view, which stands in the footer.
pub fn top_bar(state: &State, width: u16, look: &Look) -> TopBar {
    let width = usize::from(width);
    let narrow = width < usize::from(NARROW_BELOW);
    let primary = RoleName::AppTitle.style(look);
    let bots = state
        .inbox
        .rows
        .iter()
        .filter(|item| waiting(state, item))
        .map(|item| item.bot_id.as_str())
        .collect::<HashSet<_>>()
        .len();
    // A screen that never read the questions has no count, and silence would read as none.
    let asked = match questions_unread(state) {
        true => Some((QUESTIONS_NOT_READ.to_string(), RoleName::FlagFailed)),
        false => match bots {
            0 => None,
            1 => Some(("1 needs you".to_string(), RoleName::Waiting)),
            n => Some((format!("{n} need you"), RoleName::Waiting)),
        },
    };
    let notice = right_notice(state, width);
    // The way to take an answer back needs the room of the failed count on a narrow row.
    let failed = group_counts(state)[Group::Failed as usize];
    let gives_way = narrow && matches!(notice, Some(Notice::TakeBack(_)));
    let failed =
        (failed > 0 && !gives_way).then(|| (format!("{failed} failed"), RoleName::FlagFailed));
    let warning = flag(state).map(|text| {
        let role = match is_failure(&text) {
            true => RoleName::FlagFailed,
            false => RoleName::FlagStale,
        };
        (printable(&text), role)
    });
    let elsewhere = match waiting_elsewhere(state) {
        n if n > 0 && !narrow => Some((format!("{n} waiting elsewhere"), RoleName::Waiting)),
        _ => None,
    };

    let mut news: Vec<(String, RoleName)> = Vec::new();
    news.extend(asked);
    news.extend(failed);
    let warning_at = news.len();
    news.extend(warning.clone());
    news.extend(elsewhere);
    let bare = width < BRANDED_FROM;
    if bare {
        news.truncate(1);
    }

    let gap = if narrow { 2 } else { 4 };
    let brand_width = 1 + BRAND.width();
    // The product's name gives way before the words that say what needs the operator.
    let branded = news
        .first()
        .is_none_or(|(words, _)| !bare && brand_width + gap + words.width() <= width);
    let needed = |news: &[(String, RoleName)]| {
        let lead = if branded { brand_width + gap } else { 1 };
        let words: usize = news.iter().map(|(words, _)| words.width()).sum();
        lead + words + 2 * news.len().saturating_sub(1)
    };
    // The warning of a failed read says the numbers may be missing, so the count of the failed
    // bots gives way to it.
    let failure = matches!(warning, Some((_, RoleName::FlagFailed)));
    if narrow && failure && warning_at > 0 && needed(&news) > width {
        if let Some(at) = news
            .iter()
            .position(|(words, _)| words.ends_with(" failed") && !words.starts_with("status"))
        {
            news.remove(at);
        }
    }

    let mut spans = vec![Span::raw(" ")];
    let mut used = 1;
    if branded {
        spans.push(Span::styled(BRAND, primary));
        used = brand_width;
    }
    let mut counted = false;
    let mut warned = false;
    for (words, role) in news {
        let lead = match (counted, branded) {
            (true, _) => 2,
            (false, true) => gap,
            (false, false) => 0,
        };
        if used + lead + words.width() > width {
            continue;
        }
        used += lead + words.width();
        counted = true;
        warned |= warning.as_ref().is_some_and(|(text, _)| *text == words);
        spans.push(Span::raw(" ".repeat(lead)));
        spans.push(Span::styled(words, role.style(look)));
    }

    // The right end holds one thing: an answer that did not leave or was taken back, the way to
    // take one back, the
    // key to a question that is not open, else the age of a reading that is a minute old.
    let quiet = look.role(|roles| roles.footer_key_secondary);
    let key = crate::keys::next_waiting_key();
    let choices: Vec<Vec<(String, Style)>> = if let Some(notice) = notice {
        match notice {
            Notice::NotSent(bot) => vec![vec![(
                format!("Not sent: {bot}"),
                RoleName::FlagFailed.style(look),
            )]],
            Notice::TakenBack => vec![vec![("Taken back".to_string(), quiet)]],
            Notice::TakeBack(forms) => forms
                .into_iter()
                .map(|words| vec![("Ctrl+X".to_string(), primary), (words, quiet)])
                .collect(),
        }
    } else if another_waits(state) && !questions_unread(state) && put_off_alone(state) {
        vec![
            vec![(key.clone(), primary), (" Answer".to_string(), quiet)],
            vec![(key, primary)],
        ]
    } else if another_waits(state) && !questions_unread(state) {
        vec![
            vec![
                (key.clone(), primary),
                (" Next question".to_string(), quiet),
            ],
            vec![(key.clone(), primary), (" Next".to_string(), quiet)],
            vec![(key, primary)],
        ]
    } else {
        updated_label(state)
            // A warning already says the reading is old or missing.
            .filter(|_| !narrow && warning.is_none())
            .map(|text| vec![(text, RoleName::Quiet.style(look))])
            .into_iter()
            .collect()
    };
    // One blank stays at the row's end where there is room for it, and two part the sides.
    let placed = choices.into_iter().find_map(|parts| {
        let size: usize = parts.iter().map(|(text, _)| text.width()).sum();
        let free = width.checked_sub(used + size + 2)?;
        Some((used + 2 + free.saturating_sub(1), parts))
    });
    if let Some((at, parts)) = placed {
        spans.push(Span::raw(" ".repeat(at - used)));
        spans.extend(
            parts
                .into_iter()
                .map(|(text, style)| Span::styled(text, style)),
        );
    }
    TopBar {
        spans,
        overflow: flag(state).filter(|_| !warned),
    }
}

/// Returns any warning that needs the status row instead.
pub fn draw_top_bar(frame: &mut Frame, area: Rect, state: &State, look: &Look) -> Option<String> {
    let bar = top_bar(state, area.width, look);
    frame.render_widget(Paragraph::new(Line::from(bar.spans)), area);
    bar.overflow
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use ratatui::backend::TestBackend;
    use ratatui::Terminal;

    use crate::ids::ItemId;
    use crate::model::{InboxItem, ItemState, StatusPayload, StatusRow};
    use crate::state::Remote;

    /// A state on one tab with four bots behind a landed status read, one read per surface and two
    /// open inbox items, which is the frame the mockups count.
    fn mockup() -> State {
        State {
            status: Remote {
                rows: StatusPayload {
                    updated_at: Some("2026-11-25T21:13:52.000Z".to_string()),
                    rows: (0..4)
                        .map(|_| StatusRow {
                            kind: "bot".to_string(),
                            ..StatusRow::default()
                        })
                        .collect(),
                    ..StatusPayload::default()
                },
                last_ok_at: parse_utc("2026-11-25T21:13:52.000Z"),
                ..Remote::default()
            },
            activity: Remote {
                last_ok_at: parse_utc("2026-11-25T21:13:52.000Z"),
                ..Remote::default()
            },
            routines: Remote {
                last_ok_at: parse_utc("2026-11-25T21:13:52.000Z"),
                ..Remote::default()
            },
            chat: Remote {
                last_ok_at: parse_utc("2026-11-25T21:13:52.000Z"),
                ..Remote::default()
            },
            inbox: Remote {
                rows: (0..2)
                    .map(|index| InboxItem {
                        id: ItemId(format!("i{index}")),
                        state: ItemState::Open,
                        ..InboxItem::default()
                    })
                    .collect(),
                last_ok_at: parse_utc("2026-11-25T21:13:52.000Z"),
                ..Remote::default()
            },
            now: parse_utc("2026-11-25T21:14:04.000Z").unwrap(),
            ..State::default()
        }
    }

    /// Three named bots: two wait on an answer and the third has a run at work in a fresh read,
    /// with no failed run, so the header counts two that need you and one at work.
    fn counted() -> State {
        let mut state = mockup();
        state.status.rows.rows = ["alpha", "beta", "gamma"]
            .into_iter()
            .map(|id| StatusRow {
                kind: "bot".to_string(),
                bot_id: id.to_string(),
                ..StatusRow::default()
            })
            .collect();
        for (item, bot) in state.inbox.rows.iter_mut().zip(["alpha", "beta"]) {
            item.bot_id = bot.to_string();
        }
        state.activity.rows = vec![crate::model::ActivityGroup {
            id: "working".to_string(),
            title: "Working".to_string(),
            rows: vec![crate::model::ActivityRow {
                bot_id: "gamma".to_string(),
                state: crate::model::RunState::Working,
                at: "2026-11-25T21:13:00.000Z".to_string(),
                ..crate::model::ActivityRow::default()
            }],
        }];
        state
    }

    #[test]
    fn the_header_names_who_waits_and_the_key_to_them() {
        let (row, overflow) = bar(&counted(), 80);
        assert_eq!(
            row,
            format!("{:<59}Ctrl+N Next question ", " BOTS    2 need you")
        );
        assert_eq!(overflow, None);
        assert_eq!(
            bar(&counted(), 40).0,
            format!("{:<19}Ctrl+N Next question ", " BOTS  2 need you")
        );
        assert_eq!(
            bar(&counted(), 32).0,
            format!("{:<20}Ctrl+N Next ", " 2 need you")
        );
        let mut one = counted();
        one.inbox.rows[1].bot_id = "alpha".into();
        assert!(bar(&one, 80).0.contains("1 needs you"));
    }

    /// For ten seconds the row names the way to take back an answer given to a bot that is not on
    /// screen, and a send that failed unseen is named at every width.
    #[test]
    fn the_right_end_names_an_answer_to_take_back_or_one_that_did_not_leave() {
        let mut state = counted();
        let item = state.inbox.rows[0].clone();
        state.note_sent(
            &crate::state::AnswerCall {
                id: item.id.clone(),
                text: "approve".to_string(),
                answers: Vec::new(),
                scope: None,
                hold: Some(10),
                target: None,
                shown: None,
            },
            item.bot_id.clone(),
        );
        state.note_given(&item.id);
        state.now += 2_000;
        let want = format!("Ctrl+X Take back {} 8s ", item.bot_id);
        assert!(
            bar(&state, 80).0.ends_with(&want),
            "{:?}",
            bar(&state, 80).0
        );
        let narrow = bar(&state, 46).0;
        assert!(narrow.ends_with("Ctrl+X Take back 8s "), "{narrow:?}");
        state.now += 8_000;
        assert!(!bar(&state, 80).0.contains("Ctrl+X"));

        state.overlay_view.unsent = Some(item.id.clone());
        let want = format!("Not sent: {} ", item.bot_id);
        for width in [46, 80] {
            assert!(bar(&state, width).0.ends_with(&want), "{width}");
        }
    }

    /// With nothing waiting the right end says how old the reading is, from a minute on and only
    /// where the list and the page stand side by side.
    #[test]
    fn the_read_age_stands_from_a_minute_on() {
        let mut calm = counted();
        calm.inbox.rows.clear();
        assert_eq!(bar(&calm, 80).0.trim_end(), " BOTS");
        calm.now = parse_utc("2026-11-25T21:15:52.000Z").unwrap();
        assert_eq!(bar(&calm, 80).0, format!("{:<65}Updated 2m ago ", " BOTS"));
        assert_eq!(bar(&calm, 59).0.trim_end(), " BOTS");
    }

    /// Counts whose sum passes the largest count a payload can hold stop at that largest count
    /// rather than overflowing, so a malformed payload never takes the screen down.
    #[test]
    fn waiting_counts_past_the_largest_stop_there() {
        use crate::model::{CheckoutScope, WaitingElsewhere};
        let mut state = mockup();
        state.status.rows.checkout = Some(CheckoutScope {
            waiting_elsewhere: vec![
                WaitingElsewhere {
                    identity: "other/one".to_string(),
                    waiting: u64::MAX,
                    checkout: Default::default(),
                },
                WaitingElsewhere {
                    identity: "other/two".to_string(),
                    waiting: 2,
                    checkout: Default::default(),
                },
            ],
            ..CheckoutScope::default()
        });
        assert_eq!(waiting_elsewhere(&state), u64::MAX);
    }

    /// The bar's one row at a width and the warning it could not hold.
    fn bar(state: &State, width: u16) -> (String, Option<String>) {
        let look = plain_look();
        let mut terminal =
            Terminal::new(TestBackend::new(width, 1)).expect("the test terminal opens");
        let mut overflow = None;
        terminal
            .draw(|frame| overflow = draw_top_bar(frame, frame.area(), state, &look))
            .expect("the frame draws");
        let buffer = terminal.backend().buffer();
        let row: String = (0..width).map(|x| buffer[(x, 0)].symbol()).collect();
        (row, overflow)
    }

    /// Below forty columns only the first news stands, without the product's name.
    #[test]
    fn a_narrow_row_keeps_only_the_first_news() {
        let (row, overflow) = bar(&counted(), 24);
        assert_eq!(row, format!("{:<13}Ctrl+N Next", " 2 need you"));
        assert_eq!(overflow, None);
    }

    /// A flag that does not fit the row is handed back rather than dropped, so a narrow frame can
    /// still say the read failed.
    #[test]
    fn top_bar_returns_the_flag_it_cannot_hold() {
        let mut state = counted();
        state.status.rows.stale = true;
        state.now = parse_utc("2026-11-25T21:15:52.000Z").unwrap();

        let (row, overflow) = bar(&state, 24);
        assert!(row.starts_with(" 2 need you"), "{row:?}");
        assert_eq!(overflow, Some("stale 2m".to_string()));

        let (wide, overflow) = bar(&state, 100);
        assert!(wide.contains("2 need you  stale 2m"), "{wide:?}");
        assert_eq!(overflow, None);
    }

    /// A first questions read that failed is named at every width, in place of a count the
    /// screen does not have.
    #[test]
    fn a_failed_question_read_is_named_at_every_width() {
        let mut state = counted();
        state.inbox = Remote {
            error: Some("index locked".into()),
            ..Remote::default()
        };
        for width in [24, 32, 40, 59, 60, 80, 120] {
            let (row, _) = bar(&state, width);
            assert!(row.contains("Questions not read"), "{width}: {row:?}");
            assert!(!row.contains("Ctrl+N"), "{width}: {row:?}");
            assert!(!row.contains("Tab "), "{width}: {row:?}");
        }
    }

    /// The bar counts bot rows only, so a needs-you row is not a bot.
    #[test]
    fn bot_label_counts_only_bot_rows() {
        let mut state = mockup();
        assert_eq!(bot_label(&state), "4 bots");

        state.status.rows.rows.truncate(1);
        assert_eq!(bot_label(&state), "1 bot");

        state.status.rows.rows.clear();
        assert_eq!(bot_label(&state), "0 bots");
    }

    /// A listener stopped on a rejected credential and one whose polls keep failing are flagged
    /// beside a down one, grouped by state with the most urgent first, and the flag reads as a
    /// failure; with every listener up there is no flag.
    #[test]
    fn listener_flag_names_rejected_and_degraded_listeners_beside_down_ones() {
        use crate::model::ListenerRow;
        let row = |channel: &str, word: &str| ListenerRow {
            identity: "o/r".to_string(),
            channel: channel.to_string(),
            state: word.to_string(),
            since: None,
        };
        let mut state = mockup();
        state.status.rows.listeners = vec![
            row("telegram", "down"),
            row("slack", "credential-rejected"),
            row("signal", "degraded"),
            row("discord", "halted"),
            row("whatsapp", "up"),
        ];
        let text = listener_flag(&state).expect("four listeners need a look");
        assert_eq!(
            text,
            "listener credential-rejected: slack; halted: discord; down: telegram; degraded: signal"
        );
        assert!(is_failure(&text));
        state.status.rows.listeners = vec![row("slack", "credential-rejected")];
        assert_eq!(
            listener_flag(&state).as_deref(),
            Some("listener credential-rejected: slack")
        );
        state.status.rows.listeners = vec![row("telegram", "up")];
        assert_eq!(listener_flag(&state), None);
    }
}
