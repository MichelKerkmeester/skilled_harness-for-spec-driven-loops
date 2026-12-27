// ───────────────────────────────────────────────────────────────────
// MODULE: Palette Panel
// ───────────────────────────────────────────────────────────────────

//! The command menu: the bold rule it docks under, its title line with the position of its
//! selection, the filter line, its entries and the confirm line under them.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::style::Style;
use ratatui::text::{Line, Span};
use ratatui::widgets::{Clear, Paragraph};
use ratatui::Frame;
use unicode_width::UnicodeWidthStr;

use crate::components::status_mark::standing_mark;
use crate::components::{palette_confirm, panel};
use crate::layout::overlay::rule_rows;
use crate::layout::palette::{menu, TALLER};
use crate::state::{Command, MenuEntry, RunStanding, State};
use crate::style::look::{Look, Surface};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The least cells between an entry's name and its words. With one the two read as one sentence
/// wherever no ink parts them.
pub(crate) const NAME_GAP: usize = 2;

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Draws the command menu at the bottom of the main pane, as tall as its own content.
pub fn draw_palette(frame: &mut Frame, body: Rect, state: &State, look: &Look) {
    let Some(palette) = state.palette.as_ref() else {
        return;
    };
    let placed = menu(state, body);
    let rect = placed.panel;
    if rect.width == 0 || rect.height == 0 {
        return;
    }
    let entries = crate::state::palette_listed(state);
    // The panel covers the pane rows it took, so nothing the pane drew under it shows through the
    // blank rows that space its parts. It clears those rows across the whole page,
    // because a pane left every row above the Chat input still draws its title rule there, and the
    // page's rule runs one column past the pane, so its ends would show beside the panel's edge.
    let page = frame.area();
    frame.render_widget(
        Clear,
        Rect {
            x: page.x,
            width: page.width,
            ..rect
        },
    );
    // The panel reads as a sheet raised over the page, with its rule as the edge the sheet stands
    // under, so the rule keeps the page's look and every row below it is raised.
    let rule = rule_rows(body);
    let (rows, raised) = panel::raise(frame, rect, rule, look);
    if rule > 0 {
        frame.render_widget(
            Paragraph::new(panel::rule_line(look, rect.width)),
            Rect { height: 1, ..rect },
        );
    }
    let mut lines: Vec<Line<'static>> = Vec::with_capacity(usize::from(rows.height));
    lines.push(title_line(
        &raised,
        &entries,
        palette.selected,
        usize::from(rect.width),
    ));
    // Under a confirm line in a low pane the head gives up its blank rows and then the filter.
    let spaced = placed.head > 2;
    if spaced {
        lines.push(Line::default());
    }
    if placed.head > 1 {
        lines.push(Line::styled(
            format!("/{}", crate::text::printable(&palette.filter)),
            raised.role(|roles| roles.row),
        ));
    }
    // A command that refused says why on the row under the line it read, so the menu keeps its
    // height and the line stays there to mend.
    if spaced {
        lines.push(match palette.refusal.as_deref() {
            Some(refusal) => Line::styled(
                crate::text::printable(refusal),
                raised.role(|roles| roles.flag_failed),
            ),
            None => Line::default(),
        });
    }
    // A filter that matches nothing says so, so an empty panel never reads as a slow one.
    if entries.is_empty() && !palette.filter.is_empty() {
        lines.push(Line::styled(
            format!(
                "Nothing matches {}.",
                crate::text::printable(&palette.filter)
            ),
            raised.role(|roles| roles.row),
        ));
    }
    // A row no match armed is a row Enter ignores, so the mark waits for the key that arms one.
    let armed = crate::state::palette_armed(state);
    // A key's label can be longer than the sheet's name column, so the column grows to the longest
    // name in view plus its gap and every detail still starts in the same one. A longer name out
    // of view takes no room from the details.
    let columns = entries
        .iter()
        .take(placed.window.1)
        .skip(placed.window.0)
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
        .max(look.spacing().palette_name);
    // The command word the operator is typing, the part of the filter before its first space.
    let needle = palette.filter.split(' ').next().unwrap_or("");
    for (at, entry) in entries.iter().enumerate() {
        if at < placed.window.0 || at >= placed.window.1 {
            continue;
        }
        let marked = armed && at == palette.selected;
        let entry_look = match marked {
            true => raised.on(Surface::Selection),
            false => raised,
        };
        // A run reads by its age and how it ended, the two things that tell one run from another.
        let run = match &entry.command {
            Command::RunDetail(id) | Command::OlderSteps(id) => crate::state::run_label(state, id),
            _ => None,
        };
        lines.push(entry_line(
            &entry_look,
            entry,
            run.as_ref(),
            marked,
            columns,
            needle,
            usize::from(rows.width),
        ));
    }
    if placed.confirm {
        if let Some(confirm) = crate::layout::palette::confirm_line(state) {
            if placed.window.0 < placed.window.1 {
                lines.push(Line::default());
            }
            lines.extend(palette_confirm::text_lines(
                &confirm,
                usize::from(rect.width),
                raised.role(|roles| roles.row),
            ));
        }
    }
    if placed.taller {
        lines.extend(palette_confirm::text_lines(
            TALLER,
            usize::from(rect.width),
            raised.role(|roles| roles.row),
        ));
    }
    if placed.command {
        let chosen = entries.get(palette.selected).filter(|_| armed);
        let command = chosen
            .and_then(|entry| command_line(state, &entry.command))
            .unwrap_or_default();
        lines.push(Line::styled(
            cut_middle(
                &command,
                usize::from(rows.width),
                look.glyph(|glyphs| glyphs.ellipsis),
            ),
            raised.role(|roles| roles.row_meta),
        ));
    }
    // The armed entry is built on the selection surface so its inks are chosen against the band,
    // and the band runs across the panel's whole width.
    crate::components::pane_frame::band(frame, rows, &lines, look);
    frame.render_widget(Paragraph::new(lines), rows);
}

/// The menu's title line: its name at the panel's first column and the position of its selection
/// at the panel's last, so the count reads on the line that names the list it counts.
fn title_line(look: &Look, entries: &[MenuEntry], selected: usize, width: usize) -> Line<'static> {
    let name = "Commands";
    // An empty list names the position zero, because no entry is the one Enter would run.
    let at = match entries.is_empty() {
        true => 0,
        false => selected.min(entries.len().saturating_sub(1)) + 1,
    };
    let count = format!("{at} of {}", entries.len());
    let gap = width.saturating_sub(name.len().saturating_add(count.len()));
    Line::from(vec![
        Span::styled(name, strong(look)),
        Span::raw(" ".repeat(gap)),
        Span::styled(count, look.role(|roles| roles.row_meta)),
    ])
}

/// The command an entry sends to the bots program, absent for one the screen carries out itself.
fn command_line(state: &State, command: &Command) -> Option<String> {
    let line = match command {
        Command::Verb(verb) => format!(
            "bots {} -- {}",
            verb.word(),
            crate::state::menu_bot(state)?.0
        ),
        Command::RunDetail(id) => format!("bots runs show -- {id}"),
        _ => return None,
    };
    Some(crate::text::printable(&line))
}

/// A command too long for its row keeps both ends, because the id at its end is what tells one
/// run from another.
fn cut_middle(line: &str, width: usize, ellipsis: &str) -> String {
    let chars: Vec<char> = line.chars().collect();
    if UnicodeWidthStr::width(line) <= width {
        return line.to_string();
    }
    let kept = width.saturating_sub(UnicodeWidthStr::width(ellipsis));
    let tail = (kept / 2).min(chars.len());
    let head = (kept - tail).min(chars.len() - tail);
    let start: String = chars[..head].iter().collect();
    let end: String = chars[chars.len() - tail..].iter().collect();
    format!("{start}{ellipsis}{end}")
}

/// The name of an entry for one run: what it opens and the age that tells the run from the others.
pub(crate) fn run_name(command: &Command, age: &str) -> String {
    match command {
        Command::OlderSteps(_) => format!("{} {age}", command.name()),
        _ => format!("run {age}"),
    }
}

/// One entry: the mark the selected row opens with, its verb padded to the sheet's column so every
/// command starts in the same one, and the command the verb runs, muted.
pub(crate) fn entry_line(
    look: &Look,
    entry: &MenuEntry,
    past: Option<&(String, RunStanding)>,
    marked: bool,
    columns: usize,
    needle: &str,
    width: usize,
) -> Line<'static> {
    let label = past.map(|(age, _)| run_name(&entry.command, age));
    let name = label.as_deref().unwrap_or_else(|| entry.command.name());
    // Where no band marks the armed entry, its mark and its verb take the picked ink.
    let picked = |style: Style| match marked {
        true => style.patch(look.role(|roles| roles.row_picked)),
        false => style,
    };
    let mark = match marked {
        true => Span::styled(format!("{} ", look.focus_mark()), picked(strong(look))),
        false => Span::raw("  "),
    };
    // The armed entry's plain letters keep the row's own weight, so the letters the filter
    // matched stay the only bold ones on it, and the band or the mark says it is armed.
    let row = look.role(|roles| roles.row);
    let mut spans = vec![mark];
    // The letters the filter matched draw in the menu's bold, so the operator sees why the entry
    // is listed, each initial on its own for an abbreviation. Ascii and mono keep the weight,
    // since it is a modifier and not a colour.
    let matched = matched_letters(name, needle);
    let mut run = String::new();
    let mut bold = false;
    for (at, c) in name.chars().enumerate() {
        let here = matched.contains(&at);
        if here != bold && !run.is_empty() {
            let style = if bold { picked(strong(look)) } else { row };
            spans.push(Span::styled(std::mem::take(&mut run), style));
        }
        bold = here;
        run.push(c);
    }
    if !run.is_empty() {
        let style = if bold { picked(strong(look)) } else { row };
        spans.push(Span::styled(run, style));
    }
    let pad = columns.saturating_sub(UnicodeWidthStr::width(name));
    spans.push(Span::styled(" ".repeat(pad), row));
    let mut room = width.saturating_sub(2 + UnicodeWidthStr::width(name).max(columns));
    if let Some((_, standing)) = past {
        let mark = standing_mark(standing, look);
        room = room.saturating_sub(mark.width() + 1);
        spans.extend([mark, Span::raw(" ")]);
    }
    // The key stands whole at the end, so only the words in front of it are cut.
    let key = entry.key.map(|key| {
        let separator = look.glyph(|glyphs| glyphs.separator);
        format!(" {separator} {key}")
    });
    let key = key.unwrap_or_default();
    room = room.saturating_sub(UnicodeWidthStr::width(key.as_str()));
    // A detail wider than the room left ends on the ellipsis after its last whole word, so a cut
    // entry reads as cut rather than running into the panel's edge or stopping inside a word.
    let mut detail = crate::text::printable(&entry.detail);
    // The count of the steps goes before the reason of a failure is cut.
    if let Some((reason, standing)) = past.and_then(|(_, run)| Some((run.reason.as_ref()?, run))) {
        if UnicodeWidthStr::width(detail.as_str()) > room {
            let separator = look.glyph(|glyphs| glyphs.separator);
            detail = format!("{} {separator} {reason}", standing.words);
        }
    }
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let fitted = crate::text::clip_words(&detail, room, ellipsis);
    spans.push(Span::styled(
        format!("{fitted}{key}"),
        look.role(|roles| roles.row_meta),
    ));
    Line::from(spans)
}

/// The character positions of a name the needle matches, case-blind: one run at the start of a
/// word where one matches, as the menu ranks it, else one run at the first place it lands inside
/// a word, and only where no run matches, the initials of the name's words that spell it.
fn matched_letters(name: &str, needle: &str) -> Vec<usize> {
    let chars: Vec<char> = name.chars().collect();
    match match_span(&chars, needle) {
        Some((from, to)) => (from..to).collect(),
        None => crate::state::initials_at(name, needle).unwrap_or_default(),
    }
}

/// The one run of a name's characters the needle matches, case-blind: at the start of a word
/// where one matches, and else at the first place it lands inside a word.
fn match_span(name: &[char], needle: &str) -> Option<(usize, usize)> {
    let needle: Vec<char> = needle.chars().collect();
    if needle.is_empty() || needle.len() > name.len() {
        return None;
    }
    let same = |at: usize| {
        needle
            .iter()
            .enumerate()
            .all(|(k, n)| name[at + k].to_lowercase().eq(n.to_lowercase()))
    };
    let starts = 0..=name.len() - needle.len();
    let at = starts
        .clone()
        .find(|&at| (at == 0 || name[at - 1] == ' ') && same(at))
        .or_else(|| starts.clone().find(|&at| same(at)))?;
    Some((at, at + needle.len()))
}

/// The menu's one bold weight: the row role with the weight the sheet adds to a row a key acts on.
fn strong(look: &Look) -> Style {
    look.role(|roles| roles.row)
        .patch(look.role(|roles| roles.row_selected))
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::state::{Palette, Size};
    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;
    use ratatui::backend::TestBackend;
    use ratatui::Terminal;

    /// The look a frame is drawn with.
    fn look() -> Look {
        Look::new(&SHEET, Tier::C16, false, false)
    }

    /// A state at the given size with the command menu open on the given filter.
    fn state_with(filter: &str, width: u16, height: u16) -> State {
        State {
            size: Size {
                cols: width,
                rows: height,
            },
            palette: Some(Palette {
                filter: filter.to_string(),
                ..Palette::default()
            }),
            ..State::default()
        }
    }

    /// Draws the menu into the whole frame and returns each row's text.
    ///
    /// The body the panel docks to is the frame's own area, because nothing above it moves the
    /// rows a docked panel takes.
    fn drawn(state: &State, width: u16, height: u16) -> Vec<String> {
        let mut terminal =
            Terminal::new(TestBackend::new(width, height)).expect("the test terminal opens");
        let look = look();
        terminal
            .draw(|frame| draw_palette(frame, frame.area(), state, &look))
            .expect("the panel draws");
        let buffer = terminal.backend().buffer();
        (0..height)
            .map(|y| (0..width).map(|x| buffer[(x, y)].symbol()).collect())
            .collect()
    }

    /// The menu's rule stands on its own first row across the panel's width, and no cell under it
    /// draws a box, because the panel's only frame is the rule.
    #[test]
    fn menu_docks_under_one_rule_with_no_box() {
        let state = state_with("health", 80, 19);
        let rows = drawn(&state, 80, 19);
        assert_eq!(rows[13].trim_end(), format!(" {}", "\u{2500}".repeat(78)));
        for row in &rows[14..] {
            for corner in ['\u{250c}', '\u{2510}', '\u{2502}', '\u{2514}', '\u{2518}'] {
                assert!(!row.contains(corner), "{row:?}");
            }
        }
        assert!(rows[14].starts_with(" Commands"), "{:?}", rows[14]);
        assert!(rows[14].trim_end().ends_with("1 of 1"), "{:?}", rows[14]);
    }

    /// The filter line and the one entry stand at the panel's first column, with the mark in front
    /// of the entry Enter runs and the command it would send muted beside the verb.
    #[test]
    fn menu_names_its_filter_its_selection_and_the_command_it_runs() {
        let state = state_with("hea", 80, 19);
        let rows = drawn(&state, 80, 19);
        assert!(rows[14].trim_end().ends_with("1 of 1"), "{:?}", rows[14]);
        assert_eq!(rows[16].trim_end(), " /hea");
        let entry = rows[18].trim_end();
        assert!(
            entry.starts_with("   health   what each bot needs"),
            "{entry}"
        );
        assert!(
            entry.ends_with(" Alt+E"),
            "the entry names its key: {entry}"
        );
    }

    /// A menu too narrow for the words of an entry cuts them and keeps the key whole.
    #[test]
    fn a_narrow_menu_keeps_the_key_of_an_entry() {
        let mut state = state_with("steps", 46, 19);
        state.chat_view.bot = Some(crate::ids::BotId("digest".to_string()));
        let rows = drawn(&state, 46, 19);
        let entry = rows.iter().find(|row| row.contains("   steps "));
        let entry = entry.expect("the entry is drawn").trim_end();
        assert!(entry.ends_with("\u{2026} \u{b7} Ctrl+T"), "{entry}");
    }

    /// A long name further down the list takes no room from the words in view.
    #[test]
    fn a_name_out_of_view_cuts_no_words() {
        let mut state = state_with("", 46, 60);
        state.chat_view.bot = Some(crate::ids::BotId("digest".to_string()));
        let words_at = |height: u16| {
            let rows = drawn(&state, 46, height);
            let entry = rows.iter().find(|row| row.contains("  health "));
            entry.and_then(|entry| entry.find("what"))
        };
        assert!(words_at(18).is_some());
        assert!(words_at(18) < words_at(60), "a long name is in the list");
    }

    /// A filter that matches nothing says so under its blank row, so an empty menu never reads as
    /// a slow one.
    #[test]
    fn menu_says_when_nothing_matches() {
        let state = state_with("zz", 80, 19);
        let rows = drawn(&state, 80, 19);
        assert!(rows[14].trim_end().ends_with("0 of 0"), "{:?}", rows[14]);
        assert_eq!(rows[16].trim_end(), " /zz");
        assert_eq!(rows[18].trim_end(), " Nothing matches zz.");
    }

    /// The columns of one drawn row that carry the menu's bold, read from the frame's cells.
    fn bold_columns(filter: &str, label: &str) -> Vec<usize> {
        let state = state_with(filter, 80, 19);
        let mut terminal =
            Terminal::new(TestBackend::new(80, 19)).expect("the test terminal opens");
        let look = look();
        terminal
            .draw(|frame| draw_palette(frame, frame.area(), &state, &look))
            .expect("the panel draws");
        let buffer = terminal.backend().buffer();
        let bold = strong(&look).add_modifier;
        let y = (0..19u16)
            .find(|&y| {
                (0..80u16)
                    .map(|x| buffer[(x, y)].symbol())
                    .collect::<String>()
                    .contains(label)
            })
            .expect("the entry is drawn");
        let row: String = (0..80u16).map(|x| buffer[(x, y)].symbol()).collect();
        let from = row.find(label).expect("the label is on the row");
        let start = row[..from].chars().count();
        (0..label.chars().count())
            .filter(|at| {
                let x = u16::try_from(start + at).expect("the column fits");
                buffer[(x, y)].modifier.contains(bold)
            })
            .collect()
    }

    /// An abbreviation draws each initial it matched in the menu's bold and no other letter, and a
    /// run of letters draws the whole run, so the operator sees why each entry is listed.
    #[test]
    fn menu_bolds_every_matched_letter() {
        assert!(!strong(&look()).add_modifier.is_empty());
        // `nq` spells the initials of `Next question`, at the seventh and twelfth characters.
        assert_eq!(bold_columns("nq", "Ctrl+N Next question"), vec![7, 12]);
        // `ref` runs from the start of `refresh`, the name a letter command has in the menu.
        assert_eq!(bold_columns("ref", "refresh"), vec![0, 1, 2]);
    }

    /// A pane shorter than the menu keeps the head alone and takes no row of its own, so the panel
    /// is never taller than the pane it docks to.
    #[test]
    fn menu_never_takes_more_than_the_pane() {
        let state = state_with("", 24, 1);
        let placed = menu(&state, Rect::new(0, 0, 24, 1));
        assert_eq!(placed.panel, Rect::new(1, 0, 22, 1));
        assert_eq!(placed.window, (0, 0));
    }

    /// The plain words stand on the entry and the command it sends stands on the menu's last
    /// row, so neither one is lost.
    #[test]
    fn menu_shows_the_command_of_the_chosen_entry_on_its_last_row() {
        let mut state = state_with("", 80, 24);
        state.chat_view.bot = Some(crate::ids::BotId("digest".to_string()));
        let rows = drawn(&state, 80, 24);
        assert!(rows.concat().contains("start a run now"), "{rows:?}");
        assert_eq!(rows[23].trim(), "bots run -- digest");
        if let Some(palette) = state.palette.as_mut() {
            palette.filter = "pau".to_string();
        }
        let rows = drawn(&state, 80, 24);
        // A short list leaves the tall pane's blank row under the panel, so it ends above that.
        assert_eq!(rows[22].trim(), "bots pause -- digest");
    }
}
