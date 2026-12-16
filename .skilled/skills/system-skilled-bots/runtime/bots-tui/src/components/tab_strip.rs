// ───────────────────────────────────────────────────────────────────
// MODULE: Tab Strip
// ───────────────────────────────────────────────────────────────────

//! The strip above the page: one tab per open bot, in the order they were opened, each a state
//! glyph, the bot's name and a close mark, the shown one in reverse video.
//!
//! The layout is worked out once as the slots each tab takes, so the draw and the click read the
//! same columns. A strip too narrow for every tab draws a window of whole tabs around the shown
//! one and counts the tabs it hides at each end.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::{Line, Span};
use unicode_width::UnicodeWidthStr;

use crate::components::sidebar::group_mark;
use crate::ids::BotId;
use crate::state::{bot_name, group_of, tab_order, State};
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
    /// The tab's first cell, its leading blank.
    pub start: usize,
    /// The cells the tab takes, both blanks included.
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

/// The glyph a tab opens on: the mark of the bot's group, as the panel draws it, with its ink.
fn mark(state: &State, look: &Look, bot: &BotId) -> (&'static str, ratatui::style::Style) {
    let row = state
        .status
        .rows
        .rows
        .iter()
        .find(|row| row.kind == "bot" && row.bot_id == bot.0);
    match row {
        Some(row) => group_mark(look, group_of(state, row)),
        None => (
            look.glyph(|glyphs| glyphs.idle),
            look.role(|roles| roles.row_meta),
        ),
    }
}

/// The cells one tab takes with its name drawn whole: a blank, the glyph, a blank, the name, a
/// blank, the close mark and a blank.
fn tab_width(look: &Look, glyph: &str, name: &str) -> usize {
    let close = look.glyph(|glyphs| glyphs.tab_close);
    4 + UnicodeWidthStr::width(glyph) + UnicodeWidthStr::width(name) + UnicodeWidthStr::width(close)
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
    let order = tab_order(state);
    if order.is_empty() || width == 0 {
        return Strip::default();
    }
    let names: Vec<String> = order
        .iter()
        .map(|bot| printable(&bot_name(state, &bot.0)))
        .collect();
    let widths: Vec<usize> = order
        .iter()
        .zip(&names)
        .map(|(bot, name)| tab_width(look, mark(state, look, bot).0, name))
        .collect();
    let active = state
        .chat_view
        .bot
        .as_ref()
        .and_then(|shown| order.iter().position(|bot| bot == shown))
        .unwrap_or(0);
    // The cells a window from `lo` to `hi` takes: its tabs, a blank between two, and the counts
    // of the tabs it hides.
    let span = |lo: usize, hi: usize| -> usize {
        let tabs: usize = widths[lo..=hi].iter().sum::<usize>() + (hi - lo);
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
    let close = look.glyph(|glyphs| glyphs.tab_close);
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
        let close_at = at + tab - 1 - UnicodeWidthStr::width(close);
        slots.push(Slot {
            bot: order[index].clone(),
            start: at,
            width: tab,
            close: close_at,
            name,
        });
        at += tab + 1;
    }
    Strip {
        slots,
        before,
        after,
    }
}

/// The strip's line at `width` cells. The shown tab draws in reverse video in every tier, the
/// others in the quiet ink with their glyph in its group's ink, and each count of hidden tabs in
/// the quiet ink at its end.
pub fn line(state: &State, look: &Look, width: usize) -> Line<'static> {
    let strip = layout(state, look, width);
    let quiet = look.role(|roles| roles.hint);
    let active = look
        .role(|roles| roles.pane_title_focus)
        .patch(look.role(|roles| roles.selection));
    let close = look.glyph(|glyphs| glyphs.tab_close);
    let mut spans: Vec<Span<'static>> = Vec::new();
    let before = before_mark(look, strip.before);
    if !before.is_empty() {
        spans.push(Span::styled(before, quiet));
    }
    for (index, slot) in strip.slots.iter().enumerate() {
        if index > 0 {
            spans.push(Span::raw(" "));
        }
        let (glyph, ink) = mark(state, look, &slot.bot);
        if state.chat_view.bot.as_ref() == Some(&slot.bot) {
            spans.push(Span::styled(
                format!(" {glyph} {} {close} ", slot.name),
                active,
            ));
        } else {
            spans.push(Span::raw(" "));
            spans.push(Span::styled(glyph.to_string(), ink));
            spans.push(Span::styled(format!(" {} {close} ", slot.name), quiet));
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

    /// Each tab draws a glyph, the name and the close mark, and only the shown one is reversed.
    #[test]
    fn tab_strip_draws_glyph_name_close_and_reverses_the_shown_tab() {
        let state = three("hello");
        let look = look();
        let line = line(&state, &look, 80);
        assert_eq!(
            text(&line),
            " ○ digest \u{d7}   ○ hello \u{d7}   ○ nightly-report \u{d7} "
        );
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
        assert_eq!(reversed, vec![" ○ hello \u{d7} ".to_string()]);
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
