// ───────────────────────────────────────────────────────────────────
// MODULE: Top Bar
// ───────────────────────────────────────────────────────────────────

//! The header line: the brand, how many bots need you, work and failed, and the read age or a
//! flag at its right edge.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::style::Style;
use ratatui::text::{Line, Span};
use ratatui::widgets::Paragraph;
use ratatui::Frame;
use unicode_width::UnicodeWidthStr;

use crate::model::parse_utc;
use crate::state::{bot_count, bots_at_work, group_counts, Group, State};
use crate::style::look::{Look, Tier};
use crate::style::sheet::SHEET;
use crate::text::age::{age_label, stale_label};
use crate::text::printable;

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// The product name at the header line's left edge.
pub const BRAND: &str = "bots";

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
            0 => (read_label(state), RoleName::Quiet),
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
    match state.chat.last_ok_at {
        Some(at) => format!("read {}", age_label(state.now, at)),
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

/// The columns kept blank at the line's right edge.
const EDGE: u16 = 1;

/// The columns a run covers, measured the way the terminal measures the cells it draws.
fn text_width(text: &str) -> u16 {
    u16::try_from(UnicodeWidthStr::width(text)).unwrap_or(u16::MAX)
}

/// Adds one run to the row: the blanks up to its column and then its own styled text.
fn push_run(spans: &mut Vec<Span<'static>>, at: &mut u16, column: u16, text: String, style: Style) {
    if column > *at {
        spans.push(Span::raw(" ".repeat(usize::from(column - *at))));
        *at = column;
    }
    *at = at.saturating_add(text_width(&text));
    spans.push(Span::styled(text, style));
}

/// The header's counts: the bots that wait on you, the bots at work and the bots whose failed
/// run is news, in that order, each one a bot and never a run, so a bot counts once in each.
pub fn counts(state: &State) -> (usize, usize, usize) {
    let groups = group_counts(state);
    let at = |group: Group| {
        Group::ALL
            .iter()
            .position(|known| *known == group)
            .map_or(0, |index| groups[index])
    };
    (at(Group::NeedsYou), bots_at_work(state), at(Group::Failed))
}

/// The header's segments as text, each drawn only when its count is above zero, so a calm screen
/// reads the brand alone.
pub fn segments(state: &State, look: &Look) -> Vec<(String, Style)> {
    let (needs, working, failed) = counts(state);
    let mut out = Vec::new();
    if needs > 0 {
        out.push((
            format!("{} {needs} need you", look.glyph(|glyphs| glyphs.needs_you)),
            look.role(|roles| roles.mark_needs_you),
        ));
    }
    if working > 0 {
        out.push((
            format!("{} {working} working", look.glyph(|glyphs| glyphs.working)),
            look.role(|roles| roles.mark_working),
        ));
    }
    if failed > 0 {
        out.push((
            format!("{} {failed} failed", look.glyph(|glyphs| glyphs.failed)),
            look.role(|roles| roles.mark_failed),
        ));
    }
    out
}

/// The header line at a width and the warning it could not hold.
///
/// The brand stands one column in from the left edge and the counts follow it two columns on,
/// split by a faint separator. The right-hand text is placed one column in from the edge, because
/// a word that touches the frame's edge reads as if the frame had cut it, and it draws only where
/// it leaves a column between itself and the counts.
pub fn top_bar(state: &State, width: u16, look: &Look) -> TopBar {
    let mut spans: Vec<Span<'static>> = Vec::new();
    let mut at: u16 = 0;
    push_run(
        &mut spans,
        &mut at,
        1,
        BRAND.to_string(),
        RoleName::AppTitle.style(look),
    );
    let separator = format!(" {} ", look.glyph(|glyphs| glyphs.separator));
    let faint = look.role(|roles| roles.row_meta);
    let mut column = at.saturating_add(2);
    for (index, (text, style)) in segments(state, look).into_iter().enumerate() {
        if index > 0 {
            push_run(&mut spans, &mut at, column, separator.clone(), faint);
            column = at;
        }
        push_run(&mut spans, &mut at, column, text, style);
        column = at;
    }
    let (text, role) = right_text(state);
    // The checkout's branch stands before the right-hand text, behind its icon under the Nerd
    // Font, and gives way first when the line cannot hold both.
    let branch = branch_text(state, look);
    let joint = match text.is_empty() {
        true => String::new(),
        false => separator.clone(),
    };
    let whole = text_width(&branch) + text_width(&joint) + text_width(&text);
    let start = width.saturating_sub(EDGE + whole);
    if !branch.is_empty() && start > at {
        push_run(&mut spans, &mut at, start, branch, faint);
        if !text.is_empty() {
            let here = at;
            push_run(&mut spans, &mut at, here, joint, faint);
            let here = at;
            push_run(&mut spans, &mut at, here, text, role.style(look));
        }
        return TopBar {
            spans,
            overflow: None,
        };
    }
    let right = width.saturating_sub(EDGE + text_width(&text));
    if text.is_empty() || right <= at {
        return TopBar {
            spans,
            overflow: flag(state),
        };
    }
    push_run(&mut spans, &mut at, right, text, role.style(look));
    TopBar {
        spans,
        overflow: None,
    }
}

/// Draws the header line on the page itself. No band runs behind the row, so the counts and the
/// read age are its only marks. It returns the warning the row had no room for, which the status
/// bar draws instead.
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

    /// The header reads the brand, then each count above zero split by a faint separator, and the
    /// read age at its right edge, with no tab drawn.
    #[test]
    fn the_header_line_counts_what_needs_you_and_reads_its_age() {
        let (row, overflow) = bar(&counted(), 100);
        assert_eq!(
            row,
            format!(
                " bots  ? 2 need you · ◐ 1 working{}read 12s ago ",
                " ".repeat(100 - 33 - 13)
            )
        );
        assert_eq!(overflow, None);
        assert!(!row.contains("Activity"), "{row:?}");
        assert_eq!(counts(&counted()), (2, 1, 0));
    }

    /// A count of zero draws no segment, so a calm screen reads the brand and the read age alone.
    #[test]
    fn a_zero_count_draws_no_segment() {
        let mut calm = counted();
        calm.inbox.rows.clear();
        calm.activity.rows.clear();
        let (row, _) = bar(&calm, 40);
        assert_eq!(
            row,
            format!(" bots{}read 12s ago ", " ".repeat(40 - 5 - 13))
        );
        assert!(segments(&calm, &plain_look()).is_empty());
    }

    /// With nothing waiting the ruled strip keeps the read age, and a flag still outranks the
    /// count of what waits.
    #[test]
    fn the_ruled_strip_falls_back_to_the_read_age_and_yields_to_a_flag() {
        let mut quiet = ruled();
        quiet.inbox.rows.clear();
        assert_eq!(
            right_text(&quiet),
            ("read 12s ago".to_string(), RoleName::Quiet)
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

    /// The read age goes before the counts do, so the narrowest frame keeps every count.
    #[test]
    fn top_bar_bare_form_at_24() {
        let (row, overflow) = bar(&counted(), 24);
        assert_eq!(row, " bots  ? 2 need you · ◐ ");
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
        assert!(row.starts_with(" bots  ? 2 need you"), "{row:?}");
        assert_eq!(overflow, Some("stale 2m".to_string()));

        let (wide, overflow) = bar(&state, 100);
        assert!(wide.ends_with("stale 2m "), "{wide:?}");
        assert_eq!(overflow, None);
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
    /// only under the Nerd Font, and a line too narrow for it keeps the counts and drops it.
    #[test]
    fn the_branch_stands_at_the_right_edge_with_its_icon_under_the_nerd_font() {
        let mut state = counted();
        state.branch = Some("main".to_string());
        let (row, _) = bar(&state, 100);
        assert!(
            row.trim_end().ends_with("main \u{b7} read 12s ago"),
            "{row:?}"
        );
        assert!(!row.contains('\u{e0a0}'), "{row:?}");

        assert_eq!(branch_text(&state, &plain_look()), "main");
        let nerd = plain_look().with_nerd_font(true);
        assert_eq!(branch_text(&state, &nerd), "\u{e0a0} main");

        let (narrow, _) = bar(&state, 24);
        assert!(!narrow.contains("main"), "{narrow:?}");
        assert!(narrow.contains("? 2"), "{narrow:?}");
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
