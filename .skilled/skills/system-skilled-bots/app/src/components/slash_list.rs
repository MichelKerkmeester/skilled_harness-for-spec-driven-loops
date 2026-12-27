// ───────────────────────────────────────────────────────────────────
// MODULE: Slash List
// ───────────────────────────────────────────────────────────────────

//! The drawing of the list of slash commands under the input: the entry rows around the picked
//! command, the chosen row's mark in the cell every row reserves, the count row where more commands
//! match than stand, the one row that says no command fits, and the confirm question whole or not
//! at all. Every measure the drawing reads — whether the list draws, its rows, its window, the
//! count row — comes from the layout's slash list, so the count, the rows and the clicks never
//! disagree. The composer block draws the list under the input's lower rule, between it and the
//! footer.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::{Line, Span};
use unicode_width::UnicodeWidthStr;

use crate::components::palette_panel::{entry_line, run_name, NAME_GAP};
use crate::layout::slash_list::{confirm_row_texts, count_row, list_drawn, list_lead, window};
use crate::state::{Command, MenuEntry, State};
use crate::style::look::{Look, Surface};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The name column the entries draw their words after: the longest name in view plus its gap, so
/// every detail starts in the same column, and never narrower than the sheet's own minimum. The
/// rule is the palette panel's own, kept here so both lists align their words.
fn name_columns(state: &State, look: &Look, shown: &[MenuEntry]) -> usize {
    shown
        .iter()
        .map(|entry| match &entry.command {
            command @ (Command::RunDetail(id) | Command::OlderSteps(id)) => {
                crate::state::run_label(state, id).map_or(0, |(age, _)| {
                    UnicodeWidthStr::width(run_name(command, &age).as_str()) + NAME_GAP
                })
            }
            command => UnicodeWidthStr::width(command.name()) + NAME_GAP,
        })
        .max()
        .unwrap_or(0)
        .max(look.spacing().palette_name)
}

/// The list's rows as drawn: up to five matching commands around the selection, the count row
/// where more commands match than stand, the no-match row when the filter matches nothing, or the
/// confirm text when one waits, whole or not at all.
pub fn rows(state: &State, look: &Look, width: usize) -> Vec<Line<'static>> {
    if !list_drawn(state) {
        return Vec::new();
    }
    let palette = state
        .palette
        .as_ref()
        .expect("the list draws only with the palette open");
    if palette.confirming() {
        return confirm_row_texts(state, width).map_or_else(Vec::new, |texts| {
            texts
                .into_iter()
                .map(|row| Line::styled(row, look.role(|roles| roles.row)))
                .collect()
        });
    }
    let entries = crate::state::palette_listed(state);
    if entries.is_empty() {
        if palette.filter.is_empty() {
            return Vec::new();
        }
        // The words the palette panel says today, so the two never disagree.
        return vec![Line::styled(
            format!(
                "{}Nothing matches {}.",
                " ".repeat(list_lead(width)),
                crate::text::printable(&palette.filter)
            ),
            look.role(|roles| roles.row),
        )];
    }
    let (first, past) = window(state);
    let shown = &entries[first..past];
    let armed = crate::state::palette_armed(state);
    // The command word the operator is typing, the part of the filter before its first space.
    let needle = palette.filter.split(' ').next().unwrap_or("");
    let columns = name_columns(state, look, shown);
    let mut lines: Vec<Line<'static>> = shown
        .iter()
        .enumerate()
        .map(|(at, entry)| {
            let index = first + at;
            let marked = armed && index == palette.selected;
            // The picked row draws on the selection surface, as the palette panel draws it.
            let entry_look = match marked {
                true => look.on(Surface::Selection),
                false => *look,
            };
            // A run reads by its age and how it ended, the two things that tell one run from another.
            let run = match &entry.command {
                Command::RunDetail(id) | Command::OlderSteps(id) => {
                    crate::state::run_label(state, id)
                }
                _ => None,
            };
            let mut line = entry_line(
                &entry_look,
                entry,
                run.as_ref(),
                marked,
                columns,
                needle,
                width.saturating_sub(list_lead(width)),
            );
            if marked {
                // No band is painted under these rows, so the chosen row wears the arrow itself in
                // the mark cell every row reserves: the names stay in their columns wherever the
                // choice moves.
                let arrow = look.glyph(|glyphs| glyphs.arrow_to);
                line.spans[0] = Span::styled(format!("{arrow} "), line.spans[0].style);
                // The whole row takes the picked weight, as the page's own lists draw a picked
                // row, so it reads as picked even where no band is painted under these rows.
                let picked = look.role(|roles| roles.row_picked);
                for span in &mut line.spans {
                    span.style = span.style.patch(picked);
                }
            }
            line.spans
                .insert(0, Span::raw(" ".repeat(list_lead(width))));
            line
        })
        .collect();
    // The count row says which of how many is chosen, in the quiet meta ink, aligned with the
    // names in the mark cell every row reserves.
    if let Some(text) = count_row(state) {
        lines.push(Line::styled(
            format!("{}  {text}", " ".repeat(list_lead(width))),
            look.role(|roles| roles.row_meta),
        ));
    }
    lines
}
