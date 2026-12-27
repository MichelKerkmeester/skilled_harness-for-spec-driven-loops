// ───────────────────────────────────────────────────────────────────
// MODULE: Open Top Bar Tests
// ───────────────────────────────────────────────────────────────────

//! A screen that keeps its frame, the health sheet, draws its header line on the page itself at
//! every width and tier, and the key row with it but the mode chip's own band, which the footer
//! opens with. A conversation draws neither row.

use ratatui::backend::TestBackend;
use ratatui::buffer::Buffer;
use ratatui::style::Color;
use ratatui::Terminal;

use super::support::*;
use bots_tui::state::{Health, Payload, State};
use bots_tui::style::look::Tier;
use bots_tui::Options;

/// Draws the shell at one size with the given options and returns its state and its buffer. The
/// health sheet keeps the header line and the key row, where a conversation draws neither.
fn shell(cols: u16, rows: u16, opts: &Options) -> (State, Buffer) {
    let mut state = base(cols, rows);
    land(&mut state, Payload::Activity(activity_fixture()));
    state.health = Some(Health::default());
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
    terminal
        .draw(|frame| bots_tui::screens::draw(frame, &state, opts))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer().clone();
    (state, buffer)
}

/// Every column of the header line draws no fill at truecolor, at the 256-colour table and in
/// mono. The key row draws no fill either, but the mode chip's band, one space wider than the
/// chip's word on each side, and none at all in mono, where the chip takes reverse video.
#[test]
fn dl_04_top_bar_and_key_row_draw_no_band() {
    let looks = [
        (
            "truecolor",
            Tier::Rgb,
            false,
            Some(Color::Rgb(0x22, 0x1f, 0x1e)),
        ),
        ("c256", Tier::C256, false, Some(Color::Indexed(234))),
        ("mono", Tier::Rgb, true, None),
    ];
    for (cols, rows) in [(80u16, 24u16), (120, 40), (46, 36), (92, 12), (132, 30)] {
        for (name, tier, mono, band) in looks {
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
            }
            // The leading run of filled cells is the chip's band; everything after it is bare.
            let mut run = 0;
            while run < cols && cells[(run, rows - 1)].bg != Color::Reset {
                run += 1;
            }
            for x in run..cols {
                assert_eq!(
                    cells[(x, rows - 1)].bg,
                    Color::Reset,
                    "{cols}x{rows} {name} key row col {x}"
                );
            }
            match band {
                Some(band) => {
                    assert!(run > 0, "{cols}x{rows} {name}: the chip draws no band");
                    for x in 0..run {
                        assert_eq!(
                            cells[(x, rows - 1)].bg,
                            band,
                            "{cols}x{rows} {name} chip col {x}"
                        );
                    }
                    let word: String = (0..run).map(|x| cells[(x, rows - 1)].symbol()).collect();
                    assert_eq!(
                        u16::try_from(word.trim().chars().count()).expect("a width") + 2,
                        run,
                        "{cols}x{rows} {name}: the band is not one space wider each side: {word:?}"
                    );
                }
                None => assert_eq!(run, 0, "{cols}x{rows} {name}: mono draws a band"),
            }
        }
    }
}
