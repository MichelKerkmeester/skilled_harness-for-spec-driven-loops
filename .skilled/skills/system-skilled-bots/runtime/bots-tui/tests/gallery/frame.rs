// ───────────────────────────────────────────────────────────────────
// MODULE: Frame Gallery Entries
// ───────────────────────────────────────────────────────────────────

//! The bands and frames around a pane: `header`, `rule`, `sidebar`, `too_small`,
//! `pane_frame`, `status_line` and `footer_keys`.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::text::Line;
use ratatui::widgets::Paragraph;
use ratatui::Frame;

use bots_tui::components::pane_frame::{paint, paint_open, Body, Composer};
use bots_tui::components::{footer_keys, header, rule, sidebar, status_line, too_small};
use bots_tui::ids::{BotId, ItemId, Surface};
use bots_tui::keys::ExitKey;
use bots_tui::model::{InboxItem, ItemState, ListenerRow};
use bots_tui::state::card::{Card, Opening};
use bots_tui::state::{
    ChatMode, ExitHint, Help, Overlay, Palette, Payload, Phase, Source, State, StatusLine,
};
use bots_tui::style::look::Look;
use bots_tui::style::metrics::RULED_SIDEBAR_MIN;

use crate::{chat_support, pane_support, Entry};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Every state of the bands this file owns, one entry per state of each component.
pub fn entries() -> Vec<Entry> {
    vec![
        entry("header", "full", 100, 1, |frame, area, look| {
            let state = counts();
            let _ = header::draw_top_bar(frame, area, &state, look);
        }),
        // The checkout's branch stands at the right edge, its icon in front under the Nerd Font.
        entry("header", "branch", 100, 1, |frame, area, look| {
            let mut state = counts();
            state.branch = Some("main".to_string());
            let _ = header::draw_top_bar(frame, area, &state, look);
        }),
        entry("header", "stale flag", 100, 1, |frame, area, look| {
            let mut state = counts();
            state.status.rows.stale = true;
            let _ = header::draw_top_bar(frame, area, &state, look);
        }),
        entry("header", "status failed", 100, 1, |frame, area, look| {
            let mut state = counts();
            state.status.error = Some("bots: status --json exited 1: index locked".to_string());
            let _ = header::draw_top_bar(frame, area, &state, look);
        }),
        entry("header", "listener down", 100, 1, |frame, area, look| {
            let mut state = counts();
            state.status.rows.listeners = vec![listener("telegram", "down")];
            let _ = header::draw_top_bar(frame, area, &state, look);
        }),
        // Open items in other identities take the read age's place as one count.
        entry(
            "header",
            "waiting elsewhere",
            100,
            1,
            |frame, area, look| {
                let mut state = counts();
                state.status.rows.checkout = Some(bots_tui::model::CheckoutScope {
                    waiting_elsewhere: vec![bots_tui::model::WaitingElsewhere {
                        identity: "skilled-scratch/other".to_string(),
                        waiting: 2,
                        checkout: Default::default(),
                    }],
                    ..bots_tui::model::CheckoutScope::default()
                });
                let _ = header::draw_top_bar(frame, area, &state, look);
            },
        ),
        // A row too narrow for the count or the flag keeps the tabs and hands the text back.
        // A flag the narrow header line cannot hold is handed to the status bar, which draws it at
        // its right end, so the state shows both rows the way the frame lays them.
        entry("header", "flag overflow", 24, 2, |frame, area, look| {
            let mut state = counts();
            state.status.rows.stale = true;
            let top = Rect::new(area.x, area.y, area.width, 1);
            let overflow = header::draw_top_bar(frame, top, &state, look);
            let bottom = Rect::new(area.x, area.y + 1, area.width, 1);
            let status = status_line::bar_parts(
                &state,
                look,
                usize::from(bottom.width),
                overflow.as_deref(),
            );
            footer_keys::draw(frame, bottom, &state, look, &status);
        }),
        // The pane rule that holds the keys: the title on the top edge in the accent and a count
        // in its state's colour.
        entry("rule", "focused with counts", 60, 4, |frame, area, look| {
            let title = Line::from(vec![
                ratatui::text::Span::raw("Bots 7"),
                ratatui::text::Span::styled(
                    " \u{b7} 2 need you",
                    look.role(|roles| roles.mark_needs_you),
                ),
            ]);
            rule::draw(frame, area, &title, true, true, look)
        }),
        // Every other pane draws its rule and title quiet.
        entry("rule", "quiet", 40, 3, |frame, area, look| {
            rule::draw(frame, area, &Line::from("hello"), false, true, look)
        }),
        // A title too long for the edge is cut with the ellipsis.
        entry("rule", "a long title", 16, 3, |frame, area, look| {
            rule::draw(
                frame,
                area,
                &Line::from("Activity and more"),
                true,
                true,
                look,
            )
        }),
        // The column draws its own rectangle, which is the one the shell hands it beside the pane.
        entry("sidebar", "four bots", 29, 35, |frame, area, look| {
            let lines = sidebar::sidebar_lines(
                &sidebar_state(),
                look,
                Some("hello"),
                usize::from(area.width),
                usize::from(area.height),
            );
            frame.render_widget(Paragraph::new(lines), area);
        }),
        // A bot whose run ended after the run last seen for it ends its first line with `new`.
        entry("sidebar", "an unseen run", 29, 35, |frame, area, look| {
            let lines = sidebar::sidebar_lines(
                &unseen_state(),
                look,
                Some("hello"),
                usize::from(area.width),
                usize::from(area.height),
            );
            frame.render_widget(Paragraph::new(lines), area);
        }),
        // The shell separates the column of bots from the pane beside it with a divider down every
        // body row, and no component draws that line for itself, so this entry paints the column
        // the way the shell does: the bots on the left and the line standing on the cell one blank
        // column past their last one.
        entry(
            "sidebar",
            "beside the pane",
            140,
            40,
            |frame, area, look| {
                let column = Rect::new(area.x, area.y, RULED_SIDEBAR_MIN, area.height);
                let lines = sidebar::sidebar_lines(
                    &sidebar_state(),
                    look,
                    Some("hello"),
                    usize::from(column.width),
                    usize::from(column.height),
                );
                frame.render_widget(Paragraph::new(lines), column);
                let divider = column.x.saturating_add(column.width).saturating_add(1);
                let glyph = look.glyph(|glyphs| glyphs.divider);
                let style = look.role(|roles| roles.divider);
                let buffer = frame.buffer_mut();
                for row in 0..area.height {
                    if let Some(cell) = buffer.cell_mut((divider, area.y.saturating_add(row))) {
                        cell.set_symbol(glyph);
                        cell.set_style(style);
                    }
                }
            },
        ),
        // A bot the checkout defines that never ran stands last with its idle mark.
        entry(
            "sidebar",
            "a bot that never ran",
            29,
            35,
            |frame, area, look| {
                let mut state = sidebar_state();
                state.status.rows.rows.push(bots_tui::model::StatusRow {
                    kind: "bot".to_string(),
                    identity: "skilled-scratch/hello".to_string(),
                    bot_id: "zeta-new".to_string(),
                    state: "never-run".to_string(),
                    ..bots_tui::model::StatusRow::default()
                });
                let lines = sidebar::sidebar_lines(
                    &state,
                    look,
                    Some("hello"),
                    usize::from(area.width),
                    usize::from(area.height),
                );
                frame.render_widget(Paragraph::new(lines), area);
            },
        ),
        entry("too_small", "one", 23, 1, too_small::draw),
        entry("pane_frame", "narrow", 80, 10, |frame, area, look| {
            let separator = look.glyph(|glyphs| glyphs.separator);
            let divider = look.glyph(|glyphs| glyphs.divider);
            let body = Body {
                title: Line::from(format!("hello {separator} 2 messages")),
                lines: vec![
                    Line::from("\u{276f} is the release ready to ship?"),
                    Line::from("  you \u{b7} 13:58"),
                    Line::from(""),
                    Line::from("\u{25cf} Almost. It waits on the changelog."),
                ],
            };
            let composer = Composer {
                top: Some(Line::from(divider.repeat(usize::from(area.width)))),
                lines: vec![Line::from("  is the release ready?")],
                caret_row: 0,
                caret: 2,
                bottom: Some(Line::from(divider.repeat(usize::from(area.width)))),
            };
            paint(frame, area, look, body, Some(composer), false, true);
        }),
        // The one body that still sets a rule between its halves, so the divider is drawn here.
        entry("pane_frame", "wide chat", 120, 10, |frame, area, look| {
            let separator = look.glyph(|glyphs| glyphs.separator);
            let body = Body {
                title: Line::from(format!("Chat {separator} hello {separator} 4 messages")),
                lines: vec![
                    Line::from("hello  Is the release ready?"),
                    Line::from("       Shipping it now."),
                ],
            };
            paint(frame, area, look, body, None, false, true);
        }),
        // The chat pane stands open on the page, and a send that failed reads its reason in the
        // error role above the input.
        entry("pane_frame", "open chat", 80, 22, |frame, area, look| {
            let state = chat_support::frame_state("Chat, failed with its reason", 80, 24);
            let (body, composer) = bots_tui::screens::bot_page::chat_pane(&state, look, area);
            paint_open(frame, area, look, body, composer, false, true, true);
        }),
        // The at-sign file list stands open above the composer, its highlighted path behind the
        // focus mark, the one list on the page that draws the mark itself.
        entry("pane_frame", "file list", 80, 22, |frame, area, look| {
            let mut state = chat_support::frame_state("Chat, composing", 80, 24);
            state.chat_view.draft = "@".to_string();
            state.chat_view.caret = 1;
            state.file_list = Some(bots_tui::state::FileList {
                id: 0,
                at: 0,
                files: Some(vec!["notes.md".to_string(), "src/main.rs".to_string()]),
                selected: 0,
            });
            let (body, composer) = bots_tui::screens::bot_page::chat_pane(&state, look, area);
            paint_open(frame, area, look, body, composer, false, true, true);
        }),
        // The bar end says nothing until something happens, so the plain bar names keys alone.
        entry("status_line", "keys alone", 80, 1, |frame, area, look| {
            bar(frame, area, &activity_state(), look)
        }),
        entry("status_line", "failure", 80, 1, |frame, area, look| {
            let mut state = activity_state();
            state.last_error = Some(StatusLine {
                source: Source::Read(Surface::Inbox),
                text: "bots: inbox --json exited 1: index locked".to_string(),
            });
            bar(frame, area, &state, look)
        }),
        // The re-run command is drawn only while the whole line fits the row.
        entry(
            "status_line",
            "failure with re-run",
            120,
            1,
            |frame, area, look| {
                let mut state = activity_state();
                state.last_error = Some(StatusLine {
                    source: Source::Answer,
                    text: "bots-ui: answer timed out after 1s, it may have landed".to_string(),
                });
                state.overlay = Some(Overlay {
                    rerun: Some("bots answer -- a approve --scope once".to_string()),
                    ..overlay()
                });
                bar(frame, area, &state, look)
            },
        ),
        // A send's removal notice is not a failure, so it draws in the plain status role.
        entry("status_line", "notice", 80, 1, |frame, area, look| {
            let mut state = activity_state();
            state.last_error = Some(StatusLine {
                source: Source::ChatSend,
                text: "Removed 2 hidden characters before sending.".to_string(),
            });
            bar(frame, area, &state, look)
        }),
        entry("status_line", "exit hint", 80, 1, |frame, area, look| {
            let mut state = activity_state();
            state.exit_hint = Some(ExitHint {
                key: ExitKey::CtrlC,
                at: 0,
            });
            bar(frame, area, &state, look)
        }),
        entry(
            "status_line",
            "exit hint with a draft",
            80,
            1,
            |frame, area, look| {
                let mut state = activity_state();
                state.exit_hint = Some(ExitHint {
                    key: ExitKey::CtrlC,
                    at: 0,
                });
                state.chat_view.bot = Some(BotId("hello".to_string()));
                state.chat_view.draft = "is the release ready?".to_string();
                bar(frame, area, &state, look)
            },
        ),
        // The row keeps its failure ink and draws no character, which is what a failure whose
        // message arrived empty leaves on screen.
        entry("status_line", "blank", 80, 1, |frame, area, look| {
            let mut state = activity_state();
            state.last_error = Some(StatusLine {
                source: Source::Shell,
                text: String::new(),
            });
            bar(frame, area, &state, look)
        }),
        entry("footer_keys", "page", 80, 2, |frame, area, look| {
            footer_keys::draw(frame, area, &state_on(), look, &[])
        }),
        // A card in front of the page puts the key that arms its reply first.
        entry("footer_keys", "card", 80, 2, |frame, area, look| {
            footer_keys::draw(frame, area, &card_state(), look, &[])
        }),
        entry("footer_keys", "panel", 80, 2, |frame, area, look| {
            let mut state = state_on();
            state.zone = bots_tui::state::Zone::Panel;
            footer_keys::draw(frame, area, &state, look, &[])
        }),
        entry("footer_keys", "typing", 80, 2, |frame, area, look| {
            let mut state = state_on();
            state.chat_view.mode = ChatMode::Typing;
            footer_keys::draw(frame, area, &state, look, &[])
        }),
        entry("footer_keys", "answer panel", 80, 2, |frame, area, look| {
            let mut state = state_on();
            state.card = Some(Card::open(
                state.card_facts(&item("a", ItemState::Open)),
                Opening::Asked,
            ));
            state.overlay_view.on_card = true;
            state.overlay = Some(overlay());
            footer_keys::draw(frame, area, &state, look, &[])
        }),
        entry("footer_keys", "palette", 80, 2, |frame, area, look| {
            let mut state = state_on();
            state.palette = Some(Palette::default());
            footer_keys::draw(frame, area, &state, look, &[])
        }),
        entry("footer_keys", "help", 80, 2, |frame, area, look| {
            let mut state = state_on();
            state.help = Some(Help::default());
            footer_keys::draw(frame, area, &state, look, &[])
        }),
        // A drag over two rows marks the end of the first and the start of the second.
        entry("selection_mark", "two rows", 20, 2, |frame, area, look| {
            frame.render_widget(
                Paragraph::new(vec![
                    Line::from("one two three"),
                    Line::from("four five six"),
                ]),
                area,
            );
            bots_tui::components::selection_mark::draw(
                frame,
                area,
                |column, row| (row == 0 && column >= 4) || (row == 1 && column <= 3),
                look,
            );
        }),
        // A label that does not fit is dropped whole, so a narrow row keeps the keys that matter.
        entry("footer_keys", "shortened", 30, 2, |frame, area, look| {
            footer_keys::draw(frame, area, &state_on(), look, &[])
        }),
    ]
}

/// One entry: the component's file name, the state it draws, the area it draws in and its draw.
fn entry(
    component: &'static str,
    state: &'static str,
    cols: u16,
    rows: u16,
    draw: impl Fn(&mut Frame, Rect, &Look) + 'static,
) -> Entry {
    Entry {
        component,
        state,
        cols,
        rows,
        draw: Box::new(draw),
    }
}

/// A state at the mockup frame with the status fixture landed, so a band reads real values.
///
/// Its size stays a frame the shell draws, because a band drawn at a narrow row still reads the
/// context of a whole screen.
fn state_on() -> State {
    pane_support::base(80, 24)
}

/// A state with four bots behind the status read and two open inbox items, the counts the mockups
/// draw in the bar.
fn counts_on() -> State {
    let mut state = state_on();
    pane_support::land(&mut state, Payload::Inbox(inbox_fixture()));
    state
}

/// The column of bots with every last run seen but the one of `archive`, which ended after the
/// run last seen for it.
fn unseen_state() -> State {
    let mut state = sidebar_state();
    bots_tui::state::baseline_seen(&mut state);
    if let Some(entry) = state.seen_runs.iter_mut().find(|(bot, _)| bot == "archive") {
        entry.1 = String::new();
    }
    state
}

/// The page with the next waiting question in front of it as the card, the way the next-waiting
/// key leaves it.
fn card_state() -> State {
    let mut state = state_on();
    pane_support::land(&mut state, Payload::Inbox(pane_support::inbox_fixture()));
    bots_tui::update::update(
        &mut state,
        bots_tui::state::Msg::Key(bots_tui::keys::Key::Alt('n')),
    );
    state
}
/// A state on one tab at a whole 140x40 frame whose status read names the fixture's four bots and
/// whose inbox read holds the fixture's open items, so the column of bots is drawn beside the pane
/// and the Inbox tab carries a count that widens its underline over the divider.
fn sidebar_state() -> State {
    let mut state = pane_support::base(140, 40);
    pane_support::land(&mut state, Payload::Inbox(pane_support::inbox_fixture()));
    state
}

/// The same counts on the activity tab, which is the tab the frame opens on.
fn counts() -> State {
    counts_on()
}

/// The inbox fixture, so the bar has two open items to count.
fn inbox_fixture() -> Vec<InboxItem> {
    vec![item("a", ItemState::Open), item("b", ItemState::Open)]
}

/// A state on the activity tab whose read landed twelve seconds before the fixture instant, so the
/// status row names an age rather than the moment the read landed.
fn activity_state() -> State {
    let mut state = state_on();
    state.now -= 12_000;
    pane_support::land(
        &mut state,
        Payload::Activity(pane_support::activity_fixture()),
    );
    state.now += 12_000;
    state
}

/// One inbox item in the given state, named so an id is never taken from the clock.
fn item(id: &str, state: ItemState) -> InboxItem {
    InboxItem {
        id: ItemId(id.to_string()),
        state,
        ..InboxItem::default()
    }
}

/// One configured channel's listener in the state the header reads.
fn listener(channel: &str, state: &str) -> ListenerRow {
    ListenerRow {
        channel: channel.to_string(),
        state: state.to_string(),
        ..ListenerRow::default()
    }
}

/// An answer panel open on one open item, with no options so it takes the decision shape.
fn overlay() -> Overlay {
    Overlay {
        item_id: ItemId("a".to_string()),
        options: Vec::new(),
        item: item("a", ItemState::Open),
        phase: Phase::Idle,
        buffer: String::new(),
        caret: 0,
        rerun: None,
    }
}

/// The status bar as the shell draws it: the keys at its left and the bar end at its right, both on
/// the page itself.
fn bar(frame: &mut Frame, area: Rect, state: &State, look: &Look) {
    let status = status_line::bar_parts(state, look, usize::from(area.width), None);
    footer_keys::draw(frame, area, state, look, &status);
}
