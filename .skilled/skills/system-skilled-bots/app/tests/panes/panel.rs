// ───────────────────────────────────────────────────────────────────
// MODULE: Bots Panel Tests
// ───────────────────────────────────────────────────────────────────

//! The bots list: every bot once on its own flat row in attention order, a glyph and a word for
//! each state at every tier, and a click that reads the rows the draw laid out.

use ratatui::backend::TestBackend;
use ratatui::buffer::Buffer;
use ratatui::style::{Color, Modifier};
use ratatui::Terminal;

use super::support::*;
use bots_tui::model::{ActivityGroup, ActivityRow, InboxItem, ItemState, RunState};
use bots_tui::state::{Effect, Msg, Payload, State, Zone};
use bots_tui::style::look::{Look, Tier};
use bots_tui::style::sheet::SHEET;
use bots_tui::update::update;
use bots_tui::Options;

/// The frame size every case reads the list at.
const SIZE: (u16, u16) = (140, 40);

/// The columns a case reads the bots list in: open, its rows span the whole width, from the
/// selection mark on the first column to the last.
const PANEL: std::ops::Range<usize> = 0..140;

/// The Activity tab at 140x40 with the status and inbox fixtures landed, the failed run of
/// nightly-report not looked at yet.
fn landed() -> State {
    let mut state = base(SIZE.0, SIZE.1);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    state
}

/// Draws the whole frame at one look and returns its cells.
fn cells(state: &State, opts: &Options) -> Buffer {
    let mut terminal =
        Terminal::new(TestBackend::new(SIZE.0, SIZE.1)).expect("the test terminal opens");
    terminal
        .draw(|frame| bots_tui::screens::draw(frame, state, opts))
        .expect("the frame draws");
    terminal.backend().buffer().clone()
}

/// The list's text on each frame row, read while the list is open in the input band.
fn panel_rows(buffer: &Buffer) -> Vec<String> {
    (0..SIZE.1)
        .map(|y| {
            PANEL
                .clone()
                .map(|x| buffer[(x as u16, y)].symbol())
                .collect::<String>()
        })
        .collect()
}

/// The row a bot's first list line stands on. The page stays in view above the list and may name
/// the bot too, so the look starts at the list's title.
fn name_row(rows: &[String], bot: &str) -> usize {
    let title = rows.iter().position(|row| row.starts_with("Bots ("));
    let from = title.unwrap_or(0);
    rows.iter()
        .skip(from)
        .position(|row| row.contains(&format!(" {bot}")))
        .map(|at| at + from)
        .unwrap_or_else(|| panic!("{bot} is not in the list: {rows:#?}"))
}

/// The start of a bot's name that every width keeps on its row: the whole name while it is
/// shorter than four characters, its first four characters otherwise.
fn name_start(name: &str) -> &str {
    match name.char_indices().nth(4) {
        Some((at, _)) => &name[..at],
        None => name,
    }
}

/// A bot whose last run failed and that holds an open question draws once, on one flat row that
/// carries its needs-you mark, the whole state words and the question as the detail beside them.
#[test]
fn panel_draws_a_failed_bot_that_asks_once_in_needs_you() {
    let mut state = landed();
    let mut items = inbox_fixture();
    items.push(InboxItem {
        id: bots_tui::ids::ItemId("i-nightly".to_string()),
        bot_id: "nightly-report".to_string(),
        state: ItemState::Open,
        question: "Retry the report?".to_string(),
        at: "2026-11-25T21:10:00.000Z".to_string(),
        ..InboxItem::default()
    });
    land(&mut state, Payload::Inbox(items));
    // The list is a layer over the page now, so it opens before its rows are read.
    bots_tui::state::open_list(&mut state);
    let rows = panel_rows(&cells(&state, &Options::default()));
    let drawn: Vec<&String> = rows
        .iter()
        .filter(|row| row.contains(" nightly-report"))
        .collect();
    assert_eq!(drawn.len(), 1, "the bot draws more than once: {rows:#?}");
    let at = name_row(&rows, "nightly-report");
    assert!(rows[at].contains("? nightly-report"), "{rows:#?}");
    assert!(rows[at].contains("Needs you"), "{rows:#?}");
    assert!(rows[at].contains("Retry the report?"), "{rows:#?}");
    assert!(
        !rows
            .iter()
            .any(|row| row.trim_start().starts_with("Failed")),
        "{rows:#?}"
    );
}

/// The runs of reverse-video cells that hold a letter or a digit, each as the text it draws. A
/// state glyph on its own chip is reversed too, so a run of no word does not count.
fn reversed_words(buffer: &Buffer, cols: u16, rows: u16) -> Vec<String> {
    let mut runs = Vec::new();
    for y in 0..rows {
        let mut run = String::new();
        for x in 0..=cols {
            let cell = (x < cols).then(|| &buffer[(x, y)]);
            match cell {
                Some(cell) if cell.modifier.contains(Modifier::REVERSED) => {
                    run.push_str(cell.symbol());
                }
                _ => {
                    if run.chars().any(char::is_alphanumeric) {
                        runs.push(run.trim().to_string());
                    }
                    run.clear();
                }
            }
        }
    }
    runs
}

/// At sixteen colours and in mono the picked bot's name still stands out in the list, by reverse
/// video alone. The page holds no reversed words now that the tab strip and the mode chip are
/// gone from a conversation.
#[test]
fn one_reverse_video_name_at_low_colour() {
    // With no conversation yet the page draws the bot's welcome heading, and with one its turns.
    let cases = [(140u16, 40u16), (80, 24), (60, 14)]
        .into_iter()
        .flat_map(|size| [(size, false), (size, true)]);
    for ((cols, rows), talked) in cases {
        for (tier, mono) in [(Tier::C16, false), (Tier::Rgb, true)] {
            let mut state = base(cols, rows);
            land(&mut state, Payload::Inbox(inbox_fixture()));
            if talked {
                land(&mut state, Payload::Chat(chat_fixture()));
            }
            let hello = bots_tui::ids::BotId("hello".to_string());
            state.chat_view.bot = Some(hello);
            let opts = Options {
                tier,
                mono,
                ..Options::default()
            };
            let draw = |state: &State| {
                let mut terminal =
                    Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
                terminal
                    .draw(|frame| bots_tui::screens::draw(frame, state, &opts))
                    .expect("the frame draws");
                terminal.backend().buffer().clone()
            };
            let shown = bots_tui::state::shown_bot(&state)
                .expect("the page shows a bot")
                .to_string();

            // On the page nothing is reversed: no tab strip and no mode chip any more.
            let words = reversed_words(&draw(&state), cols, rows);
            assert!(
                words.is_empty(),
                "{cols}x{rows} {tier:?} mono {mono}: the page reverses {words:?}"
            );

            // The list is a layer over the page now, so it opens before its rows are read.
            bots_tui::state::open_list(&mut state);
            let words = reversed_words(&draw(&state), cols, rows);
            assert_eq!(
                words.len(),
                1,
                "{cols}x{rows} {tier:?} mono {mono}: only the picked name reverses: {words:?}"
            );
            assert!(words[0].contains(&shown), "{words:?}");
        }
    }
}

/// Needs you and Failed each read by their own glyph and their own word at every tier, so a
/// reader who cannot tell orange from red still tells them apart, and the glyph takes its state's
/// ink wherever the tier draws colour. The age stands at the row's end and a waiting bot's
/// question reads as the detail on its own row.
#[test]
fn panel_glyph_and_word_name_each_state_at_every_tier() {
    let mut state = landed();
    // The failed run is one the operator has not looked at, and its bot holds no question.
    state
        .seen_runs
        .retain(|(bot, _)| bot.as_str() != "nightly-report");
    // The list is a layer over the page now, so it opens before its rows are read.
    bots_tui::state::open_list(&mut state);
    for (tier, mono) in [
        (Tier::Rgb, false),
        (Tier::C256, false),
        (Tier::C16, false),
        (Tier::Rgb, true),
    ] {
        let opts = Options {
            tier,
            mono,
            ..Options::default()
        };
        let buffer = cells(&state, &opts);
        let rows = panel_rows(&buffer);
        let look = Look::new(&SHEET, tier, mono, false);
        for (bot, glyph, word, age, role) in [
            (
                "hello",
                "?",
                "Needs you",
                "2m ago",
                look.role(|roles| roles.mark_needs_you),
            ),
            (
                "nightly-report",
                "\u{d7}",
                "Run failed",
                "4m ago",
                look.role(|roles| roles.mark_failed),
            ),
        ] {
            let at = name_row(&rows, bot);
            assert!(
                rows[at].trim_start().starts_with(&format!("{glyph} {bot}")),
                "{tier:?} mono {mono}: {:?}",
                rows[at]
            );
            assert!(
                rows[at].contains(word),
                "{tier:?} mono {mono}: {:?}",
                rows[at]
            );
            assert!(
                rows[at].trim_end().ends_with(age),
                "{tier:?} mono {mono}: {:?}",
                rows[at]
            );
            let x = PANEL.start
                + rows[at]
                    .chars()
                    .position(|c| c.to_string() == glyph)
                    .unwrap();
            let cell = &buffer[(x as u16, at as u16)];
            assert_eq!(
                cell.fg,
                role.fg.unwrap_or(Color::Reset),
                "{tier:?} mono {mono}: the {bot} glyph's ink"
            );
        }
        // A failed bot's row says why its run failed.
        let failed = &rows[name_row(&rows, "nightly-report")];
        assert!(
            failed.contains("Run failed") && failed.contains("error"),
            "{failed:?}"
        );
        // A waiting bot's question reads as the detail on its own row.
        let at = name_row(&rows, "hello");
        assert!(
            rows[at].contains("Ship the release?"),
            "{tier:?} mono {mono}: {:?}",
            rows[at]
        );
    }
    // The failed bot's own page with no conversation opens on the start header. The reason stands
    // in the list, so the page draws no line about that run.
    let mut state = base(SIZE.0, SIZE.1);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    let mut chat = chat_fixture();
    chat.messages.clear();
    chat.conversation_id = "nightly-report".to_string();
    state.chat_view.bot = Some(bots_tui::ids::BotId("nightly-report".to_string()));
    land(&mut state, Payload::Chat(chat));
    let rows = frame_rows(&state);
    let notice = " nightly-report has no conversation yet. Write a message to start one.";
    assert!(rows.iter().any(|row| row.trim_end() == notice), "{rows:#?}");
}

/// A click reads the rows the draw laid out: a click on a bot's line picks that bot, a second
/// click on the picked line shows the bot and closes the list over it, and the list opened again
/// stands the bot on the band.
#[test]
fn panel_click_reads_the_rows_the_draw_laid_out() {
    use bots_tui::keys::Key;

    let mut state = landed();
    // The Activity rows give each bot a row the pane can select when its line is clicked.
    land(&mut state, Payload::Activity(activity_fixture()));
    state.mouse = true;
    let colour = Options {
        tier: Tier::Rgb,
        ..Options::default()
    };
    // The list is a layer over the page now, so it opens before its rows are read.
    bots_tui::state::open_list(&mut state);
    let rows = panel_rows(&cells(&state, &colour));
    // The list always holds a pick, on the first bot while none was chosen, so a click moves the
    // pick only on a row the pick has left: one click stands it on hello first.
    let hello = name_row(&rows, "hello");
    let effects = update(
        &mut state,
        Msg::Click {
            column: 6,
            row: hello as u16,
        },
    );
    assert!(
        effects.is_empty(),
        "the click that moves the pick acted: {effects:?}"
    );
    assert_eq!(
        bots_tui::state::picked_bot(&state),
        Some("hello"),
        "the click picked no bot"
    );
    // A click on another bot's line only moves the pick: the page and the open list stay.
    let digest = name_row(&rows, "digest");
    let shown = state.chat_view.bot.clone();
    let effects = update(
        &mut state,
        Msg::Click {
            column: 6,
            row: digest as u16,
        },
    );
    assert!(effects.is_empty(), "the picking click acted: {effects:?}");
    assert_eq!(state.chat_view.bot, shown, "the picking click showed a bot");
    assert!(state.list_open, "the picking click closed the list");
    assert_eq!(
        bots_tui::state::picked_bot(&state),
        Some("digest"),
        "the click picked no bot"
    );
    // The second click on the picked line does what Enter does: it shows the bot and closes the
    // list over it, giving the page the keys back.
    update(
        &mut state,
        Msg::Click {
            column: 6,
            row: digest as u16,
        },
    );
    assert_eq!(bots_tui::state::shown_bot(&state), Some("digest"));
    assert!(!state.list_open);
    assert_eq!(state.zone, Zone::Pane);
    // Tab opens the list again and leaves the question card the click opened, so the layer holds
    // the keys and the picked bot stands on the band.
    press(&mut state, Key::Tab);
    let buffer = cells(&state, &colour);
    let rows = panel_rows(&buffer);
    let digest = name_row(&rows, "digest");
    // The picked row stands on the selection band where the tier draws one, and no other row does.
    let look = Look::new(&SHEET, Tier::Rgb, false, false);
    if let Some(fill) = look.fill(bots_tui::style::look::Surface::Selection) {
        assert!(
            (0..SIZE.0).any(|x| buffer[(x, digest as u16)].bg == fill),
            "the picked row stands on no band: {rows:#?}"
        );
        let other = name_row(&rows, "hello");
        assert!(
            (0..SIZE.0).all(|x| buffer[(x, other as u16)].bg != fill),
            "an unpicked row stands on the band: {rows:#?}"
        );
    }
    let mark = &buffer[(PANEL.start as u16, digest as u16)];
    assert_eq!(mark.symbol(), "\u{203a}");
    assert!(mark.modifier.contains(Modifier::BOLD));
    let name = PANEL.start + rows[digest].split_once("digest").unwrap().0.chars().count();
    assert_eq!(mark.fg, buffer[(name as u16, digest as u16)].fg);
    assert!(buffer[(name as u16, digest as u16)]
        .modifier
        .contains(Modifier::BOLD));

    // A click on a row the layer holds nothing under does nothing, whatever the hidden page would
    // hold there, and the wheel moves nothing either.
    let before = state.clone();
    for row in 0..usize::from(SIZE.1) {
        if bots_tui::screens::bot_panel::hit_at(&state, row as u16).is_some() {
            continue;
        }
        for column in 0..SIZE.0 {
            let effects = update(
                &mut state,
                Msg::Click {
                    column,
                    row: row as u16,
                },
            );
            assert_eq!(effects, Vec::new(), "a click at {column},{row}");
            assert_eq!(state, before, "a click at {column},{row}");
        }
    }
    update(&mut state, Msg::Wheel { up: true });
    assert_eq!(state, before, "the wheel");
}

/// A click on a bot's line in the list picks that bot, and a second click on the picked line makes
/// it the page's bot, closes the list over it and asks for its timeline, so the page always draws
/// the bot the list picked.
#[test]
fn panel_click_hands_the_bot_to_the_page() {
    let mut state = base(SIZE.0, SIZE.1);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    state.mouse = true;
    let colour = Options {
        tier: Tier::Rgb,
        ..Options::default()
    };
    // The list is a layer over the page now, so it opens before its rows are read.
    bots_tui::state::open_list(&mut state);
    let rows = panel_rows(&cells(&state, &colour));
    let row = name_row(&rows, "nightly-report");
    // The first click only picks the row: the page and the open list stay as they were.
    let shown = state.chat_view.bot.clone();
    let effects = update(
        &mut state,
        Msg::Click {
            column: 6,
            row: row as u16,
        },
    );
    assert!(effects.is_empty(), "the picking click acted: {effects:?}");
    assert_eq!(state.chat_view.bot, shown, "the picking click showed a bot");
    assert!(state.list_open, "the picking click closed the list");
    assert_eq!(
        bots_tui::state::picked_bot(&state),
        Some("nightly-report"),
        "the click picked no bot"
    );
    // The second click on the picked line does what Enter does.
    let effects = update(
        &mut state,
        Msg::Click {
            column: 6,
            row: row as u16,
        },
    );
    assert_eq!(
        state.chat_view.bot.as_ref().map(|bot| bot.0.as_str()),
        Some("nightly-report")
    );
    assert_eq!(bots_tui::state::shown_bot(&state), Some("nightly-report"));
    assert!(!state.list_open);
    assert_eq!(state.zone, Zone::Pane);
    assert!(
        effects.iter().any(|effect| matches!(
            effect,
            Effect::FetchShow { bot, .. } if bot.0 == "nightly-report"
        )),
        "{effects:?}"
    );
}

/// The rows of a whole frame at the state's size.
fn frame_rows(state: &State) -> Vec<String> {
    draw_frame(state, state.size.cols, state.size.rows, Options::default())
}

/// Whether a frame draws the bots list, whose title names the count of bots.
fn draws_list(rows: &[String]) -> bool {
    rows.iter().any(|row| row.starts_with("Bots ("))
}

/// Whether a frame draws the page, which keeps its empty input at every size here.
fn draws_page(rows: &[String]) -> bool {
    rows.iter().any(|row| row.trim_end() == " \u{276f}")
}

/// The page of a bot that asks nothing, with a conversation, both questions of the fixture waiting
/// at other bots.
fn talked(cols: u16, rows: u16) -> State {
    let mut state = base(cols, rows);
    let mut asked = inbox_fixture();
    for (item, bot) in asked.iter_mut().zip(["digest", "nightly-report"]) {
        item.bot_id = bot.to_string();
    }
    land(&mut state, Payload::Inbox(asked));
    let hello = bots_tui::ids::BotId("hello".to_string());
    state.tabs.open_tab(&hello);
    state.chat_view.bot = Some(hello);
    land(&mut state, Payload::Chat(chat_fixture()));
    state.mouse = true;
    state
}

/// Every width starts on the page, and the list is a layer over it at every width: Tab and Esc
/// open and close it, a click reaches only what is drawn, and a click on a bot's row closes the
/// list over that bot.
#[test]
fn below_sixty_columns_one_view_fills_the_body() {
    use bots_tui::keys::Key;

    for (cols, rows) in [(24u16, 24u16), (40, 14), (40, 24), (59, 24)] {
        let at = format!("{cols}x{rows}");
        let mut state = talked(cols, rows);
        let page = frame_rows(&state);
        assert!(draws_page(&page) && !draws_list(&page), "{at}: {page:#?}");
        // The way to the list stands in the footer, on the page's own last rows.
        assert!(
            page[usize::from(rows) - 2].contains("/bots"),
            "{at}: {page:#?}"
        );

        press(&mut state, Key::Tab);
        let list = frame_rows(&state);
        assert!(draws_list(&list) && !draws_page(&list), "{at}: {list:#?}");
        assert_eq!(state.zone, Zone::Panel, "{at}");

        // Every cell of the layer that holds no row of its own does nothing, whatever the hidden
        // page would hold there, and the wheel moves no hidden text.
        let before = state.clone();
        for row in 0..usize::from(rows) {
            if bots_tui::screens::bot_panel::hit_at(&state, row as u16).is_some() {
                continue;
            }
            for column in 0..cols {
                let effects = update(
                    &mut state,
                    Msg::Click {
                        column,
                        row: row as u16,
                    },
                );
                assert_eq!(effects, Vec::new(), "{at}: a click at {column},{row}");
                assert_eq!(state, before, "{at}: a click at {column},{row}");
            }
        }
        update(&mut state, Msg::Wheel { up: true });
        assert_eq!(state, before, "{at}: the wheel");
        // A click on a bot's row picks it, and a second click on the picked row closes the list
        // over that bot. The row is the drawn one that names the bot, which every width keeps.
        let digest = name_row(&list, "digest") as u16;
        update(
            &mut state,
            Msg::Click {
                column: 6,
                row: digest,
            },
        );
        assert_eq!(
            bots_tui::state::picked_bot(&state),
            Some("digest"),
            "{at}: the click picked no bot"
        );
        assert!(state.list_open, "{at}: the picking click closed the list");
        assert_eq!(
            bots_tui::state::shown_bot(&state),
            Some("hello"),
            "{at}: the picking click showed a bot"
        );
        update(
            &mut state,
            Msg::Click {
                column: 6,
                row: digest,
            },
        );
        assert_eq!(bots_tui::state::shown_bot(&state), Some("digest"), "{at}");
        assert!(!state.list_open, "{at}");
        assert!(!draws_list(&frame_rows(&state)), "{at}");

        // Enter closes the list over the bot it stands on, and Tab opens it again.
        let mut state = talked(cols, rows);
        press(&mut state, Key::Tab);
        // The list has drawn whole, so `Enter` means what the screen shows.
        state.footer_unseen = false;
        press(&mut state, Key::Enter);
        assert_eq!(state.zone, Zone::Pane, "{at}");
        assert!(!draws_list(&frame_rows(&state)), "{at}");
        press(&mut state, Key::Tab);
        assert!(draws_list(&frame_rows(&state)), "{at}");

        // On the page a click where the list had a bot picks no bot, and Esc opens the list.
        let mut state = talked(cols, rows);
        update(
            &mut state,
            Msg::Click {
                column: 6,
                row: digest,
            },
        );
        assert_eq!(bots_tui::state::shown_bot(&state), Some("hello"), "{at}");
        assert!(draws_page(&frame_rows(&state)), "{at}");
        press(&mut state, Key::Esc);
        assert!(draws_list(&frame_rows(&state)), "{at}: Esc opens the list");
        // A question card closes the list it opened over, Tab leaves it for the list, and Esc
        // gives it back.
        press(&mut state, Key::Alt('n'));
        assert!(state.overlay_view.on_card, "{at}: Alt+N opens a question");
        assert!(!draws_list(&frame_rows(&state)), "{at}");
        press(&mut state, Key::Tab);
        assert!(draws_list(&frame_rows(&state)), "{at}: Tab leaves it");
        press(&mut state, Key::Esc);
        assert!(state.overlay_view.on_card, "{at}: Esc gives the card back");
        assert!(!state.list_open, "{at}");
    }
}

/// A resize keeps the view that holds the keys at every width: the list stays open over the page,
/// the page at rest stays the page, and a half-written draft survives the list opening over it and
/// comes back unchanged on Esc.
#[test]
fn a_resize_across_sixty_keeps_the_view() {
    use bots_tui::keys::Key;

    let across = |state: &mut State, cols: u16| {
        update(state, Msg::Resize { cols, rows: 24 });
        frame_rows(state)
    };
    // The list is a layer at every width now, so a resize never swaps it for the page.
    let mut state = talked(59, 24);
    press(&mut state, Key::Tab);
    let wide = across(&mut state, 60);
    assert!(draws_list(&wide) && !draws_page(&wide), "{wide:#?}");
    assert_eq!(state.zone, Zone::Panel);
    let narrow = across(&mut state, 59);
    assert!(draws_list(&narrow) && !draws_page(&narrow), "{narrow:#?}");

    // The page at rest stays the page across the same resize.
    let mut state = talked(59, 24);
    let wide = across(&mut state, 60);
    assert!(draws_page(&wide) && !draws_list(&wide), "{wide:#?}");
    let narrow = across(&mut state, 59);
    assert!(draws_page(&narrow) && !draws_list(&narrow), "{narrow:#?}");

    // A draft half-written survives a resize, the list opening over it, and Esc closing it.
    let mut state = talked(60, 24);
    state.chat_view.mode = bots_tui::state::ChatMode::Typing;
    press(&mut state, Key::Char('h'));
    let narrow = across(&mut state, 40);
    assert!(!draws_list(&narrow), "{narrow:#?}");
    assert!(
        narrow.iter().any(|row| row.contains("\u{276f} h")),
        "{narrow:#?}"
    );
    press(&mut state, Key::Tab);
    assert!(draws_list(&frame_rows(&state)));
    press(&mut state, Key::Esc);
    assert!(!state.list_open);
    assert_eq!(state.chat_view.draft, "h");
    let back = frame_rows(&state);
    assert!(
        back.iter().any(|row| row.contains("\u{276f} h")),
        "{back:#?}"
    );
}

/// A failed questions read says its cause on the footer line of the page, clipped as the width
/// allows, and the open list still says the questions were not read, on the flag of the footer
/// row under it. The shortest layer still keeps its picked bot.
#[test]
fn a_failed_questions_read_says_its_cause_on_the_footer() {
    let failed = |cols: u16, rows: u16, cause: &str| {
        let mut state = base(cols, rows);
        state.chat_view.bot = Some(bots_tui::ids::BotId("hello".to_string()));
        land(&mut state, Payload::Chat(chat_fixture()));
        fail(&mut state, bots_tui::ids::Surface::Inbox);
        let line = format!("bots: inbox --json exited 1: {cause}");
        // The footer reads the last status line, and the list's rows read the inbox error.
        if let Some(status) = state.last_error.as_mut() {
            status.text = line.clone();
        }
        if let Some(error) = state.inbox.error.as_mut() {
            *error = line;
        }
        state
    };
    for (cols, rows, word) in [
        (80, 24, "× bots: inbox --json exited 1: index locked"),
        (59, 24, "× bots: inbox --json exited 1: index locked"),
        (40, 24, "× bots: inbox --json exited 1: index lo…"),
        (40, 11, "× bots: inbox --json exited 1: index lo…"),
        (24, 24, "× bots: inbox --json ex…"),
        (24, 8, "× bots: inbox --json ex…"),
    ] {
        let state = failed(cols, rows, "index locked");
        let drawn = draw_frame(&state, cols, rows, Options::default());
        assert_eq!(
            drawn[usize::from(rows) - 2].trim_end(),
            word,
            "{cols}x{rows}: {drawn:#?}"
        );
    }
    // An escape in the cause draws as a printable mark, and a long cause is cut with an ellipsis.
    let state = failed(
        80,
        24,
        "the state folder is a link \u{1b}[31mto another disk",
    );
    let drawn = draw_frame(&state, 80, 24, Options::default());
    assert_eq!(
        drawn[22].trim_end(),
        "× bots: inbox --json exited 1: the state folder is a link ?[31mto another disk"
    );
    let state = failed(40, 24, &"locked index ".repeat(20));
    let drawn = draw_frame(&state, 40, 24, Options::default());
    assert_eq!(
        drawn[22].trim_end(),
        "× bots: inbox --json exited 1: locked i…"
    );
    // With the list open the page footer gives way to the list, and the list still says the
    // questions were not read: the flag stands on the footer row under it at every size.
    for (cols, rows) in [(80, 24), (59, 24), (40, 24), (40, 11), (24, 8)] {
        let mut state = failed(cols, rows, "index locked");
        bots_tui::state::open_list(&mut state);
        let drawn = draw_frame(&state, cols, rows, Options::default());
        assert!(
            drawn.iter().any(|row| row.contains("Questions not read")),
            "{cols}x{rows}: {drawn:#?}"
        );
    }
    // The layer keeps its own key hint, and the failure mark does not leak into it.
    for (cols, rows) in [(80, 24), (59, 24), (40, 24)] {
        let mut state = failed(cols, rows, "index locked");
        bots_tui::state::open_list(&mut state);
        let drawn = draw_frame(&state, cols, rows, Options::default());
        let keys = drawn
            .iter()
            .find(|row| row.contains("Enter open"))
            .expect("the layer keeps its key hint");
        assert!(!keys.contains('×'), "{cols}x{rows}: {keys}");
    }
    // The shortest layer still keeps its picked bot, under the count of the rows above it, and
    // the picked row names the bot.
    let mut state = failed(24, 8, "index locked");
    bots_tui::state::open_list(&mut state);
    let picked = bots_tui::state::picked_bot(&state).expect("the list picks a bot");
    let name = bots_tui::state::bot_name(&state, picked);
    let drawn = draw_frame(&state, 24, 8, Options::default());
    assert!(
        drawn
            .iter()
            .any(|row| row.starts_with('\u{203a}') && row.contains(name_start(&name))),
        "{drawn:#?}"
    );
}

/// Another repository stands as one flat row after the bots that wait, on a phone too, and a quiet
/// bot with nothing to say takes one row that says no run yet.
#[test]
fn another_repository_is_listed_and_a_quiet_bot_takes_one_row() {
    for cols in [46, 140] {
        let mut state = base(cols, 40);
        land(&mut state, Payload::Inbox(inbox_fixture()));
        let checkout = state
            .status
            .rows
            .checkout
            .get_or_insert_with(Default::default);
        checkout.waiting_elsewhere = vec![
            bots_tui::model::WaitingElsewhere {
                identity: "acme/shop".to_string(),
                waiting: 1,
                checkout: None,
            },
            bots_tui::model::WaitingElsewhere {
                identity: "acme/quiet".to_string(),
                waiting: 0,
                checkout: None,
            },
        ];
        for row in &mut state.status.rows.rows {
            if row.bot_id == "archive" {
                row.last_run = None;
            }
        }
        // The list is a layer over the page now, so it opens before its rows are read.
        bots_tui::state::open_list(&mut state);
        let rows = draw_frame(&state, cols, 40, Options::default());
        let at = |text: &str| {
            rows.iter()
                .position(|row| row.contains(text))
                .unwrap_or_else(|| panic!("{text} at {cols}: {rows:#?}"))
        };
        // One flat row per stop, in attention order: the bots that wait, the other repository
        // after them, then the failed run and the quiet bot.
        let waiting = at(" digest");
        let elsewhere = at("? acme/shop");
        let failed = at("nightly-report");
        let quiet = at("\u{25cb} archive");
        assert!(
            waiting < elsewhere && elsewhere < failed && failed < quiet,
            "{cols}: {rows:#?}"
        );
        // The count of questions stands on the repository's own row.
        assert!(rows[elsewhere].contains("1 question"), "{rows:#?}");
        assert!(!rows.join("\n").contains("acme/quiet"), "{rows:#?}");
        assert!(rows[quiet].contains("No run yet"), "{rows:#?}");
        let below: String = rows[quiet + 1].chars().take(24).collect();
        assert_eq!(below.trim(), "", "{rows:#?}");
    }
}

/// The bots list shows the plain question a waiting bot asked, without the arguments line the
/// runtime wrote behind it, at a wide and a narrow size, through the real Alt+S key.
#[test]
fn the_list_shows_the_question_without_its_arguments() {
    use bots_tui::keys::Key;

    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let mut state = base(cols, rows);
        let mut items = inbox_fixture();
        items.push(InboxItem {
            id: bots_tui::ids::ItemId("i-args".to_string()),
            bot_id: "nightly-report".to_string(),
            state: ItemState::Open,
            question:
                "Delete the old build folders?\nArguments: {\"command\":\"rm -r dist/2025-*\"}"
                    .to_string(),
            at: "2026-11-25T21:10:00.000Z".to_string(),
            ..InboxItem::default()
        });
        land(&mut state, Payload::Inbox(items));

        // The real key opens the list.
        press(&mut state, Key::Alt('s'));
        assert!(
            state.list_open || state.zone == Zone::Panel,
            "Alt+S did not open the list at {cols}x{rows}"
        );

        let drawn = draw_frame(&state, cols, rows, Options::default());
        let text = drawn.join("\n");

        assert!(
            text.contains("Delete the old build folders?"),
            "the plain question is shown at {cols}x{rows}: {text}"
        );
        assert!(
            !text.contains("Arguments:"),
            "the arguments line stays off the list at {cols}x{rows}: {text}"
        );
        assert!(
            !text.contains("rm -r dist"),
            "the command stays off the list at {cols}x{rows}: {text}"
        );
    }
}

/// A bot at work shows how long it has worked, in words, on its own flat row; every bot stands
/// once with no group heading over them; and a search that matches no bot says so on its own line
/// and leaves no pick behind.
#[test]
fn a_working_bot_shows_its_time_and_a_search_without_a_match_says_so() {
    use bots_tui::keys::Key;

    let mut state = base(80, 24);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    // Archive is at work since 41 seconds before the fixture instant, on a read just landed.
    land(
        &mut state,
        Payload::Activity(vec![ActivityGroup {
            id: "working".to_string(),
            title: "Working".to_string(),
            rows: vec![ActivityRow {
                bot_id: "archive".to_string(),
                state: RunState::Working,
                at: "2026-11-25T21:13:23.000Z".to_string(),
                ..ActivityRow::default()
            }],
        }]),
    );
    bots_tui::state::open_list(&mut state);
    let drawn = draw_frame(&state, 80, 24, Options::default());
    let text = drawn.join("\n");
    // One flat row per bot, and no group heading over any of them.
    for bot in ["hello", "digest", "nightly-report", "archive"] {
        assert_eq!(
            text.matches(bot).count(),
            1,
            "{bot} stands more than once: {drawn:#?}"
        );
    }
    for heading in ["Needs you  2", "Failed  1", "Working  1", "Elsewhere"] {
        assert!(
            !text.contains(heading),
            "a group heading stands: {drawn:#?}"
        );
    }
    // The working row wears the reply's dot, the whole word and the time in words.
    let working = drawn
        .iter()
        .find(|row| row.contains(" archive"))
        .expect("archive is listed");
    assert!(
        working.contains('\u{25cf}') && working.contains("Working"),
        "{working:?}"
    );
    assert!(working.contains("for 41s"), "{working:?}");

    // A search that matches no bot says so on its own line and leaves no pick.
    for c in "zzz".chars() {
        press(&mut state, Key::Char(c));
    }
    let drawn = draw_frame(&state, 80, 24, Options::default());
    assert!(
        drawn.iter().any(|row| row.contains("Nothing matches zzz.")),
        "{drawn:#?}"
    );
    assert_eq!(
        bots_tui::state::picked_bot(&state),
        None,
        "the search that matches nothing left a pick: {drawn:#?}"
    );
}
