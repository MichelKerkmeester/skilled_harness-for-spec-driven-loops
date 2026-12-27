// ───────────────────────────────────────────────────────────────────
// MODULE: Group Heading
// ───────────────────────────────────────────────────────────────────

//! The heading line a group of activity rows draws above its own rows.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::{Line, Span};

use crate::components::clip_spans;
use crate::components::sidebar::list_lead;
use crate::state::Group;
use crate::style::look::{Look, Surface};
use crate::text::printable;

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The count shares the title's ink so both identify the same state.
pub(crate) fn panel_line(
    group: Group,
    count: usize,
    open: bool,
    width: usize,
    look: &Look,
) -> Line<'static> {
    titled_panel_line(group.title(), group, count, open, width, look)
}

/// A group's heading under other words than the group's own, in the same ink and shape. It opens on
/// the lead of the list, in the column the marks of the bots under it stand in.
pub(crate) fn titled_panel_line(
    title: &str,
    group: Group,
    count: usize,
    open: bool,
    width: usize,
    look: &Look,
) -> Line<'static> {
    let ink = look.role(|roles| match group {
        Group::NeedsYou | Group::Elsewhere => roles.mark_needs_you,
        Group::Failed => roles.flag_failed,
        Group::Working => roles.mark_working,
        Group::Done => roles.mark_done,
        Group::Scheduled | Group::Idle => roles.group_heading,
    });
    let mut spans = vec![Span::raw(" ".repeat(list_lead(width)))];
    // Only hidden rows need a marker, so visible groups' titles line up.
    if group.quiet() && !open {
        let mark = look.glyph(|glyphs| glyphs.fold_closed);
        spans.push(Span::styled(
            format!("{mark} "),
            look.role(|roles| roles.group_heading),
        ));
    }
    spans.push(Span::styled(
        title.to_string(),
        ink.patch(look.role(|roles| roles.row_band)),
    ));
    spans.push(Span::styled(format!("  {count}"), ink));
    clip_spans(spans, width, look.glyph(|glyphs| glyphs.ellipsis))
}

/// The heading line a group draws above its own rows: its name in the heading's weight, then how
/// many rows it holds in the quiet ink, so the name is what the eye lands on.
pub fn line(title: &str, count: usize, width: usize, look: &Look) -> Line<'static> {
    clip_spans(
        vec![
            Span::styled(printable(title), look.role(|roles| roles.group_heading)),
            Span::styled(format!(" {count}"), look.role(|roles| roles.row_meta)),
        ],
        width,
        look.glyph(|glyphs| glyphs.ellipsis),
    )
}

/// How a folding group's heading stands.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Fold {
    /// Folded: the heading alone, its rows hidden.
    Closed,
    /// Open because the selection stands on one of its rows.
    Open,
    /// The selection stands on the heading itself, which opens the group.
    Selected,
}

/// The heading of a group that folds: a mark that says whether its rows show, then its name and
/// how many rows it holds. The selected heading takes the focus mark and stands on the selection
/// band, as a selected row does, so it still reads as chosen with no colour.
pub fn fold_line(
    title: &str,
    count: usize,
    fold: Fold,
    width: usize,
    look: &Look,
) -> Line<'static> {
    let banded = look.on(Surface::Selection);
    let look = if fold == Fold::Selected {
        &banded
    } else {
        look
    };
    let (mark, name) = match fold {
        Fold::Closed => (
            look.glyph(|glyphs| glyphs.fold_closed),
            look.role(|roles| roles.group_heading),
        ),
        Fold::Open => (
            look.glyph(|glyphs| glyphs.fold_open),
            look.role(|roles| roles.group_heading),
        ),
        Fold::Selected => (
            look.focus_mark(),
            look.role(|roles| roles.group_heading)
                .patch(look.role(|roles| roles.row_band))
                .patch(look.role(|roles| roles.row_picked)),
        ),
    };
    clip_spans(
        vec![
            Span::styled(format!("{mark} "), name),
            Span::styled(printable(title), name),
            Span::styled(format!(" {count}"), look.role(|roles| roles.row_meta)),
        ],
        width,
        look.glyph(|glyphs| glyphs.ellipsis),
    )
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;

    /// Every open panel heading starts at the same column and draws its count in its title's ink.
    #[test]
    fn open_panel_headings_align_and_counts_share_the_title_ink() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        for group in Group::ALL {
            let drawn = panel_line(group, 2, true, 40, &look);
            assert_eq!(drawn.spans[0].content, " ");
            assert_eq!(drawn.spans[1].content, group.title());
            assert_eq!(drawn.spans[2].content, "  2");
            assert_eq!(drawn.spans[2].style.fg, drawn.spans[1].style.fg);
        }
    }

    /// Only a folded quiet group leads with a mark, because only it hides rows.
    #[test]
    fn only_folded_quiet_panel_headings_have_a_prefix() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let heading = |group| panel_line(group, 1, false, 40, &look).to_string();
        assert_eq!(heading(Group::Done), " ▸ Done  1");
        assert_eq!(heading(Group::Failed), " Failed  1");
        // A narrow list has no blank column to give.
        let narrow = panel_line(Group::Failed, 1, false, 39, &look);
        assert_eq!(narrow.to_string(), "Failed  1");
    }

    /// The name takes the heading's weight and the count after it the quiet ink.
    #[test]
    fn the_heading_names_the_count_of_its_rows() {
        let look = Look::new(&SHEET, Tier::C16, false, false);
        let drawn = line("Needs you", 2, 24, &look);
        assert_eq!(drawn.spans.len(), 2);
        assert_eq!(drawn.spans[0].content, "Needs you");
        assert_eq!(drawn.spans[0].style, look.role(|roles| roles.group_heading));
        assert_eq!(drawn.spans[1].content, " 2");
        assert_eq!(drawn.spans[1].style, look.role(|roles| roles.row_meta));
    }

    /// A folding heading leads with a mark for each of its three states.
    #[test]
    fn a_folding_heading_marks_its_state() {
        let look = Look::new(&SHEET, Tier::C16, false, false);
        let words = |fold| -> String {
            fold_line("Done", 4, fold, 24, &look)
                .spans
                .iter()
                .map(|span| span.content.as_ref())
                .collect()
        };
        assert_eq!(words(Fold::Closed), "\u{25b8} Done 4");
        assert_eq!(words(Fold::Open), "\u{25be} Done 4");
        // Sixteen colours hold no band, so the selected heading draws in reverse video with a
        // blank where a mark once stood.
        assert_eq!(words(Fold::Selected), "  Done 4");
        let selected = fold_line("Done", 4, Fold::Selected, 24, &look);
        assert!(selected.spans[1]
            .style
            .add_modifier
            .contains(ratatui::style::Modifier::REVERSED));
    }
}
