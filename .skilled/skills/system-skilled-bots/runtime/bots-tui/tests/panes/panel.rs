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
            state.page_expanded = false;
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
            assert!(words.iter().any(|word| word == "WRITE"), "{words:?}");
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
                "Ship the release?",
                look.role(|roles| roles.mark_needs_you),
            ),
            (
                "nightly-report",
                "\u{d7}",
                "error",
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
        .position(|row| row.trim_start().starts_with("DONE"))
        .expect("the Done group draws open");
    update(
        &mut state,
        Msg::Click {
            column: 4,
            row: done as u16,
        },
    );
    assert!(state.panel_folded.contains(&Group::Done));
    let rows = panel_rows(&cells(&state, &colour));
    assert!(
        rows.iter()
            .any(|row| row.trim_start().starts_with("\u{25b8} DONE")),
        "{rows:#?}"
    );
    update(
        &mut state,
        Msg::Click {
            column: 4,
            row: done as u16,
        },
    );
    assert!(state.panel_open.contains(&Group::Done));
    assert!(!state.panel_folded.contains(&Group::Done));
    assert_eq!(state.zone, Zone::Panel);
    let rows = panel_rows(&cells(&state, &colour));
    assert!(
        rows.iter().any(|row| row.trim_start().starts_with("DONE")),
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

/// Under 60 columns a click lands on the bot the stacked panel draws under the pointer, read
/// through the split the draw uses, and a click on the expanded page's strip brings the list back.
#[test]
fn click_stacked_lands_on_the_drawn_bot_and_the_strip_brings_the_list_back() {
    let (cols, rows) = (59u16, 24u16);
    let mut state = base(cols, rows);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    state.mouse = true;
    let drawn = draw_frame(&state, cols, rows, Options::default());
    let split = bots_tui::layout::frame::state_split(&state);
    let panel = split.sidebar.expect("59 columns stacks the bots");
    let digest = drawn
        .iter()
        .position(|row| row.contains("? digest"))
        .expect("the stacked panel draws digest");
    assert!(
        u16::try_from(digest).unwrap() < panel.bottom(),
        "{drawn:#?}"
    );
    // The list stops one short of the pane's last column, so a click there on digest's row
    // lands on no bot and leaves the shown bot where it was.
    let before = bots_tui::state::shown_bot(&state).map(str::to_string);
    let effects = update(
        &mut state,
        Msg::Click {
            column: panel.right() - 1,
            row: u16::try_from(digest).unwrap(),
        },
    );
    assert_eq!(
        bots_tui::state::shown_bot(&state).map(str::to_string),
        before
    );
    assert!(
        !effects
            .iter()
            .any(|effect| matches!(effect, Effect::FetchShow { .. })),
        "{effects:?}"
    );
    update(
        &mut state,
        Msg::Click {
            column: 8,
            row: u16::try_from(digest).unwrap(),
        },
    );
    assert_eq!(bots_tui::state::shown_bot(&state), Some("digest"));
    assert_eq!(state.zone, Zone::Panel);

    // Opened, the panel is the shown bot's strip, and a click on it gives the list its rows back.
    state.page_expanded = true;
    let strip = bots_tui::layout::frame::state_split(&state)
        .sidebar
        .expect("the strip stands above the page");
    let drawn = draw_frame(&state, cols, rows, Options::default());
    assert!(
        drawn[usize::from(strip.y)].contains("Esc all bots"),
        "{drawn:#?}"
    );
    update(
        &mut state,
        Msg::Click {
            column: 10,
            row: strip.y,
        },
    );
    assert!(!state.page_expanded);
    assert_eq!(state.zone, Zone::Panel);
}

/// The strip over an expanded page names `Esc all bots` only while Esc gives the list back: not
/// while the card holds the keys, where Esc closes the card, and again once Tab hands the strip
/// the keys, where Esc steps back to the list and `Enter` names the page it hands the keys to.
#[test]
fn esc_on_the_focused_strip_gives_the_list_back() {
    let (cols, rows) = (59u16, 24u16);
    let mut state = base(cols, rows);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    state.page_expanded = false;
    let strip_row = |state: &State| {
        let strip = bots_tui::layout::frame::state_split(state)
            .sidebar
            .expect("the strip stands above the page");
        draw_frame(state, cols, rows, Options::default())[usize::from(strip.y)].clone()
    };

    update(&mut state, Msg::Key(bots_tui::keys::Key::Alt('n')));
    assert!(state.page_expanded, "the next waiting key opens the page");
    assert!(state.overlay_view.on_card, "the card holds the keys");
    let strip = strip_row(&state);
    assert!(!strip.contains("Esc all bots"), "{strip:?}");

    update(&mut state, Msg::Key(bots_tui::keys::Key::Tab));
    assert_eq!(state.zone, Zone::Panel);
    assert!(state.page_expanded);
    let strip = strip_row(&state);
    assert!(strip.contains("Esc all bots"), "{strip:?}");
    let drawn = draw_frame(&state, cols, rows, Options::default());
    let footer = drawn.last().expect("the frame has rows");
    assert!(footer.contains("Enter page"), "{footer:?}");
    assert!(!footer.contains("Enter expand"), "{footer:?}");

    update(&mut state, Msg::Key(bots_tui::keys::Key::Esc));
    assert!(!state.page_expanded, "Esc gives the list its rows back");
    assert_eq!(state.zone, Zone::Panel);
    let drawn = draw_frame(&state, cols, rows, Options::default());
    assert!(
        drawn.iter().any(|row| row.contains("NEEDS YOU  2"))
            && drawn.iter().any(|row| row.contains("? digest")),
        "the list draws its rows again: {drawn:#?}"
    );
}
