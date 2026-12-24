// ───────────────────────────────────────────────────────────────────
// MODULE: Tab Strip
// ───────────────────────────────────────────────────────────────────

//! The strip above the page: one tab per open bot, in the order they were opened, the shown one
//! drawing in reverse video. Each carries its bot's state glyph, its name and a close mark.
//!
//! The layout is worked out once as the slots each tab takes, so the draw and the click read the
//! same columns. A strip too narrow for every tab draws a window of whole tabs around the shown
//! one and counts the tabs it hides at each end.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::{Line, Span};
use unicode_width::UnicodeWidthStr;

use crate::components::sidebar::bot_mark;
use crate::ids::BotId;
use crate::layout::chat::panel_holds_keys;
use crate::state::{bot_name, group_of, tab_order, Group, State};
use crate::style::look::Look;
use crate::text::{clip, printable};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// Where one drawn tab stands, in cells from the strip's first column.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Slot {
    /// The bot the tab shows.
    pub bot: BotId,
    /// The tab's first cell, including any padding.
    pub start: usize,
    /// The cells the tab takes, including any padding.
    pub width: usize,
    /// The cell its close mark stands on.
    pub close: usize,
    /// The name as drawn, cut with an ellipsis only when one tab alone overflows the strip.
    pub name: String,
}

/// The strip at one width: the tabs drawn and the counts of those hidden at each end.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Strip {
    /// The tabs drawn, left to right.
    pub slots: Vec<Slot>,
    /// How many tabs are hidden before the first drawn one.
    pub before: usize,
    /// How many tabs are hidden after the last drawn one.
    pub after: usize,
}

/// What a click on the strip reaches.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum TabHit {
    /// A tab's glyph, name or blanks, which shows that bot.
    Show(BotId),
    /// A tab's close mark, which closes that tab.
    Close(BotId),
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

const GAP: &str = "   ";

/// The mark a tab carries: the one its bot has in the list. A bot that is idle or only waits for
/// its schedule has none.
fn mark(state: &State, look: &Look, bot: &BotId) -> Option<(&'static str, ratatui::style::Style)> {
    let row = state
        .status
        .rows
        .rows
        .iter()
        .find(|row| row.kind == "bot" && row.bot_id == bot.0)?;
    match group_of(state, row) {
        group @ (Group::NeedsYou | Group::Working | Group::Failed | Group::Done) => {
            Some(bot_mark(look, row, group))
        }
        // A bot whose answer waits for its run keeps a mark, so the answer is not lost from view.
        group @ Group::Scheduled if state.answer_queued(row) => Some(bot_mark(look, row, group)),
        _ => None,
    }
}

/// The count drawn at the strip's left end for the tabs hidden there, empty with none hidden.
fn before_mark(look: &Look, hidden: usize) -> String {
    match hidden {
        0 => String::new(),
        n => format!("{}{n} ", look.glyph(|glyphs| glyphs.more_before)),
    }
}

/// The count drawn at the strip's right end for the tabs hidden there, empty with none hidden.
fn after_mark(look: &Look, hidden: usize) -> String {
    match hidden {
        0 => String::new(),
        n => format!(" {n}{}", look.glyph(|glyphs| glyphs.more_after)),
    }
}

/// The strip at `width` cells: every tab while they fit, else a window of whole tabs that holds
/// the shown one, widened one tab at a time to the right and then to the left while the tabs and
/// the counts of the hidden ones still fit. A shown tab that cannot fit alone draws with its
/// name cut short.
pub fn layout(state: &State, look: &Look, width: usize) -> Strip {
    // A panel preview of a bot with no tab draws no tab of its own: the strip keeps naming the
    // open bots, none of them reversed, until the preview's page takes the keys.
    let previewing = panel_holds_keys(state);
    let order: Vec<BotId> = tab_order(state)
        .into_iter()
        .filter(|bot| !previewing || state.tabs.open.contains(bot))
        .collect();
    if order.is_empty() || width == 0 {
        return Strip::default();
    }
    let names: Vec<String> = order
        .iter()
        .map(|bot| printable(&bot_name(state, &bot.0)))
        .collect();
    let padding = |bot: &BotId| usize::from(state.chat_view.bot.as_ref() == Some(bot));
    let close = look.glyph(|glyphs| glyphs.tab_close);
    let widths: Vec<usize> = order
        .iter()
        .zip(&names)
        .map(|(bot, name)| {
            let prefix = mark(state, look, bot).map_or(0, |(glyph, _)| glyph.width() + 1);
            2 * padding(bot) + prefix + name.width() + 1 + close.width()
        })
        .collect();
    let active = state
        .chat_view
        .bot
        .as_ref()
        .and_then(|shown| order.iter().position(|bot| bot == shown))
        .unwrap_or(0);
    // The cells a window from `lo` to `hi` takes: its tabs, the gaps, and the counts
    // of the tabs it hides.
    let span = |lo: usize, hi: usize| -> usize {
        let tabs: usize = widths[lo..=hi].iter().sum::<usize>() + GAP.len() * (hi - lo);
        let before = UnicodeWidthStr::width(before_mark(look, lo).as_str());
        let after = UnicodeWidthStr::width(after_mark(look, order.len() - 1 - hi).as_str());
        tabs + before + after
    };
    let (mut lo, mut hi) = (active, active);
    loop {
        if hi + 1 < order.len() && span(lo, hi + 1) <= width {
            hi += 1;
        } else if lo > 0 && span(lo - 1, hi) <= width {
            lo -= 1;
        } else {
            break;
        }
    }
    let before = lo;
    let after = order.len() - 1 - hi;
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let mut at = UnicodeWidthStr::width(before_mark(look, before).as_str());
    let mut slots = Vec::new();
    for index in lo..=hi {
        let mut name = names[index].clone();
        let mut tab = widths[index];
        let room = width
            .saturating_sub(at)
            .saturating_sub(UnicodeWidthStr::width(after_mark(look, after).as_str()));
        if tab > room {
            // Only a lone shown tab reaches here: the window grows by whole tabs alone.
            let fixed = tab - UnicodeWidthStr::width(name.as_str());
            name = clip(&name, room.saturating_sub(fixed), ellipsis);
            tab = fixed + UnicodeWidthStr::width(name.as_str());
        }
        let close_at = at + tab - padding(&order[index]) - close.width();
        slots.push(Slot {
            bot: order[index].clone(),
            start: at,
            width: tab,
            close: close_at,
            name,
        });
        at += tab + GAP.len();
    }
    Strip {
        slots,
        before,
        after,
    }
}

/// The strip's line at `width` cells. The shown tab draws in reverse video in every tier, the
/// others in the quiet ink with their glyph in its own, and each count of hidden tabs in the quiet ink at its end.
pub fn line(state: &State, look: &Look, width: usize) -> Line<'static> {
    let strip = layout(state, look, width);
    let quiet = look.role(|roles| roles.hint);
    let active = look.open_tab();
    let close = look.glyph(|glyphs| glyphs.tab_close);
    let mut spans: Vec<Span<'static>> = Vec::new();
    let before = before_mark(look, strip.before);
    if !before.is_empty() {
        spans.push(Span::styled(before, quiet));
    }
    for (index, slot) in strip.slots.iter().enumerate() {
        if index > 0 {
            spans.push(Span::raw(GAP));
        }
        let mark = mark(state, look, &slot.bot);
        if state.chat_view.bot.as_ref() == Some(&slot.bot) {
            let prefix = mark.map_or_else(String::new, |(glyph, _)| format!("{glyph} "));
            spans.push(Span::styled(
                format!(" {prefix}{} {close} ", slot.name),
                active,
            ));
        } else {
            if let Some((glyph, ink)) = mark {
                spans.push(Span::styled(format!("{glyph} "), ink));
            }
            spans.push(Span::styled(format!("{} {close}", slot.name), quiet));
        }
    }
    let after = after_mark(look, strip.after);
    if !after.is_empty() {
        spans.push(Span::styled(after, quiet));
    }
    Line::from(spans)
}

/// What a click on the strip's cell at `offset`, counted from its first column, reaches: the close
/// mark of a tab closes it, any other cell of a tab shows its bot, and a count or a blank between
/// tabs reaches nothing.
pub fn hit(state: &State, look: &Look, width: usize, offset: usize) -> Option<TabHit> {
    let strip = layout(state, look, width);
    let slot = strip
        .slots
        .into_iter()
        .find(|slot| offset >= slot.start && offset < slot.start + slot.width)?;
    let close = UnicodeWidthStr::width(look.glyph(|glyphs| glyphs.tab_close)).max(1);
    if offset >= slot.close && offset < slot.close + close {
        return Some(TabHit::Close(slot.bot));
    }
    Some(TabHit::Show(slot.bot))
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::model::{StatusPayload, StatusRow};
    use crate::state::Remote;
    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;

    /// A look at sixteen colours with the Unicode glyphs.
    fn look() -> Look {
        Look::new(&SHEET, Tier::C16, false, false)
    }

    /// A state whose status names three bots, each open as a tab, `shown` on the page.
    fn three(shown: &str) -> State {
        let mut state = State {
            status: Remote {
                rows: StatusPayload {
                    rows: ["digest", "hello", "nightly-report"]
                        .iter()
                        .map(|id| StatusRow {
                            kind: "bot".to_string(),
                            bot_id: (*id).to_string(),
                            ..StatusRow::default()
                        })
                        .collect(),
                    ..StatusPayload::default()
                },
                last_ok_at: Some(0),
                ..Remote::default()
            },
            ..State::default()
        };
        for id in ["digest", "hello", "nightly-report"] {
            state.tabs.open_tab(&BotId(id.to_string()));
        }
        state.chat_view.bot = Some(BotId(shown.to_string()));
        state
    }

    /// The text of a line.
    fn text(line: &Line<'static>) -> String {
        line.spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect()
    }

    /// Each tab names what its bot does, a run at work among them, and a stopped run is no failure.
    #[test]
    fn every_tab_carries_the_mark_of_its_bot() {
        let mut state = three("hello");
        state.status.rows.rows[0].last_run = Some(crate::model::StatusLastRun {
            exit_reason: Some("stopped-by-operator".into()),
            exit_class: Some("environment".into()),
            ..crate::model::StatusLastRun::default()
        });
        state.activity.last_ok_at = Some(0);
        state.activity.rows = vec![crate::model::ActivityGroup {
            id: "working".into(),
            title: "Working".into(),
            rows: vec![crate::model::ActivityRow {
                bot_id: "hello".into(),
                state: crate::model::RunState::Working,
                ..crate::model::ActivityRow::default()
            }],
        }];
        let drawn = line(&state, &look(), 80);
        assert_eq!(text(&drawn), "⊘ digest ×    ◐ hello ×    nightly-report ×");
        let strip = layout(&state, &look(), 80);
        let close = text(&drawn).chars().nth(strip.slots[1].close);
        assert_eq!(close, Some('×'));
    }

    /// Idle tabs omit the glyph, and only the shown tab is reversed.
    #[test]
    fn tab_strip_draws_glyph_name_close_and_reverses_the_shown_tab() {
        let state = three("hello");
        let look = look();
        let line = line(&state, &look, 80);
        assert_eq!(text(&line), "digest ×    hello ×    nightly-report ×");
        let reversed: Vec<String> = line
            .spans
            .iter()
            .filter(|span| {
                span.style
                    .add_modifier
                    .contains(ratatui::style::Modifier::REVERSED)
            })
            .map(|span| span.content.to_string())
            .collect();
        assert_eq!(reversed, vec![" hello \u{d7} ".to_string()]);
    }

    #[test]
    fn archive_completion_and_inactive_tabs_at_100_columns() {
        use ratatui::style::{Color, Modifier};

        let mut state = three("archive");
        state.tabs.open.swap(0, 2);
        state.tabs.open[0] = BotId("archive".into());
        state.status.rows.rows[2].bot_id = "archive".into();
        state.status.rows.rows[2].last_run = Some(crate::model::StatusLastRun {
            run_id: Some("run-1".into()),
            dispatched_at: Some("2026-11-24T00:00:00.000Z".into()),
            exit_reason: Some("completed".into()),
            exit_class: None,
        });
        state.status.rows.rows[1].last_run = Some(crate::model::StatusLastRun {
            run_id: Some("run-2".into()),
            dispatched_at: Some("2026-11-24T00:00:00.000Z".into()),
            exit_reason: Some("Upload timed out".into()),
            exit_class: Some("environment".into()),
        });
        state.finished = None;
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let row = line(&state, &look, 100);
        assert_eq!(text(&row), " ✓ archive ×    × hello ×   digest ×");
        let archive = &row.spans[0];
        assert_eq!(archive.content, " ✓ archive × ");
        assert!(archive.style.add_modifier.contains(Modifier::REVERSED));
        assert_eq!(archive.style.fg, Some(Color::Rgb(240, 240, 240)));
        assert_eq!(archive.style.bg, Some(Color::Rgb(31, 31, 31)));
        assert_eq!(row.spans[2].content, "× ");
        assert_eq!(row.spans[2].style.fg, Some(Color::Rgb(255, 130, 114)));
        let hello = &row.spans[3];
        assert_eq!(hello.content, "hello ×");
        assert_eq!(hello.style.fg, Some(Color::Rgb(161, 160, 159)));
        assert!(!hello.style.add_modifier.contains(Modifier::REVERSED));
        state.now += 1;
        assert_eq!(
            text(&line(&state, &look, 100)),
            " ✓ archive ×    × hello ×   digest ×",
            "a done bot's mark follows its state without a finished-run notice"
        );
        state.chat_view.bot = Some(BotId("hello".into()));
        assert_eq!(
            text(&line(&state, &look, 100)),
            "✓ archive ×    × hello ×    digest ×",
            "every tab carries its group mark, whichever is open"
        );
    }

    /// A panel preview of a bot with no open tab draws no tab for it, so the strip names only the
    /// open bots and none of them stands reversed.
    #[test]
    fn a_preview_with_no_open_tab_draws_no_tab() {
        let mut state = three("nightly-report");
        state.tabs.open.retain(|bot| bot.0 != "nightly-report");
        state.size = crate::state::Size {
            cols: 100,
            rows: 28,
        };
        state.zone = crate::state::Zone::Panel;
        state.status.rows.rows[2].last_run = Some(crate::model::StatusLastRun {
            run_id: Some("run-3".into()),
            dispatched_at: Some("2026-11-24T00:00:00.000Z".into()),
            exit_reason: Some("Upload timed out".into()),
            exit_class: Some("environment".into()),
        });
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        assert_eq!(text(&line(&state, &look, 100)), "digest ×   hello ×");
        // Once the page takes the keys the shown bot has its tab, with its state glyph.
        state.zone = crate::state::Zone::Pane;
        assert!(text(&line(&state, &look, 100)).contains("nightly-report ×"));
    }

    /// A strip too narrow for every tab draws whole tabs only, keeps the shown one and counts the
    /// tabs it hides at each end.
    #[test]
    fn tab_strip_windows_whole_tabs_around_the_shown_one() {
        let look = look();
        let state = three("nightly-report");
        let strip = layout(&state, &look, 30);
        assert!(strip
            .slots
            .iter()
            .any(|slot| slot.bot.0 == "nightly-report" && slot.name == "nightly-report"));
        assert!(strip.before >= 1);
        assert_eq!(strip.after, 0);
        let drawn = text(&line(&state, &look, 30));
        assert!(
            drawn.starts_with(&format!("\u{2039}{} ", strip.before)),
            "{drawn:?}"
        );
        assert!(drawn.chars().count() <= 30, "{drawn:?}");
        let state = three("digest");
        let drawn = text(&line(&state, &look, 30));
        assert!(drawn.contains("digest \u{d7}"), "{drawn:?}");
        assert!(drawn.trim_end().ends_with('\u{203a}'), "{drawn:?}");
    }

    /// A click on a close mark closes that tab, on any other cell of a tab shows it, and between
    /// tabs reaches nothing.
    #[test]
    fn tab_strip_hits_read_the_drawn_columns() {
        let state = three("hello");
        let look = look();
        let strip = layout(&state, &look, 80);
        let digest = &strip.slots[0];
        assert_eq!(
            hit(&state, &look, 80, digest.start + 3),
            Some(TabHit::Show(BotId("digest".to_string())))
        );
        assert_eq!(
            hit(&state, &look, 80, digest.close),
            Some(TabHit::Close(BotId("digest".to_string())))
        );
        assert_eq!(hit(&state, &look, 80, digest.start + digest.width), None);
    }

    /// One tab with a name longer than the strip draws cut with an ellipsis, never past the strip.
    #[test]
    fn tab_strip_cuts_a_lone_tab_with_an_ellipsis() {
        let mut state = three("nightly-report");
        state.tabs.open.retain(|bot| bot.0 == "nightly-report");
        let look = look();
        let drawn = text(&line(&state, &look, 12));
        assert!(drawn.contains('\u{2026}'), "{drawn:?}");
        assert!(drawn.chars().count() <= 12, "{drawn:?}");
    }
}
