// ───────────────────────────────────────────────────────────────────
// MODULE: Slash List Layout
// ───────────────────────────────────────────────────────────────────

//! The measures of the list of slash commands under the input: whether the menu rides there
//! rather than in the docked panel, the rows it takes, the window it draws, the count row that
//! says which of how many is chosen, the command a click on one of its rows means and whether a
//! confirm question stands whole. Nothing here draws; the components' slash list reads these
//! measures to draw, so the count, the rows and the clicks never disagree.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::state::{Palette, State};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The most command rows the list draws under the input.
const MAX_ROWS: usize = 5;

/// The blank columns in front of the list at a width: they put the mark of the chosen command in the
/// column of the words typed above it. A narrow list gives them to the words of its commands.
pub(crate) fn list_lead(width: usize) -> usize {
    match width {
        0..40 => 0,
        _ => 3,
    }
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Whether the menu rides in the list under the input rather than in the docked panel: the
/// palette is open on a conversation page that draws its composer, with no layer over the page.
/// There the panel stands down, a click reads the list's rows, and the confirm guard asks the
/// list; every other screen keeps the panel and its own rules. A first run draws no composer,
/// so its page keeps the panel.
pub fn rides_under_input(state: &State) -> bool {
    state.palette.is_some()
        && state.conversation()
        && !crate::state::first_run(state)
        && crate::layout::chat::page_has_composer(state)
        && !state.list_shown()
}

/// What the operator types into the list, as the input shows it: a slash and the letters after it.
pub fn typed(state: &State) -> Option<String> {
    let palette = state
        .palette
        .as_ref()
        .filter(|_| rides_under_input(state))?;
    Some(format!("/{}", palette.filter))
}

/// The rows the composer block takes beside the list on a conversation page: the rule above the
/// input, the rule under it and the page's two footer rows, around the drawn draft rows.
fn composer_rows_beside_list(state: &State) -> usize {
    crate::layout::chat::chat_draft_drawn_rows(state) + 4
}

/// The rows the window leaves for the list while the transcript keeps one row: the body less the
/// rows the page keeps above the transcript and the composer block beside the list, less the one
/// transcript row. A short window shortens the list to the rows it leaves instead of hiding it.
fn list_room(state: &State) -> usize {
    state
        .body_rows()
        .saturating_sub(
            crate::layout::chat::chat_head_rows(state) + composer_rows_beside_list(state),
        )
        .saturating_sub(1)
}

/// The entry rows the list draws: the smaller of MAX_ROWS and the rows the window leaves. One
/// free row draws one entry row, and the picked entry always stands in the window.
fn entry_rows(state: &State) -> usize {
    MAX_ROWS.min(list_room(state))
}

/// The count row, as its words in the mock's count form, such as `(2/14)`: present where more
/// commands match than entry rows stand and the window leaves a spare row after them for the
/// count. It stands after the entries as the mock draws it. Where the window has no spare row the
/// count goes first, so it costs no command row and never pushes the chosen row out of the list.
/// Absent where all matches fit, where none does, and while a confirm question holds the list.
pub(crate) fn count_row(state: &State) -> Option<String> {
    let palette = state.palette.as_ref()?;
    if palette.confirming() {
        return None;
    }
    let entries = crate::state::palette_listed(state);
    let room = list_room(state);
    let cap = MAX_ROWS.min(room);
    if entries.len() <= cap || room <= cap {
        return None;
    }
    let chosen = palette.selected.min(entries.len().saturating_sub(1)) + 1;
    Some(format!("({chosen}/{})", entries.len()))
}

/// Whether the window leaves the list one row while the transcript keeps one, read where the menu
/// rides under the input: where it leaves none, no row of the list is drawn and Enter runs nothing
/// rather than a command no row shows.
pub(crate) fn row_free(state: &State) -> bool {
    list_room(state) > 0
}

/// Whether the list draws at all: the menu rides under the input and the window leaves it at
/// least one row, so a short window draws a shorter list rather than none.
pub(crate) fn list_drawn(state: &State) -> bool {
    rides_under_input(state) && wanted_rows(state) > 0
}

/// The columns the list draws in where no width is handed in: the chat pane's text columns, the
/// ones the composer itself draws in.
fn list_width(state: &State) -> usize {
    crate::layout::chat::chat_width(state)
}

/// The entries the list draws, as the first and the one past the last: at most five around the
/// picked one within the rows the window leaves, which always stands in view, so a click and the
/// drawn rows never disagree.
pub(crate) fn window(state: &State) -> (usize, usize) {
    let entries = crate::state::palette_listed(state);
    let Some(palette) = state.palette.as_ref() else {
        return (0, 0);
    };
    // A selection past the list's end stands on its last entry, so the picked row never leaves view.
    let selected = palette.selected.min(entries.len().saturating_sub(1));
    crate::layout::palette::palette_window(
        selected,
        palette.scroll,
        entry_rows(state),
        entries.len(),
    )
}

/// The confirm question's rows at one width as plain text, absent while no question waits or the
/// list cannot hold it whole: a question left cut must not send, so it is left out entire. Whole
/// means within the list's five rows and within the rows the window leaves for the list.
pub(crate) fn confirm_row_texts(state: &State, width: usize) -> Option<Vec<String>> {
    let text = crate::layout::palette::confirm_line(state)?;
    let rows: Vec<String> = text
        .split('\n')
        .flat_map(|part| crate::text::wrap(part, width.max(1)))
        .collect();
    (rows.len() <= MAX_ROWS && rows.len() <= list_room(state)).then_some(rows)
}

/// The rows the slash list takes under the input's lower rule: 0 while the menu does not ride under
/// the input, otherwise the rows the window leaves for it — the entry rows around the picked one,
/// at most five, plus the count row where the window leaves it a spare row and more commands match
/// than stand, or the one no-match row when one row is free, and the confirm question's rows whole
/// or none while one waits. Counted at the width the composer draws in.
pub fn list_rows(state: &State) -> usize {
    if !list_drawn(state) {
        return 0;
    }
    wanted_rows(state)
}

/// The rows the list takes in the window it has, counted at the width the composer draws in: the
/// entry rows the window leaves around the picked one, at most five, plus the count row where the
/// window leaves it a spare row and more commands match than stand, or the one no-match row when a
/// typed filter names nothing and one row is free, and the confirm question's rows whole or none
/// while one waits.
fn wanted_rows(state: &State) -> usize {
    let palette = state
        .palette
        .as_ref()
        .expect("the list draws only with the palette open");
    if palette.confirming() {
        return confirm_row_texts(state, list_width(state)).map_or(0, |rows| rows.len());
    }
    let entries = crate::state::palette_listed(state);
    if entries.is_empty() {
        // The no-match row stands only where a typed filter names nothing and one row is free.
        return usize::from(!palette.filter.is_empty() && row_free(state));
    }
    let (first, past) = window(state);
    past.saturating_sub(first) + usize::from(count_row(state).is_some())
}

/// Whether the confirm question stands whole in the list's rows, so a key may send what it names.
/// The question stands whole exactly when the list is drawn, a question waits and its rows fit
/// the list's five rows and the rows the window leaves, at the width the composer draws in. A
/// question left cut stands none at all, so a key sends nothing that was not readable.
pub fn confirm_shown(state: &State) -> bool {
    list_drawn(state)
        && state.palette.as_ref().is_some_and(Palette::confirming)
        && confirm_row_texts(state, list_width(state)).is_some()
}

/// The command a click on one of the list's rows means: the entry drawn on that row, built from
/// the same window `rows` draws, so a click never runs another command than the one drawn. The
/// no-match row, the count row and the confirm question's rows name no command.
pub fn entry_at(state: &State, row: usize) -> Option<usize> {
    if !list_drawn(state) {
        return None;
    }
    let palette = state.palette.as_ref()?;
    if palette.confirming() {
        return None;
    }
    let entries = crate::state::palette_listed(state);
    if entries.is_empty() {
        return None;
    }
    let (first, past) = window(state);
    // The count row stands after the entries, so a click on it lands past the window and names no
    // command.
    let at = first.checked_add(row)?;
    (at < past).then_some(at)
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use ratatui::style::Modifier;
    use ratatui::text::Line;

    use crate::components::slash_list::rows;
    use crate::ids::BotId;
    use crate::state::{Size, Verb};
    use crate::style::look::{Look, Tier};
    use crate::style::sheet::SHEET;

    /// The look a frame is drawn with.
    fn look() -> Look {
        Look::new(&SHEET, Tier::C16, false, false)
    }

    /// A conversation state with the command menu open on the given filter and one bot shown, so
    /// the page draws its composer and the list has commands to list.
    fn state_with(filter: &str, cols: u16) -> State {
        let mut state = State {
            size: Size { cols, rows: 40 },
            palette: Some(Palette {
                filter: filter.to_string(),
                ..Palette::default()
            }),
            ..State::default()
        };
        state.chat_view.bot = Some(BotId("digest".to_string()));
        state
    }

    /// The text of one drawn row, so a case reads as the row it expects.
    fn text(line: &Line<'static>) -> String {
        line.spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect()
    }

    /// At most five commands stand under the input, and the picked one stays in view while the
    /// selection walks the whole list.
    #[test]
    fn at_most_five_commands_stand_and_the_picked_one_stays_in_view() {
        let mut state = state_with("", 80);
        let total = crate::state::palette_listed(&state).len();
        assert!(total > MAX_ROWS, "the list has more commands than it draws");
        let look = look();
        for selected in 0..total {
            if let Some(palette) = state.palette.as_mut() {
                palette.selected = selected;
                palette.scroll = 0;
            }
            let entries = crate::state::palette_listed(&state);
            let drawn = rows(&state, &look, 80);
            let count = usize::from(count_row(&state).is_some());
            assert!(
                drawn.len() - count <= MAX_ROWS,
                "{selected}: {} command rows",
                drawn.len() - count
            );
            assert_eq!(
                list_rows(&state),
                drawn.len(),
                "{selected}: count and rows drift"
            );
            let picked = entries[selected].command.name();
            assert!(
                drawn.iter().any(|row| text(row).contains(picked)),
                "{selected}: the picked {picked} left view in {drawn:?}"
            );
        }
    }

    /// The chosen row wears the arrow in the two-cell mark column every row reserves, so the names
    /// and details stand in the same columns wherever the choice moves.
    #[test]
    fn the_chosen_command_wears_a_mark() {
        let look = look();
        let arrow = look.glyph(|glyphs| glyphs.arrow_to);
        let mut state = state_with("", 80);
        let entries = crate::state::palette_listed(&state);
        assert!(
            entries.len() > MAX_ROWS,
            "the list has more commands than it draws"
        );
        let mut columns: Option<Vec<String>> = None;
        for selected in 0..MAX_ROWS {
            if let Some(palette) = state.palette.as_mut() {
                palette.selected = selected;
                palette.scroll = 0;
            }
            let drawn = rows(&state, &look, 80);
            let count = usize::from(count_row(&state).is_some());
            let shown = &drawn[..drawn.len() - count];
            assert_eq!(shown.len(), MAX_ROWS);
            let mut rest = Vec::new();
            for (row, line) in shown.iter().enumerate() {
                let said = text(line);
                let lead = " ".repeat(list_lead(80));
                let said = said.strip_prefix(&lead).expect("the row opens on the lead");
                let cell: String = said.chars().take(2).collect();
                let expected = match row == selected {
                    true => format!("{arrow} "),
                    false => "  ".to_string(),
                };
                assert_eq!(cell, expected, "row {row} at choice {selected}");
                assert!(
                    said.starts_with(&format!("{cell}{}", entries[row].command.name())),
                    "the name moved at row {row}: {said:?}"
                );
                rest.push(said.chars().skip(2).collect::<String>());
            }
            match &columns {
                Some(first) => assert_eq!(first, &rest, "text moved at choice {selected}"),
                None => columns = Some(rest),
            }
        }
    }

    /// A list longer than the rows it draws carries the quiet count row after them, saying which
    /// of how many is chosen. All matches that fit draw no count row, and a window with no spare
    /// row drops the count before any command row.
    #[test]
    fn a_list_longer_than_its_rows_counts() {
        let look = look();
        let mut state = state_with("", 80);
        let total = crate::state::palette_listed(&state).len();
        assert!(total > MAX_ROWS);
        assert_eq!(count_row(&state), Some(format!("(1/{total})")));
        let drawn = rows(&state, &look, 80);
        assert_eq!(drawn.len(), MAX_ROWS + 1);
        assert_eq!(text(&drawn[MAX_ROWS]), format!("     (1/{total})"));
        assert_eq!(
            text(&drawn[0]).trim_start().chars().next(),
            look.glyph(|g| g.arrow_to).chars().next()
        );
        assert_eq!(
            entry_at(&state, MAX_ROWS),
            None,
            "the count names no command"
        );

        // The count follows the choice, and the chosen row never leaves the drawn commands.
        for selected in [0usize, 2, MAX_ROWS] {
            if let Some(palette) = state.palette.as_mut() {
                palette.selected = selected;
                palette.scroll = 0;
            }
            let entries = crate::state::palette_listed(&state);
            let count = count_row(&state).expect("the count stands");
            assert_eq!(count, format!("({}/{total})", selected + 1));
            let drawn = rows(&state, &look, 80);
            assert_eq!(text(&drawn[MAX_ROWS]), format!("     {count}"));
            let picked = entries[selected].command.name();
            assert!(
                drawn[..MAX_ROWS]
                    .iter()
                    .any(|row| text(row).contains(picked)),
                "{selected}: the chosen {picked} left view"
            );
        }

        // Where every match fits, the count costs no row.
        if let Some(palette) = state.palette.as_mut() {
            palette.filter = "pau".to_string();
            palette.selected = 0;
            palette.scroll = 0;
        }
        let listed = crate::state::palette_listed(&state);
        assert!(!listed.is_empty() && listed.len() <= MAX_ROWS);
        assert_eq!(count_row(&state), None);
        let drawn = rows(&state, &look, 80);
        assert_eq!(drawn.len(), listed.len());

        // A window with room for five rows and no spare row drops the count first and keeps all
        // five command rows.
        let mut tight = state_with("", 80);
        tight.size.rows = 11;
        assert_eq!(list_room(&tight), MAX_ROWS);
        assert_eq!(count_row(&tight), None, "the count goes first");
        let drawn = rows(&tight, &look, 80);
        assert_eq!(drawn.len(), MAX_ROWS);
        assert_eq!(list_rows(&tight), MAX_ROWS);
        // One row more gives the count its spare row without taking a command row.
        tight.size.rows = 12;
        assert_eq!(count_row(&tight), Some(format!("(1/{total})")));
        let drawn = rows(&tight, &look, 80);
        assert_eq!(drawn.len(), MAX_ROWS + 1);
        assert_eq!(text(&drawn[MAX_ROWS]), format!("     (1/{total})"));
    }

    /// The picked row draws in the style of a picked row and no other row does.
    #[test]
    fn the_picked_row_draws_in_the_style_of_a_picked_row() {
        let mut state = state_with("", 80);
        if let Some(palette) = state.palette.as_mut() {
            palette.selected = 2;
        }
        let look = look();
        let picked = look.role(|roles| roles.row_picked);
        assert!(
            picked.add_modifier.contains(Modifier::REVERSED),
            "the C16 look marks a picked row in reverse video"
        );
        let drawn = rows(&state, &look, 80);
        assert!(drawn.len() > 2, "the picked row stands in view");
        for (row, line) in drawn.iter().enumerate() {
            let marked = entry_at(&state, row) == Some(2);
            // The blank lead in front of the row belongs to the page.
            for span in &line.spans[1..] {
                assert_eq!(
                    span.style.add_modifier.contains(Modifier::REVERSED),
                    marked,
                    "row {row} span {:?}",
                    span.content
                );
            }
        }
    }

    /// A filter that matches nothing draws the one row that says no command fits, in the words the
    /// palette of today says, and no click on it means a command.
    #[test]
    fn no_match_says_no_command_fits() {
        let state = state_with("qqzz", 80);
        let look = look();
        let drawn = rows(&state, &look, 80);
        assert_eq!(drawn.len(), 1);
        assert_eq!(list_rows(&state), 1);
        assert_eq!(text(&drawn[0]), "   Nothing matches qqzz.");
        assert_eq!(entry_at(&state, 0), None);
        assert_eq!(entry_at(&state, 1), None);
    }

    /// The confirm question stands whole or not at all, at 80 columns and at 40: while it fits the
    /// list's rows every row of it stands and a key may send; where it does not fit, no row of it
    /// stands and no key may send.
    #[test]
    fn the_confirm_text_stands_whole_or_not_at_all() {
        let look = look();
        let mut state = state_with("", 80);
        if let Some(palette) = state.palette.as_mut() {
            palette.confirm = Some((Verb::Run, BotId("digest".to_string())));
        }
        // The guard reads the width the page draws in, so each size stands on its own state.
        assert!(
            confirm_shown(&state),
            "the question stands whole at 80 columns"
        );
        let mut narrow = state_with("", 40);
        if let Some(palette) = narrow.palette.as_mut() {
            palette.confirm = Some((Verb::Run, BotId("digest".to_string())));
        }
        assert!(
            confirm_shown(&narrow),
            "the question stands whole at 40 columns"
        );
        for width in [80, 40] {
            let drawn = rows(&state, &look, width);
            assert_eq!(list_rows(&state), drawn.len(), "{width}");
            assert_eq!(drawn.len(), 2, "{width}: the question and its command");
            let said = drawn.iter().map(text).collect::<Vec<_>>().join("\n");
            assert!(said.contains("Run digest?"), "{width}: {said}");
            assert!(said.contains("bots run -- digest"), "{width}: {said}");
            assert_eq!(
                entry_at(&state, 0),
                None,
                "{width}: the question names no entry"
            );
        }
        // A question too long for the list's rows stands none at all.
        let mut long = state_with("", 40);
        let bot = BotId(
            "digest-with-a-name-that-is-far-too-long-to-hold-whole-in-five-rows-at-forty-columns"
                .to_string(),
        );
        long.chat_view.bot = Some(bot.clone());
        if let Some(palette) = long.palette.as_mut() {
            palette.confirm = Some((Verb::Disable, bot));
        }
        assert!(!confirm_shown(&long));
        assert!(rows(&long, &look, 40).is_empty());
        assert_eq!(list_rows(&long), 0);
        assert_eq!(entry_at(&long, 0), None);
    }

    /// A click on every drawn row means the entry drawn on it, and a row past the list means no
    /// command.
    #[test]
    fn entry_at_agrees_with_rows_for_every_row() {
        let mut state = state_with("", 80);
        let look = look();
        let total = crate::state::palette_listed(&state).len();
        for selected in [0, 1, total / 2, total - 1] {
            if let Some(palette) = state.palette.as_mut() {
                palette.selected = selected;
                palette.scroll = 0;
            }
            let entries = crate::state::palette_listed(&state);
            let drawn = rows(&state, &look, 80);
            let commands = drawn.len() - usize::from(count_row(&state).is_some());
            for (row, line) in drawn.iter().enumerate() {
                if row < commands {
                    let at = entry_at(&state, row).unwrap_or_else(|| {
                        panic!("{selected}/{row}: no entry for a drawn command row")
                    });
                    let name = entries[at].command.name();
                    assert!(
                        text(line).contains(name),
                        "{selected}/{row}: the click means {name}, not the drawn row {:?}",
                        text(line)
                    );
                } else {
                    assert_eq!(
                        entry_at(&state, row),
                        None,
                        "{selected}/{row}: the count row names no command"
                    );
                }
            }
            assert_eq!(entry_at(&state, drawn.len()), None, "{selected}");
            assert_eq!(entry_at(&state, usize::MAX), None, "{selected}");
        }
    }

    /// The list draws nothing while the palette is closed or the page draws no composer.
    #[test]
    fn the_list_draws_nothing_where_the_page_draws_no_composer() {
        let look = look();
        let mut closed = state_with("", 80);
        closed.palette = None;
        assert_eq!(list_rows(&closed), 0);
        assert!(rows(&closed, &look, 80).is_empty());
        assert!(!confirm_shown(&closed));
        assert_eq!(entry_at(&closed, 0), None);
        // The palette open where no bot is shown, so the page draws no composer.
        let mut no_bot = state_with("", 80);
        no_bot.chat_view.bot = None;
        assert_eq!(list_rows(&no_bot), 0);
        assert!(rows(&no_bot, &look, 80).is_empty());
        assert_eq!(entry_at(&no_bot, 0), None);
    }

    /// A window too short for the whole list shortens it to the rows it leaves while the
    /// transcript keeps one row, and draws none of it where it leaves no row: at each size the
    /// count, the rows and the clicks read the same number, and the picked entry stands in view.
    #[test]
    fn a_short_window_shortens_the_list_to_the_rows_it_leaves() {
        let look = look();
        let mut state = state_with("", 80);
        let entries = crate::state::palette_listed(&state);
        assert!(
            entries.len() > MAX_ROWS,
            "the list has more commands than it draws"
        );
        // The composer block takes five rows beside the list, so the window leaves the list the
        // body less those five rows and the one transcript row.
        for size in 6..=12usize {
            state.size.rows = size as u16;
            let command_rows = MAX_ROWS.min(size.saturating_sub(5 + 1));
            let expected = command_rows + usize::from(count_row(&state).is_some());
            let drawn = rows(&state, &look, 80);
            assert_eq!(list_rows(&state), expected, "{size}: the count");
            assert_eq!(drawn.len(), expected, "{size}: the rows");
            for (row, line) in drawn.iter().enumerate() {
                if row < command_rows {
                    let at = entry_at(&state, row)
                        .unwrap_or_else(|| panic!("{size}/{row}: no entry for a drawn row"));
                    assert_eq!(at, row, "{size}/{row}: the click means another entry");
                    assert!(
                        text(line).contains(entries[at].command.name()),
                        "{size}/{row}: the click means {}, not the drawn row {:?}",
                        entries[at].command.name(),
                        text(line)
                    );
                } else {
                    assert_eq!(
                        entry_at(&state, row),
                        None,
                        "{size}/{row}: the count row names no command"
                    );
                    assert!(
                        text(line).starts_with("     ("),
                        "{size}/{row}: {:?}",
                        text(line)
                    );
                }
            }
            assert_eq!(
                entry_at(&state, drawn.len()),
                None,
                "{size}: a row past the list means a command"
            );
            if command_rows > 0 {
                let picked = entries[0].command.name();
                assert!(
                    drawn.iter().any(|row| text(row).contains(picked)),
                    "{size}: the picked {picked} left view"
                );
            }
        }
    }
}
