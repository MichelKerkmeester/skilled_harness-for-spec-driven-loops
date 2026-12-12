// ───────────────────────────────────────────────────────────────────
// MODULE: Active Tab Run Tests
// ───────────────────────────────────────────────────────────────────

//! The dark page's active tab stands on a soft grey pill in the text's own ink, as the Orca agent
//! app draws its tabs, so the tab reads at a glance without a colour, and a mono screen draws the
//! same words.

use ratatui::backend::TestBackend;
use ratatui::buffer::Buffer;
use ratatui::style::Color;
use ratatui::Terminal;

use super::support::*;
use bots_tui::components::tab_bar;
use bots_tui::ids::Tab;
use bots_tui::state::{Payload, State};
use bots_tui::style::look::Tier;
use bots_tui::Options;

/// The pill the active tab stands on at truecolor on the dark page.
const PILL: Color = Color::Rgb(0x40, 0x3e, 0x3d);

/// The text ink the active tab's words take on the pill.
const TEXT: Color = Color::Rgb(0xf0, 0xf0, 0xf0);

/// The two sizes the run is read at: the mockup frame and the portrait one.
const SIZES: [(u16, u16); 2] = [(80, 24), (46, 36)];

/// Draws the shell at one size with the given tab active and returns its state and its buffer.
fn shell(cols: u16, rows: u16, tab: Tab, opts: &Options) -> (State, Buffer) {
    let mut state = base(cols, rows, tab);
    land(&mut state, Payload::Activity(activity_fixture()));
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
    terminal
        .draw(|frame| bots_tui::screens::draw(frame, &state, opts))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer().clone();
    (state, buffer)
}

/// Every cell of the active tab's run stands on the pill in the text's ink, no other cell of the
/// strip stands on a fill, and a screen that draws no colour keeps every word where the run draws
/// it.
#[test]
fn dl_05_active_tab_run_stands_on_the_page() {
    for (cols, rows) in SIZES {
        for tab in [Tab::Activity, Tab::Inbox, Tab::Routines, Tab::Chat] {
            let dark = Options {
                tier: Tier::Rgb,
                ..Options::default()
            };
            let (state, cells) = shell(cols, rows, tab, &dark);
            let (start, length) = tab_bar::underline_span(&state, cols);
            let end = start + length;

            for x in 0..cols {
                if (start..end).contains(&x) {
                    assert_eq!(
                        (cells[(x, 0)].fg, cells[(x, 0)].bg),
                        (TEXT, PILL),
                        "{cols}x{rows} {tab:?} column {x} of the run"
                    );
                } else {
                    assert_eq!(
                        cells[(x, 0)].bg,
                        Color::Reset,
                        "{cols}x{rows} {tab:?} column {x} stands on a fill"
                    );
                }
            }

            let mono = Options {
                mono: true,
                tier: Tier::Rgb,
                ..Options::default()
            };
            let (_, plain) = shell(cols, rows, tab, &mono);
            for x in 0..cols {
                assert_eq!(
                    cells[(x, 0)].symbol(),
                    plain[(x, 0)].symbol(),
                    "{cols}x{rows} {tab:?} column {x} draws another word than the page does"
                );
            }
        }
    }
}
