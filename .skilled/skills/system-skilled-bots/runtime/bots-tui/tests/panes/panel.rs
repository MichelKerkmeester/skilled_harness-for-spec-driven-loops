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
use bots_tui::ids::Tab;
use bots_tui::model::{InboxItem, ItemState};
use bots_tui::state::{Effect, Group, Msg, Payload, State, Zone};
use bots_tui::style::look::{Look, Tier};
use bots_tui::style::sheet::SHEET;
use bots_tui::update::update;
use bots_tui::Options;

/// The frame size every case reads the panel at.
const SIZE: (u16, u16) = (140, 40);

/// The panel's own columns: past the body's margin, up to its thin rule.
const PANEL: std::ops::Range<usize> = 2..34;

/// The Activity tab at 140x40 with the status and inbox fixtures landed, the failed run of
/// nightly-report not looked at yet.
fn landed() -> State {
    let mut state = base(SIZE.0, SIZE.1, Tab::Activity);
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
    assert!(heading.trim_start().starts_with("Needs you"), "{rows:#?}");
    assert!(
        !rows
            .iter()
            .any(|row| row.trim_start().starts_with("Failed")),
        "{rows:#?}"
    );
    assert!(rows[at + 1].contains("Needs you"), "{rows:#?}");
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
                "Needs you",
                look.role(|roles| roles.mark_needs_you),
            ),
            (
                "nightly-report",
                "\u{2717}",
                "Failed",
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
        .position(|row| row.trim_start().starts_with("\u{25b8} Done"))
        .expect("the Done group draws folded");
    update(
        &mut state,
        Msg::Click {
            column: 4,
            row: done as u16,
        },
    );
    assert!(state.panel_open.contains(&Group::Done));
    assert_eq!(state.zone, Zone::Panel);
    let rows = panel_rows(&cells(&state, &colour));
    assert!(
        rows.iter()
            .any(|row| row.trim_start().starts_with("\u{25be} Done")),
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
    let name = PANEL.start + rows[digest].find("digest").unwrap();
    assert!(buffer[(name as u16, digest as u16)]
        .modifier
        .contains(Modifier::BOLD));

    // A click on the pane beside the panel hands the keys back, and the band leaves the panel.
    update(&mut state, Msg::Click { column: 80, row: 5 });
    assert_eq!(state.zone, Zone::Pane);
    let buffer = cells(&state, &colour);
    assert_ne!(buffer[(PANEL.start as u16 + 2, digest as u16)].bg, band);
}

/// On the bot page a click on a bot's line in the panel makes it the page's bot and asks for its
/// timeline, so the page beside the panel always draws the bot the panel picked.
#[test]
fn panel_click_hands_the_bot_to_the_page() {
    let mut state = base(SIZE.0, SIZE.1, Tab::Chat);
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

/// Under 100 columns a click lands on the bot the stacked panel draws under the pointer, read
/// through the split the draw uses, and a click on the expanded page's strip brings the list back.
#[test]
fn click_stacked_lands_on_the_drawn_bot_and_the_strip_brings_the_list_back() {
    let (cols, rows) = (80u16, 24u16);
    let mut state = base(cols, rows, Tab::Chat);
    land(&mut state, Payload::Inbox(inbox_fixture()));
    state.mouse = true;
    let drawn = draw_frame(&state, cols, rows, Options::default());
    let split = bots_tui::layout::frame::state_split(&state);
    let panel = split.sidebar.expect("80 columns stacks the bots");
    let digest = drawn
        .iter()
        .position(|row| row.contains("? digest"))
        .expect("the stacked panel draws digest");
    assert!(
        u16::try_from(digest).unwrap() < panel.bottom(),
        "{drawn:#?}"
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
