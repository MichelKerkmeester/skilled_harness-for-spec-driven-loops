// ───────────────────────────────────────────────────────────────────
// MODULE: Bot Tabs
// ───────────────────────────────────────────────────────────────────

//! The bots open as tabs above the page on the views that keep the old frame: opening, focusing,
//! switching back to a page as it was left, closing, a bot that leaves the board. A conversation
//! draws no tab strip: the bots list layer and the slash commands reach the other bots, so the
//! layer's rows are what these sizes and names draw at.

use bots_tui::components::tab_strip::TabHit;
use bots_tui::ids::{BotId, Surface};
use bots_tui::keys::Key;
use bots_tui::model::{BoardRow, StatusRow, TimelinePayload};
use bots_tui::screens::bot_panel::{hit_at, Hit};
use bots_tui::state::{
    tab_order, ChatMode, ChatOk, ChatSending, Effect, Group, Msg, Payload, Read, Size, State,
};
use bots_tui::style::look::{Look, Tier};
use bots_tui::style::sheet::SHEET;
use bots_tui::update::tabs::{close_tab, open_or_focus};
use bots_tui::update::update;
use bots_tui::Options;
use ratatui::backend::TestBackend;
use ratatui::style::Modifier;
use ratatui::Terminal;
use unicode_width::{UnicodeWidthChar, UnicodeWidthStr};

use super::support::*;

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

/// Adds a status row naming one bot the test opens.
fn add_bot(state: &mut State, id: &str) {
    state.status.rows.rows.push(StatusRow {
        kind: "bot".to_string(),
        bot_id: id.to_string(),
        ..StatusRow::default()
    });
}

/// The frame with the bots list open over the page, opened by its own key.
fn list_at(state: &State, cols: u16, rows: u16, opts: Options) -> Vec<String> {
    let mut state = state.clone();
    press(&mut state, Key::Alt('s'));
    draw_frame(&state, cols, rows, opts)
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

/// The close mark each tab ends on.
const CLOSE: char = '\u{d7}';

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

/// The tab strip's hit at one drawn cell, read as the click handler reads it: the plain look at
/// the frame's own title row, over the body rectangle.
fn strip_hit(state: &State, column: u16, row: usize) -> Option<TabHit> {
    let look = Look::new(&SHEET, Tier::C16, false, false).titled(state.title_row());
    let area = bots_tui::layout::frame::body_rect(state);
    let row = u16::try_from(row).expect("the row fits");
    bots_tui::screens::bot_page::strip_at(state, &look, area, column, row)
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

/// Each bot's age stands on the same row as its name in the list layer, at the row's right edge,
/// and a bot that is switched off is idle and says so.
#[test]
fn narrow_panel_keeps_each_age_beside_its_name() {
    let mut state = world(80, 24);
    open_all(&mut state, &["archive"]);
    state
        .aliases
        .insert("hello".into(), "hello-with-a-long-name".into());
    let drawn = list_at(&state, 80, 24, Options::default());
    for (name, age) in [
        ("hello-with-a-long-name", "2m"),
        ("digest", "9m"),
        ("nightly-report", "4m"),
        ("archive", "1h"),
    ] {
        let row = drawn
            .iter()
            .find(|row| row.contains(&format!(" {name}")))
            .unwrap_or_else(|| panic!("{name} is not listed: {drawn:#?}"));
        assert!(
            row.trim_end().ends_with(age),
            "{name} keeps no age beside its name: {row:?}"
        );
    }
    // A bot that is switched off reads idle in the layer, the group's own word beside its mark.
    let row = drawn
        .iter()
        .find(|row| row.contains(" archive"))
        .expect("archive is listed");
    assert!(
        row.contains("\u{25cb}") && row.contains("Idle"),
        "a switched-off bot does not read idle: {row:?}"
    );
}

/// The picked and the background bots both keep their question rows under their own row in the
/// list layer, the headings keep their counts, and each click lands on the row drawn there.
#[test]
fn panel_tab_active_row_keeps_its_subtitle() {
    let mut state = world(120, 32);
    open_all(&mut state, &["hello", "digest"]);
    let mut open = state.clone();
    press(&mut open, Key::Alt('s'));
    let drawn = draw_frame(&open, 120, 32, Options::default());
    let digest_row = drawn
        .iter()
        .position(|row| row.contains(" digest"))
        .expect("the layer lists digest");
    assert!(
        drawn[digest_row + 1].contains("Which channel?"),
        "{:?}",
        drawn[digest_row + 1]
    );
    let hello_row = drawn
        .iter()
        .position(|row| row.contains(" hello"))
        .expect("the layer lists hello");
    assert!(
        drawn[hello_row + 1].contains("Ship the release?"),
        "{:?}",
        drawn[hello_row + 1]
    );
    assert!(
        drawn.iter().any(|row| row.contains("NEEDS YOU  2")),
        "the headings keep their counts: {drawn:#?}"
    );
    // Each row's click hit names what the row draws: a bot's row means that bot, a question row
    // means the bot it stands under, a folded quiet heading means its group, and any other row
    // means nothing.
    for (index, row) in drawn.iter().enumerate() {
        let hit = hit_at(&open, 32, index);
        let named = ["digest", "hello", "nightly-report", "archive"]
            .into_iter()
            .find(|bot| row.contains(&format!(" {bot}")));
        match (named, hit) {
            (Some(bot), Some(Hit::Bot(id))) => assert_eq!(id, bot, "row {index}: {row:?}"),
            (Some(bot), other) => panic!("row {index} names {bot} but hits {other:?}: {row:?}"),
            (None, Some(Hit::Bot(id))) => assert!(
                row.starts_with("    "),
                "row {index} hits {id} but draws neither a name nor a question row: {row:?}"
            ),
            (None, Some(Hit::Group(group, _))) => {
                // Only a quiet group's heading takes a click, to fold the group or open it again.
                let words = match group {
                    Group::Scheduled => "SCHEDULED",
                    Group::Done => "DONE",
                    Group::Idle => "IDLE",
                    other => panic!("row {index} hits the non-quiet group {other:?}: {row:?}"),
                };
                assert!(
                    row.contains(words),
                    "row {index} hits {group:?} but draws no heading: {row:?}"
                );
            }
            (None, Some(Hit::Elsewhere(_))) => {}
            (None, None) => {}
        }
    }
}

/// The strip still draws on the one view that keeps the page's own rows under a docked panel:
/// each tab with its state glyph, its name and its close mark, the active tab reversed, and no
/// state word beside a name. The panel holds the keys on that view, so a click on a drawn name or
/// close mark takes no tab action, and the rule under the strip takes none either.
#[test]
fn click_tab_activates_and_closes() {
    let (cols, rows) = (120u16, 150u16);
    let mut state = world(cols, rows);
    open_all(&mut state, &["digest", "hello", "nightly-report"]);
    state.help = Some(bots_tui::state::Help::default());
    let drawn = draw_frame(&state, cols, rows, Options::default());
    let y = strip_row(&drawn);
    let row = &drawn[y];
    for label in [
        "? digest \u{d7}",
        "? hello \u{d7}",
        "\u{d7} nightly-report \u{d7}",
    ] {
        assert!(row.contains(label), "{label:?} on {row:?}");
    }
    assert!(
        !row.contains("Needs you"),
        "a tab names no state word: {row:?}"
    );
    let reversed = &reversed_cells(&state, cols, rows, &Options::default())[y];
    let night = column_of(row, "nightly-report").expect("the tab draws");
    let hello = column_of(row, "hello").expect("the tab draws");
    assert!(reversed.contains(&night), "the active tab is reversed");
    assert!(!reversed.contains(&hello), "an inactive tab is not");
    // The help panel holds the keys, so the drawn strip takes no click.
    let row_y = u16::try_from(y).expect("the row fits");
    let before = order(&state);
    update(
        &mut state,
        Msg::Click {
            column: hello,
            row: row_y,
        },
    );
    assert_eq!(
        order(&state),
        before,
        "a click on a drawn name moves no tab"
    );
    assert_eq!(active(&state).as_deref(), Some("nightly-report"));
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
    assert_eq!(
        order(&state),
        before,
        "a click on a drawn close mark closes nothing"
    );
    assert_eq!(active(&state).as_deref(), Some("nightly-report"));
    // The rule under the strip is not a tab either.
    update(
        &mut state,
        Msg::Click {
            column: hello,
            row: row_y + 1,
        },
    );
    assert_eq!(order(&state), before);
    assert_eq!(active(&state).as_deref(), Some("nightly-report"));
}

/// On a titled frame the strip's hit test reads the same width the draw does, on the one view
/// that still draws the strip under a docked panel: the close mark of a lone overlong tab hits
/// close, and a two-tab strip that fills the width hits the drawn name and the drawn close mark.
/// The panel holds the keys there, so the clicks themselves take no tab action.
#[test]
fn click_tab_on_titled_frame_matches_the_drawn_strip() {
    for (cols, rows) in [(80u16, 160u16), (120, 150)] {
        let at = format!("{cols}x{rows}");
        let long = "o".repeat(160);
        let mut state = world(cols, rows);
        add_bot(&mut state, &long);
        open_or_focus(&mut state, &long);
        state.help = Some(bots_tui::state::Help::default());
        let drawn = draw_frame(&state, cols, rows, Options::default());
        let y = strip_row(&drawn);
        let close = column_of(&drawn[y], &CLOSE.to_string()).expect("the close mark draws");
        assert_eq!(
            strip_hit(&state, close, y),
            Some(TabHit::Close(bot(&long))),
            "{at}: the drawn close mark hits close"
        );
        update(
            &mut state,
            Msg::Click {
                column: close,
                row: u16::try_from(y).expect("the row fits"),
            },
        );
        assert_eq!(
            order(&state),
            vec![long.clone()],
            "{at}: the panel keeps the keys, so the click closes nothing"
        );
        assert_eq!(active(&state).as_deref(), Some(long.as_str()), "{at}");

        // The width the page keeps on this view: the body less its margins, which is the width
        // the strip lays out in while the panel is docked under the page.
        let mut measure = world(cols, rows);
        measure.help = Some(bots_tui::state::Help::default());
        let pane_width = bots_tui::layout::pane::geometry(
            bots_tui::layout::frame::body_rect(&measure),
            measure.title_row(),
        )
        .width;
        let room = pane_width.saturating_sub(9);
        let first = "a".repeat(room / 2);
        let second = "b".repeat(room - room / 2);
        let mut probe = world(cols, rows);
        add_bot(&mut probe, &first);
        add_bot(&mut probe, &second);
        open_all(&mut probe, &[first.as_str(), second.as_str()]);
        probe.help = Some(bots_tui::state::Help::default());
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
        let name = column_of(&drawn[y], &first).expect("the first name draws");
        assert_eq!(
            strip_hit(&probe, name, y),
            Some(TabHit::Show(bot(&first))),
            "{at}: the drawn name hits show"
        );
        let at_name = drawn[y].find(&second).expect("the second name draws");
        let after = &drawn[y][at_name + second.len()..];
        let close_at = at_name + second.len() + after.find(CLOSE).expect("the second close draws");
        let close = u16::try_from(drawn[y][..close_at].chars().count()).expect("fits");
        assert_eq!(
            strip_hit(&probe, close, y),
            Some(TabHit::Close(bot(&second))),
            "{at}: the drawn close mark hits close"
        );
        let row = u16::try_from(y).expect("the row fits");
        let mut state = probe;
        update(&mut state, Msg::Click { column: name, row });
        assert_eq!(
            active(&state).as_deref(),
            Some(second.as_str()),
            "{at}: the panel keeps the keys, so the click shows nothing"
        );
        update(&mut state, Msg::Click { column: close, row });
        assert_eq!(
            order(&state),
            vec![first.clone(), second.clone()],
            "{at}: the panel keeps the keys, so the click closes nothing"
        );
    }
}

/// At 60 columns, on the one view that still draws the strip under a docked panel, the open tabs
/// overflow: only whole tabs draw, the hidden one is counted at the strip's end, the active tab
/// stays in view, and every drawn tab keeps its close mark after its name. The panel holds the
/// keys there, so Ctrl+Right moves no tab on this view.
#[test]
fn tabs_layout_overflow_at_60_columns() {
    let (cols, rows) = (60u16, 300u16);
    let long = "o".repeat(40);
    let mut state = world(cols, rows);
    add_bot(&mut state, &long);
    open_all(
        &mut state,
        &["digest", "hello", "nightly-report", long.as_str()],
    );
    open_or_focus(&mut state, "digest");
    state.help = Some(bots_tui::state::Help::default());
    let drawn = draw_frame(&state, cols, rows, Options::default());
    let y = strip_row(&drawn);
    let row = drawn[y].clone();
    assert!(row.contains("? digest \u{d7}"), "{row:?}");
    // The four tabs cannot all fit: the long one is hidden behind the count at the strip's end.
    assert!(
        !row.contains(long.as_str()),
        "a hidden tab draws no name: {row:?}"
    );
    assert!(
        row.contains('\u{203a}'),
        "the hidden tabs are marked: {row:?}"
    );
    for name in ["hello", "nightly-report", long.as_str()] {
        if let Some(start) = row.find(name) {
            assert!(row[start + name.len()..].starts_with(" \u{d7}"), "{row:?}");
        }
    }
    assert_strip_drawn(
        &state,
        &drawn,
        &["digest", "hello", "nightly-report", long.as_str()],
        "60x300",
    );
    // The panel holds the keys, so the tab key moves nothing and the active tab stays in view.
    let before = active(&state);
    press(&mut state, Key::CtrlRight);
    assert_eq!(active(&state), before, "the panel keeps the keys");
    let drawn = draw_frame(&state, cols, rows, Options::default());
    let y = strip_row(&drawn);
    assert!(
        drawn[y].contains("? digest \u{d7}"),
        "the active tab stays in view: {:?}",
        drawn[y]
    );
}

/// A conversation carries no duplicated chrome at any size or tier: no list title, no tab strip,
/// no state words beside a bot's name and no key legend, and the waiting cue stands once, in the
/// foot.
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
            let text = drawn.join("\n");
            assert!(!text.contains("BOTS  4"), "{at}: {text}");
            assert!(!text.contains("Bots \u{b7}"), "{at}: {text}");
            for row in &drawn {
                assert!(!row.contains("asks:"), "{at}: {row}");
                assert!(!row.contains("Alt+N"), "{at}: {row}");
                assert!(!row.contains("Ctrl+N"), "{at}: {row}");
                assert!(!row.contains("Needs you \u{b7}"), "{at}: {row}");
                assert!(!row.contains("hello  Needs you"), "{at}: {row}");
                assert!(!row.contains("\u{2500} hello \u{2500}"), "{at}: {row}");
            }
            // The schedule line of a bot stands at most once, in the words the line prints today.
            let schedules = drawn
                .iter()
                .filter(|row| row.contains("every day at 09:00"))
                .count();
            assert!(schedules <= 1, "{at}: {schedules} schedule lines");
            // The waiting cue stands once, on the foot's first line, with the way to the list.
            let cue = drawn.iter().filter(|row| row.contains("needs you")).count();
            assert_eq!(cue, 1, "{at}: {text}");
            assert!(
                drawn[usize::from(rows) - 2].contains("/bots"),
                "{at}: {}",
                drawn[usize::from(rows) - 2]
            );
        }
    }
}

/// Ctrl+Right reaches every open tab in turn, whatever width the terminal draws at.
#[test]
fn ctrl_right_reaches_every_open_tab() {
    let mut state = world(60, 14);
    open_all(&mut state, &["digest", "hello", "nightly-report"]);
    open_or_focus(&mut state, "digest");
    for expected in ["hello", "nightly-report", "digest"] {
        press(&mut state, Key::CtrlRight);
        assert_eq!(active(&state).as_deref(), Some(expected));
    }
}

/// From the floor to a wide terminal, in every tier, the page and the open list layer draw
/// without a panic, and an overlong or a wide-character name is cut with the ellipsis rather
/// than past the frame.
#[test]
fn list_layer_size_sweep() {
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
            let drawn = list_at(&state, cols, rows, opts);
            assert_eq!(drawn.len(), usize::from(rows), "{at}");
            for (label, name) in [("overlong", &overlong), ("wide", &wide)] {
                let mut state = world(cols, rows);
                add_bot(&mut state, name);
                let drawn = list_at(&state, cols, rows, opts);
                assert_eq!(drawn.len(), usize::from(rows), "{at} {label}");
                // A name too long for its row is cut with the ellipsis at the frame's edge; a row
                // below the fold waits behind the scroll cue the list counts at its foot. A wide
                // character fills two cells, so the rows are read with their spaces squashed out.
                let head: String = name.chars().take(6).collect();
                let squashed = |row: &String| row.chars().filter(|c| *c != ' ').collect::<String>();
                match drawn.iter().find(|row| squashed(row).contains(&head)) {
                    Some(row) if !squashed(row).contains(name.as_str()) => assert!(
                        row.contains('\u{2026}') || row.contains("..."),
                        "{at} {label}: a long name is cut without its ellipsis: {row:?}"
                    ),
                    Some(_) => {}
                    None => assert!(
                        drawn.iter().any(|row| row.contains("more")),
                        "{at} {label}: no row is cut and no scroll cue is drawn: {drawn:#?}"
                    ),
                }
            }
        }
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
/// starts on the page with the bot the rules pick first shown in its own tab and the list closed;
/// the palette lists the open tab's named conversations and no entry per bot.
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
    // A first visit starts on the page: the bot the rules pick first is shown in its own tab, and
    // the list stays closed, one key away.
    let neediest = bots_tui::state::bots_by_attention(&state)
        .first()
        .map(|row| row.bot_id.clone())
        .expect("the status read lists a bot");
    assert_eq!(
        active(&state).as_deref(),
        Some(neediest.as_str()),
        "a first visit shows one bot"
    );
    assert_eq!(state.zone, bots_tui::state::Zone::Pane);
    assert!(!state.list_open, "a first visit opens no list");
    assert_eq!(
        order(&state),
        vec![neediest.clone()],
        "a first visit opens only the shown bot's tab"
    );
    press(&mut state, Key::Char('b'));
    assert!(!state.list_open, "b opens no list");
    assert_eq!(
        state.zone,
        bots_tui::state::Zone::Pane,
        "b leaves the keys on the page"
    );
    let frame = draw_frame(&state, 120, 32, Options::default()).join("\n");
    assert!(!frame.contains(" b bot "), "{frame}");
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
    assert_eq!(order(&state), vec![neediest, "hello".to_string()]);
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
