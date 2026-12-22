// ───────────────────────────────────────────────────────────────────
// MODULE: Top Bar
// ───────────────────────────────────────────────────────────────────

//! The dashboard header shows waiting bots and the last refresh or a warning.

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

use crate::model::parse_utc;
use crate::state::{bot_count, group_counts, questions_unread, waiting, Group, State};
use crate::style::look::{Look, Tier};
use crate::style::metrics::RULED_SIDEBAR_FROM;
use crate::style::sheet::SHEET;
use crate::text::age::{age_label, stale_label};
use crate::text::printable;

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// The product name at the header line's left edge.
pub const BRAND: &str = "BOTS";

/// The columns left of the other view's key from which a list drawn alone counts its bots.
const COUNTED_FROM: usize = 27;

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

/// The text the bar draws at its right edge, with the role it draws in.
///
/// A flag outranks the bot count because it says the numbers on the screen may be wrong, and a
/// failure outranks a stale reading because it says they may be missing as well. With no flag, a
/// count of items open in other identities takes the place of the read age, in the needs-you ink,
/// so a wait in another repository reads from this screen. The waits here read on the left, in the
/// header's own counts.
pub fn right_text(state: &State) -> (String, RoleName) {
    match flag(state) {
        Some(text) => {
            let role = match is_failure(&text) {
                true => RoleName::FlagFailed,
                false => RoleName::FlagStale,
            };
            (printable(&text), role)
        }
        None => match waiting_elsewhere(state) {
            0 => (updated_label(state), RoleName::Quiet),
            n => (format!("{n} waiting elsewhere"), RoleName::Waiting),
        },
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

/// How old the page's own last good read is, which the header line carries at its right end so
/// the status bar keeps its room for news. A page that has never read says nothing there, because
/// another surface's read says nothing about this one.
pub fn read_label(state: &State) -> String {
    refresh_label(state, "read")
}

/// How old the screen's numbers are: the page's own read while it has one, else the status read
/// the bots panel draws from, so a page that previews a bot with no conversation read still says
/// how fresh the screen is.
fn updated_label(state: &State) -> String {
    match (state.chat.last_ok_at, state.status.last_ok_at) {
        (None, Some(at)) => format!("Updated {}", age_label(state.now, at)),
        _ => refresh_label(state, "Updated"),
    }
}

fn refresh_label(state: &State, prefix: &str) -> String {
    match state.chat.last_ok_at {
        Some(at) => format!("{prefix} {}", age_label(state.now, at)),
        None => String::new(),
    }
}

/// The checkout's branch as the header draws it: the branch icon and a blank before the name under
/// the Nerd Font, the name alone otherwise, nothing where no branch was read.
pub fn branch_text(state: &State, look: &Look) -> String {
    let Some(branch) = state.branch.as_deref() else {
        return String::new();
    };
    let icon = look.glyph(|glyphs| glyphs.branch);
    match icon.is_empty() {
        true => printable(branch),
        false => format!("{icon} {}", printable(branch)),
    }
}

/// The header line. Where one view fills the frame the key to the other one stands at the right end,
/// unless a warning fits only in its columns.
pub fn top_bar(state: &State, width: u16, look: &Look) -> TopBar {
    let width = usize::from(width);
    let Some(words) = state.other_view() else {
        return bar_within(state, width, look);
    };
    // One blank ends the row and one stands before the key, beside the margin the words keep.
    let room = width.saturating_sub(words.width() + 2);
    // A first questions read that failed is named before the key is.
    if questions_unread(state) && room <= QUESTIONS_NOT_READ.width() {
        return bar_within(state, width, look);
    }
    let mut bar = bar_within(state, room, look);
    if bar.overflow.is_some() {
        let whole = bar_within(state, width, look);
        if whole.overflow.is_none() {
            return whole;
        }
    }
    let drawn: usize = bar.spans.iter().map(Span::width).sum();
    let (key, name) = words.split_at(words.find(' ').unwrap_or(words.len()));
    bar.spans.extend([
        Span::raw(" ".repeat((room + 1).saturating_sub(drawn))),
        Span::styled(key, RoleName::AppTitle.style(look)),
        Span::styled(name, look.role(|roles| roles.footer_key_secondary)),
    ]);
    bar
}

/// The header names what needs the operator before anything else: the unread or waiting
/// questions, then the failed bots, and only in the room they leave the warning, the branch, the
/// read age and the question cue.
fn bar_within(state: &State, width: usize, look: &Look) -> TopBar {
    let narrow = width < usize::from(RULED_SIDEBAR_FROM);
    let primary = RoleName::AppTitle.style(look);
    let brand_width = 1 + BRAND.width();
    let gap = if narrow { 2 } else { 4 };

    let bots = state
        .inbox
        .rows
        .iter()
        .filter(|item| waiting(state, item))
        .map(|item| item.bot_id.as_str())
        .collect::<HashSet<_>>();
    // A screen that never read the questions has no count, and silence would read as none.
    let asked = match questions_unread(state) {
        true => Some((QUESTIONS_NOT_READ.to_string(), RoleName::FlagFailed)),
        false => {
            (!bots.is_empty()).then(|| (format!("{} need you", bots.len()), RoleName::Waiting))
        }
    };
    // The product's name gives way before the words that say who waits.
    let branded = asked
        .as_ref()
        .is_none_or(|(words, _)| brand_width + gap + words.width() <= width);
    let mut spans = vec![Span::raw(" ")];
    let mut used = 1;
    if branded {
        spans.push(Span::styled(BRAND, primary));
        used = brand_width;
    }
    let failed = group_counts(state)[Group::Failed as usize];
    let failed = (failed > 0).then(|| (format!("{failed} failed"), RoleName::FlagFailed));
    let (mut text, role) = right_text(state);
    let mut news: Vec<(String, RoleName)> = asked.into_iter().collect();
    // On a narrow row the failed count gives way to the warning of a failed read it would push
    // out, because the status row of such a frame has no room for that warning either.
    let taken = |news: &[(String, RoleName)]| {
        let named: usize = news.iter().map(|(words, _)| 2 + words.width()).sum();
        brand_width + named + text.width()
    };
    let with_failed: Vec<_> = news.iter().cloned().chain(failed).collect();
    let crowded = narrow && role == RoleName::FlagFailed && taken(&with_failed) >= width;
    if !crowded || taken(&news) >= width {
        news = with_failed;
    }
    if branded && state.list_shown() && width >= COUNTED_FROM {
        let count = format!("  {}", bot_count(state));
        // How many bots there are gives way before what they ask for and how many failed.
        let named: usize = news.iter().map(|(words, _)| gap + words.width()).sum();
        if used + count.width() + named <= width {
            used += count.width();
            spans.push(Span::styled(count, RoleName::Quiet.style(look)));
        }
    }
    let cue_at = spans.len();
    let mut counted = false;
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
        spans.push(Span::raw(" ".repeat(lead)));
        spans.push(Span::styled(words, role.style(look)));
    }

    // A narrow row has no room to spare on how old the screen is.
    if narrow && role == RoleName::Quiet {
        text.clear();
    }
    let text_width = text.width();
    let fits = !text.is_empty() && width > used + text_width;
    let margin = if role == RoleName::Quiet { 5 } else { 1 };
    let mut right = if fits {
        width.saturating_sub(text_width + margin).max(used + 1)
    } else {
        width
    };
    let branch = branch_text(state, look);
    let join = if fits {
        format!(" {} ", look.glyph(|glyphs| glyphs.separator))
    } else {
        String::new()
    };
    let show_branch = !branch.is_empty() && right > used + branch.width() + join.width();
    if show_branch {
        right -= branch.width() + join.width();
    }

    let key = crate::keys::next_waiting_key();
    let label = " Next question   ";
    if !narrow
        && !bots.is_empty()
        && !questions_unread(state)
        && counted
        && right.saturating_sub(used) > key.width() + label.width()
    {
        used += key.width() + label.width();
        // The cue stands after the gap that follows the brand, in front of the count.
        let at = cue_at + 1;
        spans.splice(
            at..at,
            [
                Span::styled(key, primary),
                Span::styled(label, look.role(|roles| roles.footer_key_secondary)),
            ],
        );
    }
    if show_branch || fits {
        spans.push(Span::raw(" ".repeat(right - used)));
    }
    if show_branch {
        spans.push(Span::styled(branch + &join, RoleName::Quiet.style(look)));
    }
    if fits {
        spans.push(Span::styled(text, role.style(look)));
    }
    TopBar {
        spans,
        overflow: if fits { None } else { flag(state) },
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
    use crate::state::{Remote, Size, Zone};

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

    /// The same mockup, named for the strip the cases below read.
    fn ruled() -> State {
        mockup()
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
    fn the_header_shows_the_waiting_count_and_age() {
        let (row, overflow) = bar(&counted(), 100);
        assert_eq!(
            row,
            format!(
                "{:<80}Updated 12s ago     ",
                " BOTS    Alt+N Next question   2 need you"
            )
        );
        assert_eq!(overflow, None);
        assert!(row.contains("2 need you"), "{row:?}");
        assert!(!row.contains("working"), "{row:?}");
    }

    #[test]
    fn a_narrow_screen_drops_the_cue_before_the_count() {
        let mut calm = counted();
        calm.inbox.rows.clear();
        calm.activity.rows.clear();
        let (row, _) = bar(&calm, 40);
        assert_eq!(row, format!("{:<40}", " BOTS"));
        assert_eq!(
            bar(&counted(), 40).0,
            format!("{:<40}", " BOTS  2 need you")
        );
        assert_eq!(
            bar(&counted(), 60).0,
            format!("{:<40}Updated 12s ago     ", " BOTS    2 need you")
        );
    }

    #[test]
    fn question_cue_and_count_follow_waiting_bots() {
        let mut state = counted();
        let row = bar(&state, 100).0;
        assert!(row.contains("Alt+N Next question   2 need you"));
        state.inbox.rows[1].bot_id = "alpha".into();
        assert!(bar(&state, 100).0.contains("1 need you"));
        state.inbox.rows.clear();
        let row = bar(&state, 100).0;
        assert!(!row.contains("Alt+N"));
        assert!(!row.contains("Next question"));
        assert!(!row.contains("need you"));
    }

    /// A page with no conversation read of its own, as a panel preview is, still says how fresh
    /// the screen is from the status read the panel draws.
    #[test]
    fn the_read_age_falls_back_to_the_status_read_without_a_page_read() {
        let mut preview = ruled();
        preview.inbox.rows.clear();
        preview.chat.last_ok_at = None;
        assert_eq!(
            right_text(&preview),
            ("Updated 12s ago".to_string(), RoleName::Quiet)
        );
        let mut unread = preview.clone();
        unread.status.last_ok_at = None;
        assert_eq!(
            right_text(&unread).0,
            refresh_label(&unread, "Updated"),
            "with no read at all the strip keeps the label it always drew"
        );
    }

    /// With nothing waiting the ruled strip keeps the read age, and a flag still outranks the
    /// count of what waits.
    #[test]
    fn the_ruled_strip_falls_back_to_the_read_age_and_yields_to_a_flag() {
        let mut quiet = ruled();
        quiet.inbox.rows.clear();
        assert_eq!(
            right_text(&quiet),
            ("Updated 12s ago".to_string(), RoleName::Quiet)
        );
        let mut failed = ruled();
        failed.status.error = Some("x".to_string());
        assert_eq!(
            right_text(&failed),
            ("status failed".to_string(), RoleName::FlagFailed)
        );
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
                },
                WaitingElsewhere {
                    identity: "other/two".to_string(),
                    waiting: 2,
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

    /// The narrowest frame keeps the brand and the count, and draws no read age.
    #[test]
    fn top_bar_bare_form_at_24() {
        let (row, overflow) = bar(&counted(), 24);
        assert_eq!(row, format!("{:<24}", " BOTS  2 need you"));
        assert_eq!(overflow, None);
    }

    /// A row for one view ends on the key to the other one, in place of the read age. A warning
    /// that has no room beside that key takes its place, and the list counts its bots where the
    /// row has room for it.
    #[test]
    fn a_row_for_one_view_names_the_other_one() {
        let at = |cols: u16, zone: Zone| State {
            size: Size { cols, rows: 24 },
            zone,
            ..counted()
        };
        let row = |state: &State| bar(state, state.size.cols).0;
        for cols in [24, 40, 59] {
            assert!(row(&at(cols, Zone::Pane)).ends_with(" Tab List "));
            let list = row(&at(cols, Zone::Panel));
            assert!(list.ends_with(" Tab Page "), "{list:?}");
            assert_eq!(list.starts_with(" BOTS  3"), cols >= 40, "{list:?}");
            assert!(!list.contains("Updated"), "{list:?}");
        }
        assert!(row(&at(60, Zone::Panel)).ends_with("Updated 12s ago     "));

        // The failed bots have their room before the bots are counted.
        for cols in 37..60 {
            let mut state = at(cols, Zone::Panel);
            state.status.rows.rows[2].last_run = Some(crate::model::StatusLastRun {
                exit_class: Some("hub".to_string()),
                ..Default::default()
            });
            state.activity.rows.clear();
            let list = row(&state);
            assert!(list.contains("1 failed"), "{cols}: {list:?}");
        }

        for (cols, expected) in [
            (24, " BOTS     status failed "),
            (30, " BOTS status failed  Tab List "),
        ] {
            let mut failed = at(cols, Zone::Pane);
            failed.inbox.rows.clear();
            failed.status.error = Some("x".to_string());
            assert_eq!(bar(&failed, cols), (expected.to_string(), None));
        }
    }

    /// A flag that does not fit the row is handed back rather than dropped, so a narrow frame can
    /// still say the read failed.
    #[test]
    fn top_bar_returns_the_flag_it_cannot_hold() {
        let mut state = counted();
        state.status.rows.stale = true;
        state.now = parse_utc("2026-11-25T21:15:52.000Z").unwrap();

        let (row, overflow) = bar(&state, 12);
        assert!(row.starts_with(" 2 need you"), "{row:?}");
        assert_eq!(overflow, Some("stale 2m".to_string()));

        let (wide, overflow) = bar(&state, 100);
        assert!(wide.ends_with("stale 2m "), "{wide:?}");
        assert_eq!(overflow, None);
    }

    /// A first questions read that failed is named at every width, in place of a count the
    /// screen does not have, beside the failed bots and whatever else the bar has to drop.
    #[test]
    fn a_failed_question_read_is_named_at_every_width() {
        let mut state = counted();
        state.inbox = Remote {
            error: Some("index locked".into()),
            ..Remote::default()
        };
        state.status.rows.rows[0].last_run = Some(crate::model::StatusLastRun {
            exit_class: Some("hub".to_string()),
            ..Default::default()
        });
        for width in [24, 32, 40, 59, 60, 80, 120] {
            let (row, _) = bar(&state, width);
            assert!(row.contains("Questions not read"), "{width}: {row:?}");
            assert_eq!(row.contains("1 failed"), width >= 40, "{width}: {row:?}");
            assert_eq!(row.contains("Updated"), width >= 60, "{width}: {row:?}");
        }
        state.status.error = Some("x".to_string());
        let (row, overflow) = bar(&state, 24);
        assert!(row.contains("Questions not read"), "{row:?}");
        assert_eq!(overflow, Some("status failed".to_string()));

        // Where one view fills the frame, neither the other view's key nor the count of the bots
        // takes its place, and the key returns as soon as both fit.
        state.status.error = None;
        for (cols, zone) in (24..60).flat_map(|cols| [(cols, Zone::Pane), (cols, Zone::Panel)]) {
            state.size = Size { cols, rows: 24 };
            state.zone = zone;
            let (row, _) = bar(&state, cols);
            assert!(row.contains("Questions not read"), "{cols}: {row:?}");
            assert_eq!(row.contains("Tab "), cols >= 29, "{cols}: {row:?}");
        }

        // A later read that failed keeps the count of the read that landed.
        let mut state = counted();
        state.inbox.error = Some("x".to_string());
        assert!(bar(&state, 80).0.contains("2 need you"));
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

    /// The label names the page's own last good read, so a read of another surface that landed a
    /// moment ago never passes for it, and a page that never read says nothing.
    #[test]
    fn the_label_reads_the_pages_own_read() {
        let now = parse_utc("2026-11-25T21:14:04.000Z").expect("the instant parses");
        let mut state = State {
            now,
            ..State::default()
        };
        state.activity.last_ok_at = Some(now);
        state.status.last_ok_at = Some(now);
        assert_eq!(read_label(&state), "");

        state.chat.last_ok_at = Some(now - 12_000);
        assert_eq!(read_label(&state), "read 12s ago");
    }

    /// The checkout's branch stands at the right edge in front of the read age, its icon in front
    /// only under the Nerd Font, and a line too narrow for it keeps the count and drops it.
    #[test]
    fn the_branch_stands_at_the_right_edge_with_its_icon_under_the_nerd_font() {
        let mut state = counted();
        state.branch = Some("main".to_string());
        let (row, _) = bar(&state, 100);
        assert!(
            row.trim_end().ends_with("main \u{b7} Updated 12s ago"),
            "{row:?}"
        );
        assert!(!row.contains('\u{e0a0}'), "{row:?}");

        assert_eq!(branch_text(&state, &plain_look()), "main");
        let nerd = plain_look().with_nerd_font(true);
        assert_eq!(branch_text(&state, &nerd), "\u{e0a0} main");

        state.branch = Some("feature/long-name".to_string());
        let (narrow, _) = bar(&state, 24);
        assert!(!narrow.contains("feature"), "{narrow:?}");
        assert!(narrow.contains("2 need you"), "{narrow:?}");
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
