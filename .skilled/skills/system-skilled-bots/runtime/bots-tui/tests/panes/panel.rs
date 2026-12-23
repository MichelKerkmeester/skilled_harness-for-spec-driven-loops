// ───────────────────────────────────────────────────────────────────
// MODULE: Bots Panel Tests
// ───────────────────────────────────────────────────────────────────

//! The bots panel: every bot once under the heading of its most urgent group, a glyph and a word
//! for each state at every tier, and a click that reads the rows the draw laid out.

use ratatui::backend::TestBackend;
use ratatui::buffer::Buffer;
use ratatui::style::{Color, Modifier};
use ratatui::Terminal;

use super::support::*;
use bots_tui::model::{InboxItem, ItemState};
use bots_tui::state::{Effect, Group, Msg, Payload, State, Zone};
use bots_tui::style::look::{Look, Tier};
use bots_tui::style::sheet::SHEET;
use bots_tui::update::update;
use bots_tui::Options;

/// The frame size every case reads the panel at.
const SIZE: (u16, u16) = (140, 40);

/// The panel's own columns: from the body's edge, where the selection mark stands, up to its thin
/// rule.
const PANEL: std::ops::Range<usize> = 0..40;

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

/// The panel's text on each frame row.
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

/// The row a bot's first panel line stands on.
fn name_row(rows: &[String], bot: &str) -> usize {
    rows.iter()
        .position(|row| row.contains(&format!(" {bot}")))
        .unwrap_or_else(|| panic!("{bot} is not in the panel: {rows:#?}"))
}

/// A bot whose last run failed and that holds an open question draws once, under Needs you, and
/// the Failed group it would stand in alone draws no line for it.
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
    let rows = panel_rows(&cells(&state, &Options::default()));
    let drawn: Vec<&String> = rows
        .iter()
        .filter(|row| row.contains(" nightly-report"))
        .collect();
    assert_eq!(drawn.len(), 1, "the bot draws more than once: {rows:#?}");
    let at = name_row(&rows, "nightly-report");
    let heading = rows[..at]
        .iter()
        .rev()
        .find(|row| {
            let text = row.trim_start();
            !text.is_empty() && !row.starts_with("  ")
        })
        .expect("a heading stands above the bot");
    assert!(heading.trim_start().starts_with("NEEDS YOU"), "{rows:#?}");
    assert!(
        !rows
            .iter()
            .any(|row| row.trim_start().starts_with("FAILED")),
        "{rows:#?}"
    );
    assert!(rows[at + 1].contains("Retry the report?"), "{rows:#?}");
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

/// At sixteen colours and in mono both the picked name and the active tab stay reversed, and the
/// footer's mode chip takes reverse video where no band can draw.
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
            // The shown bot holds a tab, as any bot does once its page has taken the keys.
            state.tabs.open_tab(&hello);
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

            state.zone = Zone::Panel;
            let words = reversed_words(&draw(&state), cols, rows);
            assert_eq!(
                words.len(),
                3,
                "{cols}x{rows} {tier:?} mono {mono}: the panel's pick, the shown tab and the chip: {words:?}"
            );
            assert!(words.iter().any(|word| word.contains(&shown)), "{words:?}");
            assert!(words.iter().any(|word| word == "BOTS"), "{words:?}");

            state.zone = Zone::Pane;
            let words = reversed_words(&draw(&state), cols, rows);
            assert_eq!(
                words.len(),
                3,
                "{cols}x{rows} {tier:?} mono {mono}: the panel pick, the active tab and the chip reverse: {words:?}"
            );
            assert!(words[0].contains(&shown), "{words:?}");
            // The message box is not open yet, so the chip says the page is being read.
            assert!(words.iter().any(|word| word == "READ"), "{words:?}");
        }
    }
}

/// Needs you and Failed each read by their own glyph and their own word at every tier, so a
/// reader who cannot tell orange from red still tells them apart, and the glyph takes its state's
/// ink wherever the tier draws colour.
#[test]
fn panel_glyph_and_word_name_each_state_at_every_tier() {
    let mut state = landed();
    // The failed run is one the operator has not looked at, and its bot holds no question.
    state
        .seen_runs
        .retain(|(bot, _)| bot.as_str() != "nightly-report");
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
        for (bot, glyph, word, role) in [
            (
                "hello",
                "?",
                "2m  Ship the release?",
                look.role(|roles| roles.mark_needs_you),
            ),
            (
                "nightly-report",
                "\u{d7}",
                "4m  error",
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
                rows[at + 1].trim_start().starts_with(word),
                "{tier:?} mono {mono}: {:?}",
                rows[at + 1]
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
    }
}

/// A click reads the rows the draw laid out: a quiet heading folds and opens its group, a bot's
/// line shows that bot and hands the keys to the panel, which then stands the bot on the band.
/// The panel fits every row, so its quiet groups start open and the first click folds one.
#[test]
fn panel_click_reads_the_rows_the_draw_laid_out() {
    let mut state = landed();
    // The Activity rows give each bot a row the pane can select when its line is clicked.
    land(&mut state, Payload::Activity(activity_fixture()));
    state.mouse = true;
    let colour = Options {
        tier: Tier::Rgb,
        ..Options::default()
    };
    let rows = panel_rows(&cells(&state, &colour));
    let done = rows
        .iter()
        .position(|row| row.trim_start().starts_with("IDLE"))
        .expect("the Idle group draws open");
    update(
        &mut state,
        Msg::Click {
            column: 4,
            row: done as u16,
        },
    );
    assert!(state.panel_folded.contains(&Group::Idle));
    let rows = panel_rows(&cells(&state, &colour));
    assert!(
        rows.iter()
            .any(|row| row.trim_start().starts_with("\u{25b8} IDLE")),
        "{rows:#?}"
    );
    update(
        &mut state,
        Msg::Click {
            column: 4,
            row: done as u16,
        },
    );
    assert!(state.panel_open.contains(&Group::Idle));
    assert!(!state.panel_folded.contains(&Group::Idle));
    assert_eq!(state.zone, Zone::Panel);
    let rows = panel_rows(&cells(&state, &colour));
    assert!(
        rows.iter().any(|row| row.trim_start().starts_with("IDLE")),
        "{rows:#?}"
    );

    let digest = name_row(&rows, "digest");
    update(
        &mut state,
        Msg::Click {
            column: 6,
            row: digest as u16,
        },
    );
    assert_eq!(bots_tui::state::shown_bot(&state), Some("digest"));
    assert_eq!(state.zone, Zone::Panel);
    let buffer = cells(&state, &colour);
    let rows = panel_rows(&buffer);
    let digest = name_row(&rows, "digest");
    let band = Color::Rgb(0x2a, 0x27, 0x26);
    assert_eq!(buffer[(PANEL.start as u16 + 2, digest as u16)].bg, band);
    let mark = &buffer[(PANEL.start as u16, digest as u16)];
    assert_eq!(mark.symbol(), "❯");
    assert!(mark.modifier.contains(Modifier::BOLD));
    let name = PANEL.start + rows[digest].split_once("digest").unwrap().0.chars().count();
    assert_eq!(mark.fg, buffer[(name as u16, digest as u16)].fg);
    assert!(buffer[(name as u16, digest as u16)]
        .modifier
        .contains(Modifier::BOLD));

    // A click on the pane beside the panel hands the keys back, and the selection stays visible.
    update(&mut state, Msg::Click { column: 80, row: 5 });
    assert_eq!(state.zone, Zone::Pane);
    let buffer = cells(&state, &colour);
    assert_eq!(buffer[(PANEL.start as u16 + 2, digest as u16)].bg, band);
    assert_eq!(buffer[(PANEL.start as u16, digest as u16 + 1)].bg, band);
}

/// On the bot page a click on a bot's line in the panel makes it the page's bot and asks for its
/// timeline, so the page beside the panel always draws the bot the panel picked.
#[test]
fn panel_click_hands_the_bot_to_the_page() {
    let mut state = base(SIZE.0, SIZE.1);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    state.mouse = true;
    let colour = Options {
        tier: Tier::Rgb,
        ..Options::default()
    };
    let rows = panel_rows(&cells(&state, &colour));
    let row = name_row(&rows, "nightly-report");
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
    assert_eq!(state.zone, Zone::Panel);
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

/// Whether a frame draws the bots list, whose open groups name their bots.
fn draws_list(rows: &[String]) -> bool {
    rows.iter().any(|row| row.contains("NEEDS YOU  2"))
}

/// Whether a frame draws the page, which keeps its message box at every size here.
fn draws_page(rows: &[String]) -> bool {
    rows.iter()
        .any(|row| row.contains("\u{276f} Message hello"))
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

/// Under 60 columns the list or the page has the whole body: Tab, Enter and Esc change which one,
/// each names the other in the header line, and a click reaches only what is drawn.
#[test]
fn below_sixty_columns_one_view_fills_the_body() {
    use bots_tui::keys::Key;

    for (cols, rows) in [(24u16, 24u16), (40, 14), (40, 24), (59, 24)] {
        let at = format!("{cols}x{rows}");
        let mut state = talked(cols, rows);
        let page = frame_rows(&state);
        assert!(draws_page(&page) && !draws_list(&page), "{at}: {page:#?}");
        // The key to the other view stands in the footer and never in the header.
        assert!(!page[0].contains("Tab "), "{at}: {page:#?}");

        press(&mut state, Key::Tab);
        let list = frame_rows(&state);
        assert!(draws_list(&list) && !draws_page(&list), "{at}: {list:#?}");
        assert!(!list[0].contains("Tab "), "{at}: {list:#?}");
        // The list starts right under the header's rule, so no row repeats what the header says.
        assert!(list[2].contains("NEEDS YOU  2"), "{at}: {list:#?}");

        // Every cell of the list that names no bot and no quiet group does nothing, whatever the
        // hidden page would hold there, and the wheel moves no hidden text.
        let before = state.clone();
        for row in 1..rows - 1 {
            let line = list[usize::from(row)].trim_start_matches(['\u{276f}', ' ']);
            if !line.starts_with("NEEDS YOU") && !line.starts_with('\u{2500}') {
                continue;
            }
            for column in 0..cols {
                let effects = update(&mut state, Msg::Click { column, row });
                assert_eq!(effects, Vec::new(), "{at}: a click at {column},{row}");
                assert_eq!(state, before, "{at}: a click at {column},{row}");
            }
        }
        update(&mut state, Msg::Wheel { up: true });
        assert_eq!(state.chat_view, before.chat_view, "{at}: the wheel");
        // A click on a bot picks it and stays on the list.
        let digest = name_row(&list, "digest") as u16;
        update(
            &mut state,
            Msg::Click {
                column: 6,
                row: digest,
            },
        );
        assert_eq!(bots_tui::state::shown_bot(&state), Some("digest"), "{at}");
        assert!(draws_list(&frame_rows(&state)), "{at}");

        press(&mut state, Key::Enter);
        assert_eq!(state.zone, Zone::Pane, "{at}");
        assert!(!draws_list(&frame_rows(&state)), "{at}");

        // On the page a click where the list had a bot picks no bot.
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
        assert!(draws_list(&frame_rows(&state)), "{at}: Esc goes back");
        press(&mut state, Key::Alt('n'));
        assert!(state.overlay_view.on_card, "{at}: Alt+N opens a question");
        assert!(!draws_list(&frame_rows(&state)), "{at}");
        press(&mut state, Key::Tab);
        assert!(draws_list(&frame_rows(&state)), "{at}: Tab leaves it");
    }
}

/// A resize across 60 columns and back keeps the view that held the keys: the list, the page at
/// rest, or the message box, also when it took the keys from the bots panel.
#[test]
fn a_resize_across_sixty_keeps_the_view() {
    use bots_tui::keys::Key;

    let across = |state: &mut State, cols: u16| {
        update(state, Msg::Resize { cols, rows: 24 });
        frame_rows(state)
    };
    let mut state = talked(59, 24);
    press(&mut state, Key::Tab);
    let wide = across(&mut state, 60);
    assert!(draws_list(&wide) && !wide[0].contains("Tab "), "{wide:#?}");
    assert_eq!(state.zone, Zone::Panel);
    assert!(!draws_page(&across(&mut state, 59)));

    let mut state = talked(59, 24);
    assert!(draws_list(&across(&mut state, 60)));
    let narrow = across(&mut state, 59);
    assert!(draws_page(&narrow) && !draws_list(&narrow), "{narrow:#?}");

    // The message box can take the keys while the bots panel is the zone, and then it is what a
    // narrow window must show.
    let mut state = talked(60, 24);
    state.zone = Zone::Panel;
    state.chat_view.mode = bots_tui::state::ChatMode::Typing;
    press(&mut state, Key::Char('h'));
    let narrow = across(&mut state, 40);
    assert!(!draws_list(&narrow), "{narrow:#?}");
    assert!(narrow.iter().any(|row| row.contains("\u{276f} h")));
    press(&mut state, Key::Tab);
    assert!(draws_list(&frame_rows(&state)));
}

/// Where the list stands alone the cause of a failed questions read has rows of its own under it,
/// and the status bar keeps its keys. The shortest list keeps its bots and the status bar says it.
#[test]
fn a_failed_questions_read_says_its_cause_under_the_narrow_list() {
    let failed = |cols: u16, rows: u16, cause: &str| {
        let mut state = base(cols, rows);
        fail(&mut state, bots_tui::ids::Surface::Inbox);
        if let Some(line) = state.inbox.error.as_mut() {
            *line = format!("bots: inbox --json exited 1: {cause}");
        }
        state.zone = Zone::Panel;
        draw_frame(&state, cols, rows, Options::default())
    };
    for (cols, rows) in [(24, 24), (40, 11), (40, 24), (59, 24)] {
        let drawn = failed(cols, rows, "index locked");
        let foot = drawn[usize::from(rows) - 3].trim_end();
        assert_eq!(foot, " \u{d7} index locked", "{cols}x{rows}: {drawn:#?}");
        let keys = drawn.last().expect("a frame has rows");
        assert!(keys.contains("Enter Open"), "{cols}x{rows}: {keys}");
        assert!(!keys.contains('\u{d7}'), "{cols}x{rows}: {keys}");
        assert!(drawn[0].contains("Questions not read"), "{cols}x{rows}");
    }
    let drawn = failed(
        40,
        24,
        "the state folder is a link \u{1b}[31mto another disk",
    );
    assert_eq!(
        drawn[20].trim_end(),
        " \u{d7} the state folder is a link ?[31mto"
    );
    assert_eq!(drawn[21].trim_end(), "   another disk");
    let drawn = failed(40, 24, &"locked index ".repeat(20));
    assert!(drawn[21].contains('\u{2026}'), "{drawn:#?}");
    let drawn = failed(24, 8, "index locked");
    assert!(!drawn.join("\n").contains("index locked"), "{drawn:#?}");
}

/// Another repository has its own group right after the bots that need you, on a phone too, and
/// a quiet bot with nothing to say takes one row.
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
        state.zone = Zone::Panel;
        let rows = draw_frame(&state, cols, 40, Options::default());
        let at = |text: &str| {
            rows.iter()
                .position(|row| row.contains(text))
                .unwrap_or_else(|| panic!("{text} at {cols}: {rows:#?}"))
        };
        assert!(at("NEEDS YOU  2") < at("ELSEWHERE  1"));
        assert!(at("ELSEWHERE  1") < at("FAILED  1"));
        assert_eq!(at("? acme/shop"), at("ELSEWHERE  1") + 1);
        assert_eq!(at("1 question"), at("? acme/shop") + 1);
        assert!(!rows.join("\n").contains("acme/quiet"), "{rows:#?}");
        let below: String = rows[at("\u{25cb} archive") + 1].chars().take(24).collect();
        assert_eq!(below.trim(), "", "{rows:#?}");
    }
}
