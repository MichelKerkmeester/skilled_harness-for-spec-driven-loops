// ───────────────────────────────────────────────────────────────────
// MODULE: Open Top Bar Tests
// ───────────────────────────────────────────────────────────────────

//! The header line and the key row stand on the page itself at every width and tier, as the agent
//! apps this screen follows draw them, so neither row holds a fill.

use ratatui::backend::TestBackend;
use ratatui::buffer::Buffer;
use ratatui::style::Color;
use ratatui::Terminal;

use super::support::*;
use bots_tui::ids::Tab;
use bots_tui::state::{Payload, State};
use bots_tui::style::look::Tier;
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

/// Every column of the header line and of the key row draws no fill at truecolor, at the
/// 256-colour table and in mono.
#[test]
fn dl_04_top_bar_and_key_row_draw_no_band() {
    let looks = [
        ("truecolor", Tier::Rgb, false),
        ("c256", Tier::C256, false),
        ("mono", Tier::Rgb, true),
    ];
    for (cols, rows) in [(80u16, 24u16), (120, 40), (46, 36), (92, 12), (132, 30)] {
        for (name, tier, mono) in looks {
            let opts = Options {
                tier,
                mono,
                ..Options::default()
            };
            let (_, cells) = shell(cols, rows, &opts);
            for x in 0..cols {
                assert_eq!(
                    cells[(x, 0)].bg,
                    Color::Reset,
                    "{cols}x{rows} {name} top col {x}"
                );
                assert_eq!(
                    cells[(x, rows - 1)].bg,
                    Color::Reset,
                    "{cols}x{rows} {name} key row col {x}"
                );
            }
        }
    }
}
