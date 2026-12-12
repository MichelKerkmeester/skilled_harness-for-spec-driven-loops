// ───────────────────────────────────────────────────────────────────
// MODULE: Open Top Bar Tests
// ───────────────────────────────────────────────────────────────────

//! The top bar and the key row stand on the page itself at every width and tier, as the agent
//! apps this screen follows draw them, so the light page's active tab chip is the only fill either
//! row holds, and the dark page holds none.

use ratatui::backend::TestBackend;
use ratatui::buffer::Buffer;
use ratatui::style::Color;
use ratatui::Terminal;

use super::support::*;
use bots_tui::components::tab_bar;
use bots_tui::ids::Tab;
use bots_tui::state::{Payload, State};
use bots_tui::style::look::{Ground, Polarity, Tier};
use bots_tui::Options;

/// Draws the shell at one size with the given options and returns its state and its buffer.
fn shell(cols: u16, rows: u16, opts: &Options) -> (State, Buffer) {
    let mut state = base(cols, rows, Tab::Activity);
    land(&mut state, Payload::Activity(activity_fixture()));
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
    terminal
        .draw(|frame| bots_tui::screens::draw(frame, &state, opts))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer().clone();
    (state, buffer)
}

/// Every column of the top row but the active tab's chip, and every column of the key row, draws no
/// fill at truecolor, at the 256-colour table, on a light page and in mono. The light page's chip
/// and the dark page's pill keep their fill wherever colour draws.
#[test]
fn dl_04_top_bar_and_key_row_draw_no_band() {
    let light = Ground {
        polarity: Polarity::Light,
        page: None,
    };
    let looks = [
        ("truecolor dark", Tier::Rgb, Ground::default(), false),
        ("c256 dark", Tier::C256, Ground::default(), false),
        ("truecolor light", Tier::Rgb, light, false),
        ("mono", Tier::Rgb, Ground::default(), true),
    ];
    for (cols, rows) in [(80u16, 24u16), (120, 40), (46, 36), (92, 12), (132, 30)] {
        for (name, tier, ground, mono) in looks {
            let opts = Options {
                tier,
                ground,
                mono,
                ..Options::default()
            };
            let (state, cells) = shell(cols, rows, &opts);
            // The row is read from the state the frame lays out from, told the theme it draws.
            let theme = bots_tui::screens::drawn_theme(&state, &opts);
            let laid = bots_tui::screens::aligned(&state, &theme);
            let (start, end) = tab_bar::row(&laid, cols).active;
            let chip = start..end;
            for x in 0..cols {
                let top = cells[(x, 0)].bg;
                match chip.contains(&x) {
                    true if !mono => {
                        assert_ne!(top, Color::Reset, "{cols}x{rows} {name} chip col {x}");
                    }
                    true => {}
                    false => assert_eq!(top, Color::Reset, "{cols}x{rows} {name} top col {x}"),
                }
                assert_eq!(
                    cells[(x, rows - 1)].bg,
                    Color::Reset,
                    "{cols}x{rows} {name} key row col {x}"
                );
            }
        }
    }
}
