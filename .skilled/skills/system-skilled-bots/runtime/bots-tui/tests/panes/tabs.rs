// ───────────────────────────────────────────────────────────────────
// MODULE: Bot Tabs
// ───────────────────────────────────────────────────────────────────

//! The bots open as tabs above the page: opening, focusing, switching back to a page as it was
//! left, closing, the strip's clicks and overflow, the panel row of the open bot, the lines the
//! page no longer repeats, a bot that leaves the board, and the sizes the strip draws at.

use bots_tui::ids::{BotId, Surface};
use bots_tui::keys::Key;
use bots_tui::model::{BoardRow, StatusRow, TimelinePayload};
use bots_tui::screens::bot_panel::{entries, hit_at, Entry, Hit};
use bots_tui::state::{
    tab_order, ChatMode, ChatOk, ChatSending, Effect, Msg, Payload, Read, Size, State,
};
use bots_tui::update::tabs::{close_tab, open_or_focus};
use bots_tui::update::update;
use bots_tui::Options;
use ratatui::backend::TestBackend;
use ratatui::style::Modifier;
use ratatui::Terminal;
use unicode_width::{UnicodeWidthChar, UnicodeWidthStr};

use super::support::*;

/// The close mark each tab ends on.
const CLOSE: char = '\u{d7}';

/// One bot id.
fn bot(id: &str) -> BotId {
    BotId(id.to_string())
}

/// A state at one size with the status and inbox fixtures landed and the mouse captured.
fn world(cols: u16, rows: u16) -> State {
    let mut state = base(cols, rows);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    // These cases read the tabs and the page under them, so the operator closed the questions.
    state.closed_questions = inbox_fixture().into_iter().map(|item| item.id).collect();
    state.mouse = true;
    state
}

/// Opens the bots in order, the last one left active.
fn open_all(state: &mut State, bots: &[&str]) {
    for id in bots {
        open_or_focus(state, id);
    }
}

/// The ids of the open tabs, in order.
fn order(state: &State) -> Vec<String> {
    tab_order(state).into_iter().map(|bot| bot.0).collect()
}

/// The bot the page shows.
fn active(state: &State) -> Option<String> {
    state.chat_view.bot.as_ref().map(|bot| bot.0.clone())
}

/// The row of a drawn frame that carries the tab strip, found by its close marks.
fn strip_row(drawn: &[String]) -> usize {
    drawn
        .iter()
        .position(|row| row.contains(CLOSE))
        .expect("the frame draws a tab strip")
}

/// The column where `needle` starts on one drawn row, counted in cells.
fn column_of(row: &str, needle: &str) -> Option<u16> {
    let at = row.find(needle)?;
    u16::try_from(row[..at].chars().count()).ok()
}

/// Adds a status row naming one bot the test opens.
fn add_bot(state: &mut State, id: &str) {
    state.status.rows.rows.push(StatusRow {
        kind: "bot".to_string(),
        bot_id: id.to_string(),
        ..StatusRow::default()
    });
}

/// Expands a drawn row's cells into the text they show, dropping the covered cell after a wide
/// glyph.
fn drawn_text(row: &str) -> String {
    let mut chars = row.chars();
    let mut text = String::new();
    while let Some(c) = chars.next() {
        text.push(c);
        if UnicodeWidthChar::width(c) == Some(2) {
            chars.next();
        }
    }
    text
}

/// Asserts the drawn strip row stays inside the pane's text columns and every drawn tab is whole
/// with its trailing close mark or ends in the ellipsis before it.
fn assert_strip_drawn(state: &State, drawn: &[String], names: &[&str], at: &str) {
    let y = strip_row(drawn);
    let row = &drawn[y];
    let main = bots_tui::layout::frame::body_rect(state);
    let geometry = bots_tui::layout::pane::geometry(main, state.title_row());
    let start = usize::from(geometry.list.x);
    let width = geometry.width;
    let cells: Vec<char> = row.chars().collect();
    assert!(
        start + width <= cells.len(),
        "{at}: the pane text lies outside the frame"
    );
    let page: String = cells[start..start + width].iter().collect();
    let text = drawn_text(&page);
    let trimmed = text.trim_end_matches(' ');
    assert!(
        UnicodeWidthStr::width(trimmed) <= width,
        "{at}: the strip row is {} cells wide, past the pane's {width}: {trimmed:?}",
        UnicodeWidthStr::width(trimmed)
    );
    let main_start = usize::from(main.x);
    let main_end = (main_start + usize::from(main.width)).min(cells.len());
    let content = |c: char| c != ' ' && c != '\u{2500}';
    let right = (main_start..main_end)
        .filter(|&x| cells.get(x).is_some_and(|c| content(*c)))
        .max();
    if let Some(right) = right {
        assert!(
            right < start + width,
            "{at}: the strip reaches cell {right}, past the pane's text end {}: {row:?}",
            start + width
        );
        let left = (main_start..main_end)
            .filter(|&x| cells.get(x).is_some_and(|c| content(*c)))
            .min()
            .expect("a rightmost cell has a leftmost");
        assert!(
            left >= start,
            "{at}: the strip starts at cell {left}, before the pane's text start {start}: {row:?}"
        );
    }
    let mut closes = 0;
    for (index, c) in text.char_indices() {
        if c != CLOSE {
            continue;
        }
        // A mark that opens a tab is its state glyph, and a failed run's glyph reads the same as
        // the close mark: it stands before its tab's name, where a close mark stands after one.
        let after = text[index + c.len_utf8()..].trim_start();
        let opening = after.split(' ').next().unwrap_or("");
        let opening = opening.strip_suffix('\u{2026}').unwrap_or(opening);
        if !opening.is_empty() && names.iter().any(|name| name.starts_with(opening)) {
            continue;
        }
        closes += 1;
        let before = &text[..index];
        let before = before.strip_suffix(' ').unwrap_or_else(|| {
            panic!("{at}: a close mark stands with no space before it: {text:?}")
        });
        let whole = names.iter().any(|name| {
            before
                .strip_suffix(name)
                .is_some_and(|head| head.ends_with(' '))
        });
        if whole {
            continue;
        }
        let stem = before.strip_suffix('\u{2026}').unwrap_or_else(|| {
            panic!("{at}: a drawn tab is neither whole nor ellipsis-cut before its close mark: {text:?}")
        });
        let token = stem.rsplit(' ').next().unwrap_or("");
        assert!(
            !token.is_empty() && names.iter().any(|name| name.starts_with(token)),
            "{at}: the cut name {stem:?} before a close mark names no open tab: {text:?}"
        );
    }
    assert!(
        closes > 0,
        "{at}: the strip row holds no tab close mark: {text:?}"
    );
}

/// A board read naming these bots, as `bots list --json` prints them.
fn board(ids: &[&str]) -> Vec<BoardRow> {
    ids.iter()
        .map(|id| BoardRow {
            id: (*id).to_string(),
            group: "done".to_string(),
            ..BoardRow::default()
        })
        .collect()
}

/// Draws the whole frame and returns, per row, the columns drawn in reverse video.
fn reversed_cells(state: &State, cols: u16, rows: u16, opts: &Options) -> Vec<Vec<u16>> {
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
    terminal
        .draw(|frame| bots_tui::screens::draw(frame, state, opts))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer();
    (0..rows)
        .map(|y| {
            (0..cols)
                .filter(|x| buffer[(*x, y)].modifier.contains(Modifier::REVERSED))
                .collect()
        })
        .collect()
}

/// The three tiers every size draws in: colour, sixteen colours and mono.
fn tiers() -> Vec<(&'static str, Options)> {
    vec![
        (
            "dark",
            Options {
                tier: bots_tui::style::look::Tier::C256,
                ..Options::default()
            },
        ),
        (
            "16-colour",
            Options {
                tier: bots_tui::style::look::Tier::C16,
                ..Options::default()
            },
        ),
        (
            "mono",
            Options {
                mono: true,
                ..Options::default()
            },
        ),
    ]
}

/// Opening a bot that already has a tab focuses that tab, and its page comes back with the
/// draft, the caret, the window and the composer mode it was left with.
#[test]
fn tabs_open_focuses_the_existing_tab_and_restores_its_page() {
    let mut state = world(120, 32);
    open_all(&mut state, &["digest"]);
    press(&mut state, Key::Enter);
    for c in "half a line".chars() {
        press(&mut state, Key::Char(c));
    }
    state.chat_view.scroll_from_bottom = 2;
    assert_eq!(state.chat_view.mode, ChatMode::Typing);
    open_or_focus(&mut state, "hello");
    assert_eq!(active(&state).as_deref(), Some("hello"));
    assert!(state.chat_view.draft.is_empty(), "a new tab starts empty");
    assert_eq!(state.chat_view.mode, ChatMode::Main);
    open_or_focus(&mut state, "digest");
    assert_eq!(order(&state), vec!["digest", "hello"], "no third tab");
    assert_eq!(active(&state).as_deref(), Some("digest"));
    assert_eq!(state.chat_view.draft, "half a line");
    assert_eq!(state.chat_view.caret, "half a line".chars().count());
    assert_eq!(state.chat_view.scroll_from_bottom, 2);
    assert_eq!(state.chat_view.mode, ChatMode::Typing);
}

/// A tab that comes back keeps the transcript it had, so its first frame needs no read, and a
/// read is still issued to bring it up to date.
#[test]
fn tabs_open_restores_the_transcript_without_waiting_for_a_read() {
    let mut state = world(120, 32);
    open_all(&mut state, &["hello"]);
    land(&mut state, Payload::Chat(chat_fixture()));
    let messages = state.chat.rows.messages.len();
    assert!(messages > 0);
    open_or_focus(&mut state, "digest");
    assert!(state.chat.rows.messages.is_empty());
    let effects = open_or_focus(&mut state, "hello");
    assert_eq!(state.chat.rows.messages.len(), messages);
    assert!(state.chat.last_ok_at.is_some());
    assert!(effects.iter().any(|effect| matches!(
        effect,
        Effect::Fetch {
            surface: Surface::Chat,
            ..
        }
    )));
}

/// A send that lands after its tab went to the background stays that bot's: the shown page is
/// not touched, and its tab reads its conversation again when it comes back.
#[test]
fn tabs_open_send_landing_after_its_tab_is_backgrounded() {
    let mut state = world(120, 32);
    open_all(&mut state, &["digest"]);
    state.chat_view.sending = Some(ChatSending {
        bot: bot("digest"),
        text: "ship it".to_string(),
        removed: 0,
        started_at: 0,
    });
    open_or_focus(&mut state, "hello");
    land(&mut state, Payload::Chat(chat_fixture()));
    let shown = state.chat.rows.clone();
    let effects = update(
        &mut state,
        Msg::ChatSent {
            bot: bot("digest"),
            conversation: None,
            text: "ship it".to_string(),
            outcome: Ok(ChatOk {
                code: 0,
                warning: None,
            }),
        },
    );
    assert_eq!(active(&state).as_deref(), Some("hello"));
    assert_eq!(state.chat.rows, shown, "the shown page took no turn");
    assert!(
        !effects.iter().any(|effect| matches!(
            effect,
            Effect::Fetch {
                surface: Surface::Chat,
                ..
            }
        )),
        "no read of the shown page for another bot's send"
    );
    let back = open_or_focus(&mut state, "digest");
    assert!(back.iter().any(|effect| matches!(
        effect,
        Effect::Fetch {
            surface: Surface::Chat,
            ..
        }
    )));
}

/// A refused send whose tab went to the background puts its line back in that tab's draft,
/// never in the shown one.
#[test]
fn tabs_open_refused_send_returns_to_its_own_tab() {
    let mut state = world(120, 32);
    open_all(&mut state, &["digest"]);
    state.chat_view.sending = Some(ChatSending {
        bot: bot("digest"),
        text: "ship it".to_string(),
        removed: 0,
        started_at: 0,
    });
    open_or_focus(&mut state, "hello");
    update(
        &mut state,
        Msg::ChatSent {
            bot: bot("digest"),
            conversation: None,
            text: "ship it".to_string(),
            outcome: Ok(ChatOk {
                code: 1,
                warning: None,
            }),
        },
    );
    assert!(state.chat_view.draft.is_empty(), "the shown draft stays");
    open_or_focus(&mut state, "digest");
    assert_eq!(state.chat_view.draft, "ship it");
}

/// A refused background send leaves the shown tab's recalled history index alone.
#[test]
fn tabs_background_refusal_keeps_the_shown_history_index() {
    let mut state = world(120, 32);
    open_all(&mut state, &["digest"]);
    state.chat_view.sending = Some(ChatSending {
        bot: bot("digest"),
        text: "ship it".to_string(),
        removed: 0,
        started_at: 0,
    });
    open_or_focus(&mut state, "hello");
    state.chat_view.history = vec!["older".to_string(), "newer".to_string()];
    state.chat_view.history_index = Some(0);
    state.chat_view.draft = "older".to_string();
    update(
        &mut state,
        Msg::ChatSent {
            bot: bot("digest"),
            conversation: None,
            text: "ship it".to_string(),
            outcome: Ok(ChatOk {
                code: 1,
                warning: None,
            }),
        },
    );
    assert_eq!(
        state.chat_view.history_index,
        Some(0),
        "a background refusal wiped the shown tab's recalled history line"
    );
}

/// The strip draws the state glyph, the name and the close mark of each tab with the
/// active tab reversed; a click on a tab shows it and a click on its close mark closes it, and
/// the rule under the strip takes no click.
#[test]
fn click_tab_activates_and_closes() {
    let mut state = world(120, 32);
    open_all(&mut state, &["digest", "hello", "nightly-report"]);
    let drawn = draw_frame(&state, 120, 32, Options::default());
    let y = strip_row(&drawn);
    let row = &drawn[y];
    let strip = row.split('\u{2502}').nth(1).unwrap_or(row);
    for label in [
        "? digest \u{d7}",
        "? hello \u{d7}",
        "\u{d7} nightly-report \u{d7}",
    ] {
        assert!(strip.contains(label), "{label:?} on {strip:?}");
    }
    assert!(
        !strip.contains("Needs you"),
        "a tab names no state word: {strip:?}"
    );
    let reversed = &reversed_cells(&state, 120, 32, &Options::default())[usize::from(y as u16)];
    let night = column_of(row, "nightly-report").expect("the tab draws");
    let hello = column_of(row, "hello").expect("the tab draws");
    assert!(reversed.contains(&night), "the active tab is reversed");
    assert!(!reversed.contains(&hello), "an inactive tab is not");
    let row_y = u16::try_from(y).expect("the row fits");
    update(
        &mut state,
        Msg::Click {
            column: hello,
            row: row_y,
        },
    );
    assert_eq!(active(&state).as_deref(), Some("hello"));
    let drawn = draw_frame(&state, 120, 32, Options::default());
    let row = &drawn[y];
    assert!(row.contains("? hello \u{d7}"), "{row:?}");
    let digest = column_of(row, "digest").expect("the tab draws");
    let close = digest + u16::try_from("digest ".len()).expect("fits");
    assert_eq!(row.chars().nth(usize::from(close)), Some(CLOSE));
    update(
        &mut state,
        Msg::Click {
            column: close,
            row: row_y,
        },
    );
    assert_eq!(order(&state), vec!["hello", "nightly-report"]);
    assert_eq!(active(&state).as_deref(), Some("hello"));
    // The rule under the strip is not a tab.
    let before = order(&state);
    let drawn = draw_frame(&state, 120, 32, Options::default());
    let rule_y = y + 1;
    if drawn[rule_y].contains('\u{2500}') {
        let hello = column_of(&drawn[y], "hello").expect("the tab draws");
        update(
            &mut state,
            Msg::Click {
                column: hello,
                row: u16::try_from(rule_y).expect("fits"),
            },
        );
    }
    assert_eq!(order(&state), before);
    assert_eq!(active(&state).as_deref(), Some("hello"));
}

/// On a titled frame the click hit-test uses the same titled strip width the draw does: the
/// close mark of a lone overlong tab closes it, and a two-tab strip that fills the width activates
/// the clicked name and closes the clicked close mark.
#[test]
fn click_tab_on_titled_frame_matches_the_drawn_strip() {
    for (cols, rows) in [(80u16, 24u16), (120, 32)] {
        let at = format!("{cols}x{rows}");
        let long = "o".repeat(160);
        let mut state = world(cols, rows);
        add_bot(&mut state, &long);
        open_or_focus(&mut state, &long);
        let drawn = draw_frame(&state, cols, rows, Options::default());
        let y = strip_row(&drawn);
        let close = column_of(&drawn[y], &CLOSE.to_string()).expect("the close mark draws");
        update(
            &mut state,
            Msg::Click {
                column: close,
                row: u16::try_from(y).expect("the row fits"),
            },
        );
        assert!(
            order(&state).is_empty(),
            "{at}: clicking the drawn close mark closes the lone tab"
        );
        assert_eq!(active(&state), None, "{at}");

        let mut probe = world(cols, rows);
        let pane_width = bots_tui::layout::pane::geometry(
            bots_tui::layout::frame::body_rect(&probe),
            probe.title_row(),
        )
        .width;
        let room = pane_width.saturating_sub(9);
        let first = "a".repeat(room / 2);
        let second = "b".repeat(room - room / 2);
        add_bot(&mut probe, &first);
        add_bot(&mut probe, &second);
        open_all(&mut probe, &[first.as_str(), second.as_str()]);
        let drawn = draw_frame(&probe, cols, rows, Options::default());
        let y = strip_row(&drawn);
        assert!(
            drawn[y].contains(&format!("{first} {CLOSE}")),
            "{at}: the first tab is not whole: {:?}",
            drawn[y]
        );
        assert!(
            drawn[y].contains(&format!("{second} {CLOSE}")),
            "{at}: the second tab is not whole: {:?}",
            drawn[y]
        );
        let row = u16::try_from(y).expect("the row fits");
        let name = column_of(&drawn[y], &first).expect("the first name draws");
        let mut state = probe.clone();
        update(&mut state, Msg::Click { column: name, row });
        assert_eq!(
            active(&state).as_deref(),
            Some(first.as_str()),
            "{at}: clicking the drawn name activates its tab"
        );
        let at_name = drawn[y].find(&second).expect("the second name draws");
        let after = &drawn[y][at_name + second.len()..];
        let close_at = at_name + second.len() + after.find(CLOSE).expect("the second close draws");
        let close = u16::try_from(drawn[y][..close_at].chars().count()).expect("fits");
        let mut state = probe;
        update(&mut state, Msg::Click { column: close, row });
        assert_eq!(
            order(&state),
            vec![first],
            "{at}: clicking the drawn close mark closes its tab"
        );
    }
}

/// Closing the last tab leaves the choose-a-bot page, neither leaving the screen nor opening the
/// closed bot again, even after the next status read.
#[test]
fn tabs_close_last_leaves_the_choose_a_bot_page() {
    let mut state = world(120, 32);
    open_all(&mut state, &["digest"]);
    close_tab(&mut state, &bot("digest"));
    assert!(order(&state).is_empty());
    assert_eq!(active(&state), None);
    state.status.generation += 1;
    let generation = state.status.generation;
    let effects = update(
        &mut state,
        Msg::Fetched {
            surface: Surface::Status,
            generation,
            outcome: Ok(Read {
                payload: Payload::Status(status_fixture()),
                warning: None,
            }),
        },
    );
    assert!(!effects
        .iter()
        .any(|effect| matches!(effect, Effect::Quit { .. })));
    assert_eq!(active(&state), None, "nothing reopened");
    let drawn = draw_frame(&state, 120, 32, Options::default()).join("\n");
    assert!(drawn.contains("No bot chosen"), "{drawn}");
}

/// Each age opens the line under its name, even under a cut alias, which keeps both its ends.
#[test]
fn narrow_panel_keeps_each_age_beside_its_name() {
    let mut state = world(80, 24);
    open_all(&mut state, &["archive"]);
    state
        .aliases
        .insert("hello".into(), "hello-with-a-long-name".into());
    let drawn = draw_frame(&state, 80, 24, Options::default());
    for (name, age) in [
        ("? hello-with-a-l…-name", "2m"),
        ("? digest", "9m"),
        ("× nightly-report", "4m"),
    ] {
        let panel = |row: &String| {
            row.split_once('│')
                .map_or(String::new(), |(panel, _)| panel.to_string())
        };
        assert!(
            drawn.windows(2).any(|rows| {
                panel(&rows[0]).trim_end().ends_with(name)
                    && panel(&rows[1]).starts_with(&format!("     {age}  "))
            }),
            "{name} {age}: {drawn:#?}"
        );
    }
    // A bot that is switched off is idle and says so, with no age of an old run.
    assert!(
        drawn.windows(2).any(|rows| {
            rows[0].contains("\u{25cb} archive") && rows[1].starts_with("     disabled ")
        }),
        "{drawn:#?}"
    );
}

/// The active and background bots both keep their panel subtitles, the
/// headings keep their counts, and each click lands on the row drawn there.
#[test]
fn panel_tab_active_row_keeps_its_subtitle() {
    let mut state = world(120, 32);
    open_all(&mut state, &["hello", "digest"]);
    let laid = entries(&state, 24);
    let digest = laid
        .iter()
        .position(|entry| *entry == Entry::Name("digest".to_string()))
        .expect("digest is listed");
    assert_eq!(
        laid.get(digest + 1),
        Some(&Entry::News("digest".to_string())),
        "the open bot keeps its second line"
    );
    let hello = laid
        .iter()
        .position(|entry| *entry == Entry::Name("hello".to_string()))
        .expect("hello is listed");
    assert_eq!(laid.get(hello + 1), Some(&Entry::News("hello".to_string())));
    assert!(laid
        .iter()
        .any(|entry| matches!(entry, Entry::Heading { count: 2, .. })));
    for (index, entry) in laid.iter().enumerate() {
        let expected = match entry {
            Entry::Name(id) | Entry::News(id) => Some(Hit::Bot(id.clone())),
            _ => hit_at(&state, 24, index),
        };
        assert_eq!(hit_at(&state, 24, index), expected, "row {index}");
    }
    let drawn = draw_frame(&state, 120, 32, Options::default());
    let digest_row = drawn
        .iter()
        .position(|row| row.contains("? digest") && !row.contains(CLOSE))
        .expect("the panel draws digest");
    assert!(
        drawn[digest_row + 1].contains("     9m  Which channel?"),
        "{:?}",
        drawn[digest_row + 1]
    );
    let hello_row = drawn
        .iter()
        .position(|row| row.contains("? hello") && !row.contains(CLOSE))
        .expect("the panel draws hello");
    assert!(
        drawn[hello_row + 1].contains("     2m  Ship the release?"),
        "{:?}",
        drawn[hello_row + 1]
    );
}

/// Only the top bar carries the waiting cue. The page omits state words, the
/// composer's bot label, a separate ask line or a Ctrl+N line; the page keeps one schedule line.
#[test]
fn deduped_chrome_at_every_size_and_tier() {
    for (cols, rows) in [(120u16, 32u16), (80, 24), (70, 16), (60, 14)] {
        for (tier, opts) in tiers() {
            let mut state = world(cols, rows);
            open_all(&mut state, &["hello"]);
            land(&mut state, Payload::Chat(chat_fixture()));
            land_show(&mut state, "hello");
            let drawn = draw_frame(&state, cols, rows, opts);
            let at = format!("{cols}x{rows} {tier}");
            assert!(drawn[0].contains("2 need you"), "{at}: {}", drawn[0]);
            assert!(!drawn[0].contains("working"), "{at}: {}", drawn[0]);
            for (index, row) in drawn.iter().enumerate() {
                let page = row.split('\u{2502}').nth(1).unwrap_or("");
                assert!(!row.contains("asks:"), "{at}: {row}");
                assert!(!row.contains("Alt+N"), "{at}: {row}");
                assert_eq!(row.contains("Ctrl+N"), index == 0, "{at}: {row}");
                assert!(!page.contains("Needs you \u{b7}"), "{at}: {row}");
                assert!(!page.contains("hello  Needs you"), "{at}: {row}");
                assert!(!row.contains("\u{2500} hello \u{2500}"), "{at}: {row}");
                assert_eq!(
                    row.contains("BOTS  4"),
                    index == if rows >= 24 { 2 } else { 1 },
                    "{at}: {row}"
                );
            }
            let schedules = drawn
                .iter()
                .filter(|row| row.contains("runs when you ask"))
                .count();
            assert!(schedules <= 1, "{at}: {schedules} schedule lines");
        }
    }
}

/// From 60 columns up the panel stands beside the page in every tier, at 59 the page stands alone,
/// and no size from the floor to a wide terminal panics, clips a word without its ellipsis or
/// overflows the strip; an overlong and a wide-character name draw the same way.
#[test]
fn tabs_size_sweep() {
    let overlong = "o".repeat(160);
    let wide = "\u{65e5}\u{672c}\u{8a9e}\u{306e}\u{9577}\u{3044}\u{540d}\u{524d}".repeat(24);
    for (cols, rows) in [
        (80u16, 24u16),
        (70, 16),
        (60, 14),
        (59, 14),
        (24, 8),
        (200, 60),
    ] {
        for (tier, opts) in tiers() {
            let at = format!("{cols}x{rows} {tier}");
            let mut state = world(cols, rows);
            open_all(&mut state, &["digest", "hello", "nightly-report"]);
            let drawn = draw_frame(&state, cols, rows, opts);
            assert_eq!(drawn.len(), usize::from(rows), "{at}");
            if cols >= 60 {
                assert!(state.sidebar(), "{at}: the panel stands beside the page");
            } else if cols == 59 {
                assert!(!state.sidebar(), "{at}: the page stands alone");
            }
            assert_strip_drawn(&state, &drawn, &["digest", "hello", "nightly-report"], &at);
            for (label, name) in [("overlong", &overlong), ("wide", &wide)] {
                let mut state = world(cols, rows);
                add_bot(&mut state, name);
                open_or_focus(&mut state, name);
                let drawn = draw_frame(&state, cols, rows, opts);
                assert_eq!(drawn.len(), usize::from(rows), "{at} {label}");
                assert_strip_drawn(&state, &drawn, &[name.as_str()], &format!("{at} {label}"));
            }
        }
    }
}

/// At 60 columns three tabs overflow: only whole tabs draw, the hidden ones are counted at the
/// strip's ends, the active tab stays in view, and Ctrl+Right reaches every hidden tab.
#[test]
fn tabs_layout_overflow_at_60_columns() {
    let mut state = world(60, 14);
    open_all(&mut state, &["digest", "hello", "nightly-report"]);
    open_or_focus(&mut state, "digest");
    let drawn = draw_frame(&state, 60, 14, Options::default());
    let y = strip_row(&drawn);
    let row = drawn[y].clone();
    assert!(row.contains("? digest \u{d7}"), "{row:?}");
    let marks = row.matches(CLOSE).count();
    assert!(marks < 3, "the three tabs cannot all fit: {row:?}");
    assert!(
        row.contains("\u{203a}"),
        "the hidden tabs are marked: {row:?}"
    );
    for name in ["hello", "nightly-report"] {
        if let Some(start) = row.find(name) {
            assert!(row[start + name.len()..].starts_with(" \u{d7}"), "{row:?}");
        }
    }
    for expected in ["hello", "nightly-report", "digest"] {
        press(&mut state, Key::CtrlRight);
        assert_eq!(active(&state).as_deref(), Some(expected));
        let drawn = draw_frame(&state, 60, 14, Options::default());
        let row = &drawn[strip_row(&drawn)];
        assert!(
            row.contains(&format!("{expected} \u{d7}")),
            "{expected} in view: {row:?}"
        );
    }
}

/// A board read that leaves a bot out closes its tab and gives the page to the right neighbour,
/// or the left one at the end; a failed read closes nothing; a restart opens no old tab.
#[test]
fn tabs_removed_when_a_board_read_leaves_the_bot_out() {
    let mut state = world(120, 32);
    open_all(&mut state, &["digest", "hello", "nightly-report"]);
    open_or_focus(&mut state, "hello");
    land(
        &mut state,
        Payload::Board(board(&["digest", "nightly-report", "archive"])),
    );
    assert_eq!(order(&state), vec!["digest", "nightly-report"]);
    assert_eq!(active(&state).as_deref(), Some("nightly-report"));
    land(&mut state, Payload::Board(board(&["digest", "archive"])));
    assert_eq!(order(&state), vec!["digest"]);
    assert_eq!(active(&state).as_deref(), Some("digest"));
    fail(&mut state, Surface::Board);
    assert_eq!(
        order(&state),
        vec!["digest"],
        "a failed read closes nothing"
    );
    // A bot that comes back does not bring its tab back.
    land(
        &mut state,
        Payload::Board(board(&["digest", "hello", "archive"])),
    );
    assert_eq!(order(&state), vec!["digest"]);
    // A restart starts with no tab and opens only the startup bot.
    let mut fresh = bots_tui::state::start_state(None);
    fresh.size = Size {
        cols: 120,
        rows: 32,
    };
    fresh.status.generation = 1;
    update(
        &mut fresh,
        Msg::Fetched {
            surface: Surface::Status,
            generation: 1,
            outcome: Ok(Read {
                payload: Payload::Status(status_fixture()),
                warning: None,
            }),
        },
    );
    assert_eq!(order(&fresh).len(), 1, "{:?}", order(&fresh));
}

/// The `b` key and its picker are gone; a first visit with several bots and no remembered one
/// opens no tab; the palette lists the open tab's named conversations and no entry per bot.
#[test]
fn b_key_removal_keeps_conversations_and_the_first_visit_ask() {
    let mut state = bots_tui::state::start_state(Some("/r/mine".to_string()));
    state.size = Size {
        cols: 120,
        rows: 32,
    };
    state.mouse = true;
    let mut payload = status_fixture();
    payload.checkout = serde_json::from_str(
        r#"{"identity": null, "bots": ["archive", "digest", "hello", "nightly-report"], "lastBot": null}"#,
    )
    .expect("the scope parses");
    state.status.generation = 1;
    update(
        &mut state,
        Msg::Fetched {
            surface: Surface::Status,
            generation: 1,
            outcome: Ok(Read {
                payload: Payload::Status(payload),
                warning: None,
            }),
        },
    );
    // With no bot remembered the list holds the keys on the bot that needs the operator most and
    // the page only previews it.
    let neediest = bots_tui::state::bots_by_attention(&state)
        .first()
        .map(|row| row.bot_id.clone());
    assert_eq!(active(&state), neediest, "a first visit previews one bot");
    assert_eq!(state.zone, bots_tui::state::Zone::Panel);
    assert!(state.tabs.open.is_empty(), "a preview opens no tab");
    press(&mut state, Key::Char('b'));
    assert!(state.tabs.open.is_empty(), "b opens nothing");
    let footer = draw_frame(&state, 120, 32, Options::default());
    assert!(!footer[31].contains(" b bot "), "{}", footer[31]);
    open_or_focus(&mut state, "hello");
    land(
        &mut state,
        Payload::Conversations(
            serde_json::from_str::<bots_tui::model::ConversationList>(include_str!(
                "../fixtures/payloads/chat-list.json"
            ))
            .expect("the list parses")
            .conversations,
        ),
    );
    press(&mut state, Key::Ctrl('p'));
    let menu = draw_frame(&state, 120, 32, Options::default()).join("\n");
    // The shown bot's page is open, so the menu offers to copy its chat.
    assert!(menu.contains("copy chat to the shell"), "{menu}");
    for other in ["open digest", "open archive", "open nightly-report"] {
        assert!(!menu.contains(other), "{other}: {menu}");
    }
    press(&mut state, Key::Esc);
    press(&mut state, Key::Char('?'));
    let help = draw_frame(&state, 120, 32, Options::default()).join("\n");
    assert!(!help.contains(" b bot "), "{help}");
    assert_eq!(order(&state), vec!["hello"]);
}

/// Lands `bot`'s `show` read from the fixture payload, so the page draws its schedule line.
fn land_show(state: &mut State, id: &str) {
    let payload: TimelinePayload =
        serde_json::from_str(include_str!("../fixtures/payloads/show-hello.json"))
            .expect("the show fixture parses");
    state.timelines.generation += 1;
    let generation = state.timelines.generation;
    update(
        state,
        Msg::Shown {
            bot: bot(id),
            generation,
            outcome: Ok(Read {
                payload: Payload::Timeline(payload),
                warning: None,
            }),
        },
    );
}

/// Walking the bots panel previews each bot without opening a tab for it, so the strip keeps the
/// open bots as they were, and the preview gains its tab once its page takes the keys.
#[test]
fn a_panel_walk_opens_no_tab_until_the_page_takes_the_keys() {
    let mut state = world(120, 32);
    open_all(&mut state, &["digest"]);
    state.zone = bots_tui::state::Zone::Panel;
    let open = |state: &State| -> Vec<String> {
        state.tabs.open.iter().map(|bot| bot.0.clone()).collect()
    };
    for _ in 0..2 {
        press(&mut state, Key::Down);
        assert_eq!(open(&state), vec!["digest"], "the walk opened a tab");
    }
    let previewed = active(&state).expect("the walk shows a bot");
    assert_ne!(previewed, "digest");
    press(&mut state, Key::Enter);
    assert_eq!(state.zone, bots_tui::state::Zone::Pane);
    assert_eq!(open(&state), vec!["digest".to_string(), previewed]);
}
