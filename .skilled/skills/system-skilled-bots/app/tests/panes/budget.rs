// ───────────────────────────────────────────────────────────────────
// MODULE: Row Budget Tests
// ───────────────────────────────────────────────────────────────────

//! The row budget: a large payload visits at most the body height.

use super::support::*;
use bots_tui::keys::Key;
use bots_tui::state::Payload;
use bots_tui::Options;

/// Under 60 columns the one page has every row of the terminal less its foot, and the bots list
/// opened in the input band draws its title, its rows and its way out, on a tall frame and on a
/// shorter one.
#[test]
fn one_view_has_every_row_under_60_columns() {
    for rows in [24u16, 20] {
        let mut state = base(59, rows);
        land(&mut state, Payload::Inbox(inbox_fixture()));
        state.chat_view.bot = Some(bots_tui::ids::BotId("hello".to_string()));
        land(&mut state, Payload::Chat(chat_fixture()));
        // No header, column or key legend takes a row: the page is the whole terminal less its
        // foot of a rule, the input, a rule and two quiet lines, and from 24 rows on less the
        // blank that parts the talk from the foot.
        let air = usize::from(rows >= 24);
        let window = bots_tui::layout::chat::chat_window_rows(&state);
        assert_eq!(window, usize::from(rows) - 5 - air, "59x{rows}");
        let page = draw_frame(&state, 59, rows, Options::default());
        assert!(
            page.iter().any(|row| row.contains("\u{276f} Answer hello")),
            "the page draws no composer at 59x{rows}: {page:#?}"
        );
        let rule = page
            .iter()
            .position(|row| row.chars().all(|c| c == '\u{2500}'))
            .unwrap_or_else(|| panic!("the page draws no foot rule at 59x{rows}: {page:#?}"));
        assert_eq!(
            rule,
            window + air,
            "the foot stands off the window at 59x{rows}"
        );

        // The bots list opens in the input band and holds its title, its rows and its way out.
        press(&mut state, Key::Alt('s'));
        let layer = draw_frame(&state, 59, rows, Options::default());
        for words in ["Bots (4)", "hello", "Esc close"] {
            assert!(
                layer.iter().any(|row| row.contains(words)),
                "the open list draws no {words:?} row at 59x{rows}: {layer:#?}"
            );
        }
        assert!(
            !layer
                .iter()
                .any(|row| row.contains("\u{276f} Answer hello")),
            "the open list leaves the page's input showing at 59x{rows}: {layer:#?}"
        );
        // The hidden page keeps its measure, so it stands where it was when it comes back.
        assert_eq!(
            bots_tui::layout::chat::chat_window_rows(&state),
            window,
            "59x{rows}"
        );
        // Closing goes through the writer the key reaches, so the reducer's question flow, which
        // opens a waiting question on any key that leaves the page at rest, stays out of this
        // drawing test.
        bots_tui::state::close_list(&mut state);
        let back = draw_frame(&state, 59, rows, Options::default());
        assert_eq!(back, page, "the page comes back changed at 59x{rows}");
    }
}

/// A status read naming this many bots, each with its own id, so the panel has that many rows to
/// lay out.
fn many_bots(count: usize) -> bots_tui::model::StatusPayload {
    let mut status = status_fixture();
    status.rows = (0..count)
        .map(|index| bots_tui::model::StatusRow {
            kind: "bot".to_string(),
            bot_id: format!("bot-{index:04}"),
            ..bots_tui::model::StatusRow::default()
        })
        .collect();
    status
}

/// The state of a panel whose open group holds this many bots.
fn panel_of(count: usize, cols: u16, rows: u16) -> bots_tui::state::State {
    let mut state = base(cols, rows);
    land(&mut state, Payload::Status(many_bots(count)));
    // A quiet group opens around the shown bot, so every bot stands in the open group.
    state.chat_view.bot = Some(bots_tui::ids::BotId("bot-0000".to_string()));
    state
}

/// Two thousand bots cost the panel a small multiple of a ten-bot frame: at the wide and the
/// narrow size the best of five whole-frame draws stays within ten times the best draw of ten
/// bots, and the panel draws only the rows its body holds, so the bots past the window never reach
/// the frame. The limit is a multiple because a fixed time measures the machine: both draws slow
/// down together on a loaded one, while work that grows faster than the bots still fails.
#[test]
fn two_thousand_bots_draw_within_ten_times_a_ten_bot_frame() {
    for (cols, rows) in [(140u16, 40u16), (80, 24)] {
        let few = panel_of(10, cols, rows);
        let many = panel_of(2000, cols, rows);
        let mut best_few = std::time::Duration::MAX;
        let mut best_many = std::time::Duration::MAX;
        let mut drawn = Vec::new();
        for _ in 0..5 {
            let start = std::time::Instant::now();
            draw_frame(&few, cols, rows, Options::default());
            best_few = best_few.min(start.elapsed());
            let start = std::time::Instant::now();
            drawn = draw_frame(&many, cols, rows, Options::default());
            best_many = best_many.min(start.elapsed());
        }
        assert!(
            best_many < best_few * 10,
            "a {cols}x{rows} frame of 2000 bots took {best_many:?}, of 10 bots {best_few:?}"
        );
        let named = drawn.iter().filter(|row| row.contains("bot-")).count();
        assert!(
            named > 0 && named <= usize::from(rows),
            "{cols}x{rows} drew {named} bot rows"
        );
        assert!(
            !drawn.iter().any(|row| row.contains("bot-1999")),
            "{cols}x{rows} drew a bot past the window"
        );
    }
}

/// A bot name of wide characters is cut on a cell boundary in the bots list, never through a
/// character: the list's row shows a whole-character start of the name and ends it on the
/// ellipsis.
#[test]
fn a_wide_bot_name_is_cut_on_a_cell_boundary() {
    let word = "\u{65e5}\u{672c}\u{8a9e}\u{306e}\u{9577}\u{3044}\u{540d}\u{524d}";
    let name = word.repeat(4);
    let mut state = base(59, 24);
    let mut status = many_bots(0);
    status.rows.push(bots_tui::model::StatusRow {
        kind: "bot".to_string(),
        bot_id: name.clone(),
        ..bots_tui::model::StatusRow::default()
    });
    land(&mut state, Payload::Status(status));
    state.chat_view.bot = Some(bots_tui::ids::BotId(name.clone()));
    // The bot rows live in the bots list now, in the input band at every width, so the name is
    // cut only where the terminal is narrower than it.
    press(&mut state, Key::Alt('s'));
    assert!(state.list_open, "Alt+S opens no bots list");
    let drawn = draw_frame(&state, 59, 24, Options::default());
    let row = drawn
        .iter()
        .find(|row| row.contains('\u{65e5}'))
        .unwrap_or_else(|| panic!("the list draws no row of the wide name: {drawn:#?}"));
    assert!(
        row.contains('\u{2026}'),
        "the cut name ends on no ellipsis: {row:?}"
    );
    // A wide character's second cell reads as a blank, so the blanks are dropped before the
    // shown part is compared with the name.
    let shown: String = row
        .chars()
        .skip_while(|c| *c != '\u{65e5}')
        .take_while(|c| *c != '\u{2026}')
        .filter(|c| *c != ' ')
        .collect();
    assert!(!shown.is_empty() && shown.len() < name.len(), "{row:?}");
    assert!(
        name.starts_with(shown.as_str()),
        "the list split a character: {shown:?}"
    );
}

/// A run at work costs the shortest one-view page three rows at most, since the working line above
/// the input says that it works, so the composer and at least
/// five rows of the conversation stay on it.
#[test]
fn a_full_step_block_leaves_the_conversation_its_rows() {
    use bots_tui::layout::chat::{chat_width, chat_window, chat_window_rows, ChatLine};
    use bots_tui::model::{RunEntry, StepRecord, TimelineEntry, TimelinePayload};

    let mut state = base(59, 20);
    let bot = bots_tui::ids::BotId("hello".to_string());
    state.chat_view.bot = Some(bot.clone());
    land(&mut state, Payload::Chat(chat_fixture()));
    let run = RunEntry {
        at: NOW.to_string(),
        run_id: Some("r9".to_string()),
        state: "working".to_string(),
        ..RunEntry::default()
    };
    let payload = TimelinePayload {
        entries: vec![TimelineEntry::Run(run)],
        ..TimelinePayload::default()
    };
    let shown = state.timelines.by_bot.entry(bot.0.clone()).or_default();
    shown.payload = Some(payload);
    state.steps.bot = Some(bot);
    state.steps.run_id = Some("r9".to_string());
    for seq in 1..=9 {
        state.steps.add(StepRecord {
            seq,
            record: "say".to_string(),
            text: Some(format!("Word {seq}")),
            ..StepRecord::default()
        });
    }
    let window = chat_window(&state, chat_width(&state), chat_window_rows(&state));
    let of_run = |line: &&ChatLine| matches!(line, ChatLine::Event(..));
    assert_eq!(window.iter().filter(of_run).count(), 3, "{window:#?}");
    let turn = |line: &&ChatLine| !matches!(line, ChatLine::Event(..) | ChatLine::Blank);
    assert!(window.iter().filter(turn).count() >= 5, "{window:#?}");
    let drawn = draw_frame(&state, 59, 20, Options::default());
    assert!(
        drawn.iter().any(|row| row.contains("Word 9")),
        "the newest word is not drawn: {drawn:#?}"
    );
    assert!(
        drawn.iter().any(|row| row.trim_end() == " \u{276f}"),
        "the input is not drawn: {drawn:#?}"
    );
}
