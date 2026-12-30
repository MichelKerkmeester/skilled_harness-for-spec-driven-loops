// ───────────────────────────────────────────────────────────────────
// MODULE: Slash List Tests
// ───────────────────────────────────────────────────────────────────

//! The list of slash commands under the input on a conversation page: it stands between the
//! input's lower rule and the footer's two rows, at most five commands, a click picks the command
//! drawn on the row it lands on, a confirm that does not fit whole is never sent, and closing the
//! list gives the draft back.

use bots_tui::ids::BotId;
use bots_tui::keys::Key;
use bots_tui::layout::slash_list::entry_at;
use bots_tui::state::{
    palette_armed, palette_listed, Effect, Msg, Source, State, StatusLine, Verb,
};
use bots_tui::update::update;

use super::support::{base, draw_frame, draw_frame_seen, hello, land_chat, no_question};
use super::type_text;

/// A conversation page at one size with the transcript landed and no question waiting.
fn page(cols: u16, rows: u16) -> State {
    let mut state = base(cols, rows);
    no_question(&mut state);
    land_chat(&mut state, "chat-transcript.json");
    state
}

/// A page at one size with a send out, a line queued behind it and a failed send's notice on the
/// row above the composer, so the page keeps rows the list must give up.
fn short_page(cols: u16, rows: u16) -> State {
    let mut state = page(cols, rows);
    update(&mut state, Msg::Key(Key::Enter));
    type_text(&mut state, "hi");
    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert_eq!(effects.len(), 1, "the send goes out: {effects:?}");
    type_text(&mut state, "waiting");
    update(&mut state, Msg::Key(Key::Enter));
    assert_eq!(
        state
            .chat_view
            .queued
            .as_ref()
            .map(|queued| queued.text.as_str()),
        Some("waiting"),
        "the line queued behind the send"
    );
    state.last_error = Some(StatusLine {
        source: Source::ChatSend,
        text: "bots: chat --message exited 2: refused".to_string(),
    });
    state
}

/// Whether a frame row is one of the input's rules, drawn as a whole row of rule cells.
fn is_rule(row: &str) -> bool {
    let row = row.trim();
    !row.is_empty() && row.chars().all(|c| c == '\u{2500}')
}

/// The footer's two rows, the last two rows the page draws.
fn footer(frame: &[String], rows: u16) -> &[String] {
    &frame[usize::from(rows) - 2..]
}

/// Whether a frame row is the quiet count row `(2/14)` under a list longer than it shows.
fn is_count_row(row: &str) -> bool {
    let row = row.trim();
    row.starts_with('(')
        && row.ends_with(')')
        && row[1..row.len() - 1]
            .split_once('/')
            .is_some_and(|(chosen, total)| {
                !chosen.is_empty()
                    && chosen.chars().all(|c| c.is_ascii_digit())
                    && !total.is_empty()
                    && total.chars().all(|c| c.is_ascii_digit())
            })
}

/// The rows the list draws under the input, top down: between the input's lower rule and the
/// footer's two rows.
fn listed_rows(frame: &[String], rows: u16) -> Vec<usize> {
    let mut at = usize::from(rows) - 2;
    let mut listed = Vec::new();
    while at > 0 {
        at -= 1;
        if is_rule(&frame[at]) {
            break;
        }
        listed.push(at);
    }
    listed.reverse();
    listed
}

/// The footer stays on its two rows when the list opens: the same two rows stand at the foot with
/// the list open as without it, and the list takes the rows the input gives up above them.
#[test]
fn the_footer_stays_when_the_list_opens() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let mut state = page(cols, rows);
        let before = draw_frame(&state, cols, rows);
        let foot = usize::from(rows) - 2;
        assert!(
            is_rule(&before[foot - 1]),
            "{cols}x{rows}: the input did not stand directly on the footer"
        );
        update(&mut state, Msg::Key(Key::Ctrl('p')));
        assert!(
            state.palette.is_some(),
            "{cols}x{rows}: Ctrl+P opened no menu"
        );
        let after = draw_frame(&state, cols, rows);
        assert_eq!(
            footer(&before, rows),
            footer(&after, rows),
            "{cols}x{rows}: the footer rows changed when the list opened"
        );
        assert!(
            !is_rule(&after[foot - 1]),
            "{cols}x{rows}: the list took no row above the footer"
        );
    }
}

/// A typed slash on an empty input opens the list and keeps the footer: the key opens the menu
/// instead of landing in the draft, at most five commands stand under the input, and the
/// footer's two rows are the same as before the key.
#[test]
fn a_typed_slash_opens_the_list_and_keeps_the_footer() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let mut state = page(cols, rows);
        let before = draw_frame(&state, cols, rows);
        update(&mut state, Msg::Key(Key::Char('/')));
        assert!(
            state.palette.is_some(),
            "{cols}x{rows}: the slash opened no list"
        );
        let after = draw_frame(&state, cols, rows);
        assert_eq!(
            footer(&before, rows),
            footer(&after, rows),
            "{cols}x{rows}: the footer rows changed when the slash opened the list"
        );
        let listed: Vec<usize> = listed_rows(&after, rows)
            .into_iter()
            .filter(|row| !is_count_row(&after[*row]))
            .collect();
        assert!(
            !listed.is_empty(),
            "{cols}x{rows}: no command stands under the input"
        );
        assert!(
            listed.len() <= 5,
            "{cols}x{rows}: {} commands stand under the input, more than five",
            listed.len()
        );
    }
}

/// At most five commands stand under the input: the rows between the input's lower rule and the
/// footer hold the first five listed commands and no sixth, at both sizes.
#[test]
fn at_most_five_commands_stand_under_the_input() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let mut state = page(cols, rows);
        update(&mut state, Msg::Key(Key::Ctrl('p')));
        assert!(
            state.palette.is_some(),
            "{cols}x{rows}: Ctrl+P opened no menu"
        );
        let frame = draw_frame(&state, cols, rows);
        // The list's rows, top down: walk up from the footer to the input's lower rule.
        let listed: Vec<usize> = listed_rows(&frame, rows)
            .into_iter()
            .filter(|row| !is_count_row(&frame[*row]))
            .collect();
        assert!(
            !listed.is_empty(),
            "{cols}x{rows}: no command stands under the input"
        );
        assert!(
            listed.len() <= 5,
            "{cols}x{rows}: {} commands stand under the input, more than five",
            listed.len()
        );
        // The first five commands the menu lists, in the order their rows draw.
        for (row, name) in listed
            .iter()
            .zip(["run", "stop", "pause", "resume", "enable"])
        {
            assert!(
                frame[*row].split_whitespace().any(|word| word == name),
                "{cols}x{rows}: the row under the input draws no {name}: {:?}",
                frame[*row]
            );
        }
        // The sixth command stands nowhere on the page.
        assert!(
            !frame.iter().any(|row| row.contains("disable")),
            "{cols}x{rows}: a sixth command stands on the page"
        );
    }
}

/// A click on a row of the list picks the command that row draws, not the entry the menu had
/// picked: the click raises the confirm of the command named on the clicked row.
#[test]
fn a_click_on_a_command_picks_the_one_drawn_there() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let mut state = page(cols, rows);
        state.mouse = true;
        update(&mut state, Msg::Key(Key::Ctrl('p')));
        assert!(
            state.palette.is_some(),
            "{cols}x{rows}: Ctrl+P opened no menu"
        );
        let frame = draw_frame(&state, cols, rows);
        // The row that draws the pause command, and the column its name starts in.
        let (row, column) = frame
            .iter()
            .enumerate()
            .find_map(|(at, line)| line.find("pause").map(|column| (at, column)))
            .expect("no row draws the pause command");
        assert_eq!(
            state.palette.as_ref().map(|palette| palette.selected),
            Some(0),
            "{cols}x{rows}: the menu did not open on its first entry"
        );
        update(
            &mut state,
            Msg::Click {
                column: column as u16,
                row: row as u16,
            },
        );
        assert_eq!(
            state
                .palette
                .as_ref()
                .and_then(|palette| palette.confirm.clone()),
            Some((Verb::Pause, hello())),
            "{cols}x{rows}: the click did not pick the command drawn on its row"
        );
    }
}

/// A confirm that does not fit whole on the page is never sent: the question wraps past the
/// list's five rows, no row of it draws, and Enter sends nothing. The same Enter sends when the
/// question fits whole.
#[test]
fn a_confirm_that_does_not_fit_is_never_sent() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        // A bot id long enough that its confirm question wraps past five rows at both sizes.
        let long = BotId(format!("bot-{}", "x".repeat(400)));
        let mut state = page(cols, rows);
        state.chat_view.bot = Some(long.clone());
        update(&mut state, Msg::Key(Key::Ctrl('p')));
        type_text(&mut state, "pause");
        update(&mut state, Msg::Key(Key::Enter));
        assert_eq!(
            state
                .palette
                .as_ref()
                .and_then(|palette| palette.confirm.clone()),
            Some((Verb::Pause, long.clone())),
            "{cols}x{rows}: the pause entry raised no confirm"
        );
        // The loop draws a whole frame between keys and tells the state what it showed, which
        // clears the Enter guard.
        let frame = draw_frame_seen(&mut state, cols, rows);
        state.footer_unseen = false;
        assert!(
            !frame.iter().any(|row| row.contains("Its schedule stops")),
            "{cols}x{rows}: a cut confirm question stood on the page"
        );
        let effects = update(&mut state, Msg::Key(Key::Enter));
        assert!(
            effects.is_empty(),
            "{cols}x{rows}: the Enter sent a confirm that did not fit: {effects:?}"
        );
        assert!(
            state
                .palette
                .as_ref()
                .is_some_and(|palette| palette.confirming()),
            "{cols}x{rows}: the Enter closed the question unanswered"
        );

        // The same Enter sends when the question stands whole on the page.
        let mut short = page(cols, rows);
        update(&mut short, Msg::Key(Key::Ctrl('p')));
        type_text(&mut short, "pause");
        update(&mut short, Msg::Key(Key::Enter));
        assert!(
            short
                .palette
                .as_ref()
                .is_some_and(|palette| palette.confirming()),
            "{cols}x{rows}: the short confirm raised no question"
        );
        let frame = draw_frame_seen(&mut short, cols, rows);
        short.footer_unseen = false;
        assert!(
            frame.iter().any(|row| row.contains("Its schedule stops")),
            "{cols}x{rows}: the whole confirm question did not stand on the page"
        );
        let effects = update(&mut short, Msg::Key(Key::Enter));
        assert!(
            effects.iter().any(|effect| matches!(
                effect,
                Effect::Verb {
                    verb: Verb::Pause,
                    ..
                }
            )),
            "{cols}x{rows}: the Enter did not send the confirm that fit: {effects:?}"
        );
    }
}

/// The input shows the letters the operator types into the list, also over a draft of many rows,
/// and the draft is not lost.
#[test]
fn the_input_shows_what_is_typed_into_the_list() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let mut state = page(cols, rows);
        type_text(&mut state, &"many words of a draft ".repeat(20));
        let draft = state.chat_view.draft.clone();
        update(&mut state, Msg::Key(Key::Ctrl('p')));
        type_text(&mut state, "pau");
        let frame = draw_frame(&state, cols, rows);
        let input = frame
            .iter()
            .position(|row| row.contains("/pau"))
            .unwrap_or_else(|| {
                panic!("{cols}x{rows}: the typed letters stand nowhere: {frame:#?}")
            });
        assert!(is_rule(&frame[input - 1]), "{cols}x{rows}: {frame:#?}");
        assert!(is_rule(&frame[input + 1]), "{cols}x{rows}: {frame:#?}");
        assert!(
            frame[input + 2].contains("pause"),
            "{cols}x{rows}: {frame:#?}"
        );
        assert!(!frame.iter().any(|row| row.contains("words of a draft")));
        update(&mut state, Msg::Key(Key::Esc));
        assert_eq!(state.chat_view.draft, draft);
    }
}

/// Closing the list gives the draft back: the page draws exactly as it did before the list
/// opened, with the draft and its caret where they were.
#[test]
fn closing_the_list_gives_the_draft_back() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let mut state = page(cols, rows);
        type_text(&mut state, "half a thought");
        let before = draw_frame(&state, cols, rows);
        update(&mut state, Msg::Key(Key::Ctrl('p')));
        assert!(
            state.palette.is_some(),
            "{cols}x{rows}: Ctrl+P opened no menu"
        );
        let open = draw_frame(&state, cols, rows);
        assert_ne!(
            before, open,
            "{cols}x{rows}: the list changed no row of the page"
        );
        update(&mut state, Msg::Key(Key::Esc));
        assert!(
            state.palette.is_none(),
            "{cols}x{rows}: Esc left the list open"
        );
        assert_eq!(
            state.chat_view.draft, "half a thought",
            "{cols}x{rows}: the draft was lost"
        );
        let after = draw_frame(&state, cols, rows);
        assert_eq!(
            before, after,
            "{cols}x{rows}: the page did not come back as it was before the list"
        );
    }
}

/// A short window shows fewer commands than five and Enter runs the one drawn: at 40 by 13 with
/// a notice, a queued line and the working line the window leaves the list three rows, so three
/// commands stand under the input, and Enter raises the confirm of the picked command, which stands in those rows.
#[test]
fn a_short_window_shows_fewer_commands_and_enter_runs_the_drawn_one() {
    let mut state = short_page(40, 13);
    update(&mut state, Msg::Key(Key::Ctrl('p')));
    assert!(state.palette.is_some(), "Ctrl+P opened no menu");
    let frame = draw_frame(&state, 40, 13);
    let listed = listed_rows(&frame, 13);
    assert_eq!(
        listed.len(),
        3,
        "the short window drew {} command rows:\n{}",
        listed.len(),
        frame.join("\n")
    );
    for (row, name) in listed.iter().zip(["run", "stop", "pause", "resume"]) {
        assert!(
            frame[*row].split_whitespace().any(|word| word == name),
            "the row draws no {name}: {:?}",
            frame[*row]
        );
    }
    // One move picks the second command, which stands in the drawn rows.
    update(&mut state, Msg::Key(Key::Down));
    assert_eq!(
        state.palette.as_ref().map(|palette| palette.selected),
        Some(1),
        "one move did not pick the second entry"
    );
    let frame = draw_frame(&state, 40, 13);
    let listed = listed_rows(&frame, 13);
    assert_eq!(listed.len(), 3, "the list changed height after a move");
    assert!(
        listed
            .iter()
            .any(|row| frame[*row].split_whitespace().any(|word| word == "stop")),
        "the picked command stands in no drawn row:\n{}",
        frame.join("\n")
    );
    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert!(
        effects.is_empty(),
        "a verb raises its confirm and sends nothing: {effects:?}"
    );
    assert_eq!(
        state
            .palette
            .as_ref()
            .and_then(|palette| palette.confirm.clone()),
        Some((Verb::Stop, hello())),
        "Enter did not run the picked command"
    );
}

/// Arrow down keeps the picked command in view in a short window: the list keeps its four rows at
/// every step, the picked entry stands in them, and a click on each drawn row means the entry
/// drawn on it.
#[test]
fn arrow_down_keeps_the_picked_command_in_view_in_a_short_window() {
    let mut state = short_page(40, 13);
    update(&mut state, Msg::Key(Key::Ctrl('p')));
    assert!(state.palette.is_some(), "Ctrl+P opened no menu");
    for step in 0..5 {
        update(&mut state, Msg::Key(Key::Down));
        let selected = state
            .palette
            .as_ref()
            .map(|palette| palette.selected)
            .expect("the menu is open");
        let entries = palette_listed(&state);
        let picked = entries[selected].command.name();
        let frame = draw_frame(&state, 40, 13);
        let listed = listed_rows(&frame, 13);
        assert_eq!(
            listed.len(),
            3,
            "step {step}: the list changed height:\n{}",
            frame.join("\n")
        );
        assert!(
            listed
                .iter()
                .any(|row| frame[*row].split_whitespace().any(|word| word == picked)),
            "step {step}: the picked {picked} left view:\n{}",
            frame.join("\n")
        );
        for (at, row) in listed.iter().enumerate() {
            let entry = entry_at(&state, at)
                .unwrap_or_else(|| panic!("step {step}/{at}: no entry for a drawn row"));
            let name = entries[entry].command.name();
            assert!(
                frame[*row].split_whitespace().any(|word| word == name),
                "step {step}/{at}: the click means {name}, not the drawn row {:?}",
                frame[*row]
            );
        }
    }
}

/// Enter runs nothing while no command row is drawn: at 40 by 8 with a notice and a queued line
/// the window leaves the list no row, so no command stands under the input, and Enter leaves no
/// effect at all — the menu still open, the filter and the draft as they were. Esc still closes.
#[test]
fn enter_runs_nothing_while_no_command_row_is_drawn() {
    let mut state = short_page(40, 8);
    type_text(&mut state, "half a thought");
    let draft = state.chat_view.draft.clone();
    update(&mut state, Msg::Key(Key::Ctrl('p')));
    assert!(state.palette.is_some(), "Ctrl+P opened no menu");
    let frame = draw_frame(&state, 40, 8);
    assert!(
        listed_rows(&frame, 8).is_empty(),
        "a command row drew in a window that leaves none:\n{}",
        frame.join("\n")
    );
    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert!(
        effects.is_empty(),
        "Enter ran a command no row shows: {effects:?}"
    );
    let palette = state.palette.as_ref().expect("the menu still open");
    assert!(
        palette.confirm.is_none(),
        "Enter raised a confirm no row shows"
    );
    assert!(palette.filter.is_empty(), "Enter changed the filter");
    assert!(!state.footer_unseen, "Enter marked the footer unseen");
    assert_eq!(state.chat_view.draft, draft, "Enter took the draft");
    update(&mut state, Msg::Key(Key::Esc));
    assert!(state.palette.is_none(), "Esc left the menu open");
    assert_eq!(state.chat_view.draft, draft, "Esc took the draft");
}

/// A confirm question that does not fit the short window sends nothing: at 40 by 10 with a notice,
/// a queued line and the working line the window leaves the list one row, one command stands,
/// Enter raises its confirm, but the question needs more rows than the window leaves, so no row of it draws and
/// the next Enter sends nothing.
#[test]
fn a_confirm_question_that_does_not_fit_sends_nothing() {
    let mut state = short_page(40, 11);
    update(&mut state, Msg::Key(Key::Ctrl('p')));
    type_text(&mut state, "pause");
    let frame = draw_frame(&state, 40, 11);
    let listed = listed_rows(&frame, 11);
    assert_eq!(
        listed.len(),
        1,
        "one command row stands in the short window:\n{}",
        frame.join("\n")
    );
    assert!(
        frame[listed[0]]
            .split_whitespace()
            .any(|word| word == "pause"),
        "the drawn row names no pause: {:?}",
        frame[listed[0]]
    );
    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert!(
        effects.is_empty(),
        "a verb raises its confirm and sends nothing: {effects:?}"
    );
    assert_eq!(
        state
            .palette
            .as_ref()
            .and_then(|palette| palette.confirm.clone()),
        Some((Verb::Pause, hello())),
        "Enter raised no confirm"
    );
    // The question needs more rows than the window leaves, so no row of it draws.
    let frame = draw_frame(&state, 40, 11);
    state.footer_unseen = false;
    assert!(
        !frame.iter().any(|row| row.contains("Its schedule stops")),
        "a cut confirm question stood on the page:\n{}",
        frame.join("\n")
    );
    assert!(
        listed_rows(&frame, 11).is_empty(),
        "a row of the question drew:\n{}",
        frame.join("\n")
    );
    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert!(
        effects.is_empty(),
        "the Enter sent a confirm that did not fit: {effects:?}"
    );
    assert!(
        state
            .palette
            .as_ref()
            .is_some_and(|palette| palette.confirming()),
        "the Enter closed the question unanswered"
    );
}

/// A window too short to draw any command row runs nothing: the `Enter` that would have raised the
/// confirm of a row nobody sees, and the one after it, send nothing.
#[test]
fn a_menu_with_no_room_for_a_row_sends_nothing() {
    let mut state = short_page(40, 10);
    update(&mut state, Msg::Key(Key::Ctrl('p')));
    type_text(&mut state, "pause");
    let frame = draw_frame(&state, 40, 10);
    assert!(
        listed_rows(&frame, 10).is_empty(),
        "a command row drew:\n{}",
        frame.join("\n")
    );
    for press in 0..2 {
        let effects = update(&mut state, Msg::Key(Key::Enter));
        assert!(effects.is_empty(), "Enter {press} sent: {effects:?}");
        draw_frame(&state, 40, 10);
        state.footer_unseen = false;
    }
}

/// Names that start with the typed letters stand first, then names that hold them, then commands
/// that match only in their description, each group in the order it had. Typing each letter chooses
/// the first row again, and Enter runs that row.
#[test]
fn names_that_start_with_the_words_come_first() {
    let mut state = page(120, 40);
    update(&mut state, Msg::Key(Key::Char('/')));
    for (letter, needle, first_name, first_verb) in [
        ('r', "r", "run", Verb::Run),
        ('e', "re", "resume", Verb::Resume),
    ] {
        update(&mut state, Msg::Key(Key::Char(letter)));
        let entries = palette_listed(&state);
        let ranks: Vec<u8> = entries
            .iter()
            .map(|entry| {
                let name = entry.command.name().to_lowercase();
                if name.split_whitespace().any(|word| word.starts_with(needle)) {
                    0
                } else if name.contains(needle) {
                    1
                } else {
                    2
                }
            })
            .collect();
        assert!(
            ranks.windows(2).all(|pair| pair[0] <= pair[1]),
            "{needle}: the groups do not stay in order: {entries:?}"
        );
        if needle == "r" {
            for rank in 0..=2 {
                assert!(
                    ranks.contains(&rank),
                    "{needle}: no entry in group {rank}: {entries:?}"
                );
            }
        }
        assert_eq!(
            entries.first().map(|entry| entry.command.name()),
            Some(first_name),
            "{needle}: the first row is not the name that starts with it"
        );
        let palette = state.palette.as_ref().expect("the menu is open");
        assert_eq!(palette.selected, 0, "{needle}: the first row is not chosen");
        assert!(
            palette_armed(&state),
            "{needle}: the first row is not armed"
        );
        let frame = draw_frame(&state, 120, 40);
        let listed = listed_rows(&frame, 40);
        let first = listed
            .iter()
            .find(|row| !is_count_row(&frame[**row]))
            .copied()
            .expect("the list draws a command row");
        assert!(
            frame[first].starts_with(&format!("   \u{2192} {first_name}")),
            "{needle}: the first row wears no mark: {:?}",
            frame[first]
        );
        let mut probe = state.clone();
        update(&mut probe, Msg::Key(Key::Enter));
        assert_eq!(
            probe
                .palette
                .as_ref()
                .and_then(|palette| palette.confirm.clone()),
            Some((first_verb, hello())),
            "{needle}: Enter did not run the first row"
        );
        // A move before the next letter must not keep the old row chosen.
        update(&mut state, Msg::Key(Key::Down));
        assert_eq!(
            state.palette.as_ref().map(|palette| palette.selected),
            Some(1),
            "{needle}: the move did not leave the first row"
        );
    }
}
