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
use bots_tui::components::{footer_keys, header, rule, status_line, too_small};
use bots_tui::ids::{BotId, ItemId, Surface};
use bots_tui::keys::ExitKey;
use bots_tui::model::{InboxItem, ItemState, ListenerRow, RunState};
use bots_tui::state::card::{Card, Opening};
use bots_tui::state::{
    AnswerCall, ChatMode, ExitHint, Finished, Group, Help, LastSaid, Outcome, Overlay, Palette,
    PanelFilter, Payload, Phase, Source, State, StatusLine,
};
use bots_tui::style::look::Look;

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
        // A send that failed after its card was left stands at the right end in the failure ink.
        entry("header", "not sent", 100, 1, |frame, area, look| {
            let mut state = state_on();
            pane_support::land(&mut state, Payload::Inbox(pane_support::inbox_fixture()));
            state.overlay_view.unsent = Some(state.inbox.rows[0].id.clone());
            let _ = header::draw_top_bar(frame, area, &state, look);
        }),
        // For ten seconds after an answer lands the way to take it back stands at the right end.
        entry("header", "take-back offer", 100, 1, |frame, area, look| {
            let mut state = state_on();
            pane_support::land(&mut state, Payload::Inbox(pane_support::inbox_fixture()));
            let item = state.inbox.rows[0].clone();
            state.note_sent(
                &AnswerCall {
                    id: item.id.clone(),
                    text: "approve".to_string(),
                    answers: Vec::new(),
                    scope: None,
                    hold: Some(10),
                    target: None,
                    shown: None,
                },
                item.bot_id.clone(),
            );
            state.note_given(&item.id);
            let _ = header::draw_top_bar(frame, area, &state, look);
        }),
        // Just after an answer was taken back the quiet words stand where the card took the window.
        entry("header", "taken back", 100, 1, |frame, area, look| {
            let mut state = counts();
            state.card = Some(Card::open(
                state.card_facts(&item("a", ItemState::Open)),
                Opening::Asked,
            ));
            state.overlay = Some(overlay());
            state.overlay_view.on_card = true;
            state.last_said.push(LastSaid {
                id: ItemId("a".to_string()),
                bot: "hello".to_string(),
                outcome: Outcome::Answered,
                answer: bots_tui::model::Answer::default(),
                at: state.now,
                taken_back_at: Some(state.now - 1_000),
                page_due: None,
            });
            let _ = header::draw_top_bar(frame, area, &state, look);
        }),
        // A first read of the questions that failed takes the waiting count place in the failure ink.
        entry(
            "header",
            "questions not read",
            100,
            1,
            |frame, area, look| {
                let mut state = counts();
                state.inbox.rows.clear();
                state.inbox.error = Some("bots: inbox --json exited 1: index locked".to_string());
                state.inbox.last_ok_at = None;
                let _ = header::draw_top_bar(frame, area, &state, look);
            },
        ),
        // The only waiting question stands put off, so the right end names the key and Answer.
        entry("header", "put-off answer", 100, 1, |frame, area, look| {
            let mut state = counts();
            state.inbox.rows.retain(|row| row.id.0 == "a");
            state.later_questions = vec![ItemId("a".to_string())];
            let _ = header::draw_top_bar(frame, area, &state, look);
        }),
        // On a row with too little room the failure warning takes the failed count place.
        entry(
            "header",
            "narrow failure swap",
            42,
            1,
            |frame, area, look| {
                let mut state = counts();
                state.status.error = Some("bots: status --json exited 1: index locked".to_string());
                let _ = header::draw_top_bar(frame, area, &state, look);
            },
        ),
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
        // On a tall framed screen the title stands on its own row over a rule.
        entry("rule", "title row", 60, 4, |frame, area, look| {
            let titled = look.titled(true);
            rule::draw(frame, area, &Line::from("Bots 7"), true, true, &titled)
        }),
        // The first-run page keeps the title row and leaves the rule under it out.
        entry("rule", "title row alone", 60, 4, |frame, area, look| {
            let titled = look.titled(true);
            rule::draw(frame, area, &Line::from("Bots 7"), true, false, &titled)
        }),
        // A pane with no title leaves the top rule whole.
        entry("rule", "empty title", 40, 3, |frame, area, look| {
            rule::draw(frame, area, &Line::from(""), false, true, look)
        }),
        // The bots list opens as a layer over the whole page: its title, a heading per group and
        // one row per bot, with a waiting bot's question on the rows under it.
        entry("sidebar", "four bots", 80, 24, |frame, area, look| {
            let lines = bots_tui::screens::bot_panel::list_lines(
                &sidebar_state(),
                look,
                usize::from(area.width),
                usize::from(area.height),
            );
            frame.render_widget(Paragraph::new(lines), area);
        }),
        // A bot whose run ended after the run last seen for it says `new` before its age, and the
        // shown bot's row stands banded beside it, the way the list marks the bot the page shows.
        entry("sidebar", "an unseen run", 80, 24, |frame, area, look| {
            let mut state = unseen_state();
            state.chat_view.bot = Some(BotId("hello".to_string()));
            let lines = bots_tui::screens::bot_panel::list_lines(
                &state,
                look,
                usize::from(area.width),
                usize::from(area.height),
            );
            frame.render_widget(Paragraph::new(lines), area);
        }),
        // A question too long for one row wraps whole on the rows under its bot.
        entry("sidebar", "a long question", 80, 24, |frame, area, look| {
            let mut state = sidebar_state();
            state.inbox.rows.push(InboxItem {
                id: ItemId("long".to_string()),
                bot_id: "nightly-report".to_string(),
                question: "Which channel should the release announcements use, and should the discount line come before the tax line in the receipt mail template?".to_string(),
                state: ItemState::Open,
                at: "2026-11-25T21:12:04.000Z".to_string(),
                ..InboxItem::default()
            });
            let lines = bots_tui::screens::bot_panel::list_lines(
                &state,
                look,
                usize::from(area.width),
                usize::from(area.height),
            );
            frame.render_widget(Paragraph::new(lines), area);
        }),
        // A bot the checkout defines that never ran stands last with its idle mark.
        entry(
            "sidebar",
            "a bot that never ran",
            80,
            24,
            |frame, area, look| {
                let mut state = sidebar_state();
                state.status.rows.rows.push(bots_tui::model::StatusRow {
                    kind: "bot".to_string(),
                    identity: "skilled-scratch/hello".to_string(),
                    bot_id: "zeta-new".to_string(),
                    state: "never-run".to_string(),
                    ..bots_tui::model::StatusRow::default()
                });
                let lines = bots_tui::screens::bot_panel::list_lines(
                    &state,
                    look,
                    usize::from(area.width),
                    usize::from(area.height),
                );
                frame.render_widget(Paragraph::new(lines), area);
            },
        ),
        // Questions in another repository stand under Elsewhere with their count under the name.
        entry("sidebar", "elsewhere rows", 80, 24, |frame, area, look| {
            let mut state = sidebar_state();
            state.status.rows.checkout = Some(bots_tui::model::CheckoutScope {
                waiting_elsewhere: vec![bots_tui::model::WaitingElsewhere {
                    identity: "skilled-scratch/other".to_string(),
                    waiting: 2,
                    checkout: Default::default(),
                }],
                ..bots_tui::model::CheckoutScope::default()
            });
            let lines = bots_tui::screens::bot_panel::list_lines(
                &state,
                look,
                usize::from(area.width),
                usize::from(area.height),
            );
            frame.render_widget(Paragraph::new(lines), area);
        }),
        // A filter on the list names its word and hidden count in the title and the keys row.
        entry("sidebar", "filtered list", 80, 24, |frame, area, look| {
            let mut state = sidebar_state();
            state.panel_filter = Some(PanelFilter::Needs);
            let lines = bots_tui::screens::bot_panel::list_lines(
                &state,
                look,
                usize::from(area.width),
                usize::from(area.height),
            );
            frame.render_widget(Paragraph::new(lines), area);
        }),
        // A filter that keeps no bot gives its groups way to one empty line under the title.
        entry(
            "sidebar",
            "a filter with no match",
            80,
            24,
            |frame, area, look| {
                let mut state = sidebar_state();
                state.inbox.rows.clear();
                state.panel_filter = Some(PanelFilter::Needs);
                let lines = bots_tui::screens::bot_panel::list_lines(
                    &state,
                    look,
                    usize::from(area.width),
                    usize::from(area.height),
                );
                frame.render_widget(Paragraph::new(lines), area);
            },
        ),
        // A folded quiet group shows only its heading with the fold mark and its count.
        entry("sidebar", "a folded group", 80, 24, |frame, area, look| {
            let mut state = sidebar_state();
            state.panel_folded = vec![Group::Idle];
            let lines = bots_tui::screens::bot_panel::list_lines(
                &state,
                look,
                usize::from(area.width),
                usize::from(area.height),
            );
            frame.render_widget(Paragraph::new(lines), area);
        }),
        // A list taller than its window counts the bots above and below the rows in view.
        entry("sidebar", "a scrolled list", 80, 10, |frame, area, look| {
            let mut state = sidebar_state();
            for n in 0..24 {
                state.status.rows.rows.push(bots_tui::model::StatusRow {
                    kind: "bot".to_string(),
                    identity: "skilled-scratch/hello".to_string(),
                    bot_id: format!("b{n:02}"),
                    state: "ok".to_string(),
                    last_run: Some(bots_tui::model::StatusLastRun {
                        dispatched_at: Some("2026-11-25T20:14:04.000Z".to_string()),
                        ..bots_tui::model::StatusLastRun::default()
                    }),
                    ..bots_tui::model::StatusRow::default()
                });
            }
            state.chat_view.bot = Some(BotId("b12".to_string()));
            let lines = bots_tui::screens::bot_panel::list_lines(
                &state,
                look,
                usize::from(area.width),
                usize::from(area.height),
            );
            frame.render_widget(Paragraph::new(lines), area);
        }),
        // A live bypass grant puts the no questions words after the bot name in bold.
        entry(
            "sidebar",
            "a bot with no questions",
            80,
            24,
            |frame, area, look| {
                let mut state = sidebar_state();
                state.grants.rows.push(bots_tui::model::StandingGrant {
                    bot_id: "nightly-report".to_string(),
                    kind: "bypass".to_string(),
                    expires_at: "2026-11-26T21:14:04.000Z".to_string(),
                    ..bots_tui::model::StandingGrant::default()
                });
                let lines = bots_tui::screens::bot_panel::list_lines(
                    &state,
                    look,
                    usize::from(area.width),
                    usize::from(area.height),
                );
                frame.render_widget(Paragraph::new(lines), area);
            },
        ),
        // A working run that died while its child holds the bot reads as needing a look.
        entry(
            "sidebar",
            "a working bot that needs a look",
            80,
            24,
            |frame, area, look| {
                let mut state = sidebar_state();
                pane_support::land(
                    &mut state,
                    Payload::Activity(pane_support::activity_fixture()),
                );
                for row in state
                    .activity
                    .rows
                    .iter_mut()
                    .flat_map(|group| group.rows.iter_mut())
                    .filter(|row| row.bot_id == "archive")
                {
                    row.state = RunState::Working;
                    row.reason = Some("leftover-child".to_string());
                }
                let lines = bots_tui::screens::bot_panel::list_lines(
                    &state,
                    look,
                    usize::from(area.width),
                    usize::from(area.height),
                );
                frame.render_widget(Paragraph::new(lines), area);
            },
        ),
        entry("too_small", "one", 23, 1, too_small::draw),
        // A wide but short terminal names both sizes on the line.
        entry("too_small", "full sizes", 48, 6, too_small::draw),
        // A terminal too narrow for the words keeps only the exit key.
        entry("too_small", "exit key alone", 22, 1, too_small::draw),
        entry("pane_frame", "narrow", 80, 10, |frame, area, look| {
            let separator = look.glyph(|glyphs| glyphs.separator);
            let edge = Line::styled(
                look.glyph(|glyphs| glyphs.rule)
                    .repeat(usize::from(area.width)),
                look.role(|roles| roles.composer_rule),
            );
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
                top: Some(edge.clone()),
                lines: vec![Line::from("  is the release ready?")],
                caret_row: 0,
                caret: 2,
                bottom: Some(edge),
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
        // A pane that does not hold the keys draws its rule and title quiet.
        entry("pane_frame", "unfocused", 80, 6, |frame, area, look| {
            let separator = look.glyph(|glyphs| glyphs.separator);
            let body = Body {
                title: Line::from(format!("hello {separator} 2 messages")),
                lines: vec![
                    Line::from("\u{276f} is the release ready to ship?"),
                    Line::from("\u{25cf} Almost. It waits on the changelog."),
                ],
            };
            paint(frame, area, look, body, None, false, false);
        }),
        // On a tall framed screen the title stands on its own row over a rule.
        entry("pane_frame", "title row", 80, 8, |frame, area, look| {
            let separator = look.glyph(|glyphs| glyphs.separator);
            let titled = look.titled(true);
            let body = Body {
                title: Line::from(format!("hello {separator} 2 messages")),
                lines: vec![
                    Line::from("\u{276f} is the release ready to ship?"),
                    Line::from("\u{25cf} Almost. It waits on the changelog."),
                ],
            };
            paint(frame, area, &titled, body, None, false, true);
        }),
        // The first-run page keeps the title row and leaves the rule under it out.
        entry(
            "pane_frame",
            "title row alone",
            80,
            8,
            |frame, area, look| {
                let separator = look.glyph(|glyphs| glyphs.separator);
                let titled = look.titled(true);
                let body = Body {
                    title: Line::from(format!("hello {separator} 2 messages")),
                    lines: vec![
                        Line::from("\u{276f} is the release ready to ship?"),
                        Line::from("\u{25cf} Almost. It waits on the changelog."),
                    ],
                };
                paint_open(frame, area, &titled, body, None, false, true, false);
            },
        ),
        // A picked row bands its fill across the whole width behind its short line.
        entry("pane_frame", "picked row", 80, 6, |frame, area, look| {
            let separator = look.glyph(|glyphs| glyphs.separator);
            let body = Body {
                title: Line::from(format!("hello {separator} 2 messages")),
                lines: vec![
                    Line::from("first line"),
                    Line::from(ratatui::text::Span::styled(
                        "picked line",
                        look.on(bots_tui::style::look::Surface::Selection)
                            .role(|roles| roles.row_band),
                    )),
                    Line::from("third line"),
                ],
            };
            paint(frame, area, look, body, None, false, true);
        }),
        // A docked panel can leave a pane too short for the input edges.
        entry("pane_frame", "bare input", 80, 4, |frame, area, look| {
            let separator = look.glyph(|glyphs| glyphs.separator);
            let edge = Line::styled(
                look.glyph(|glyphs| glyphs.rule)
                    .repeat(usize::from(area.width)),
                look.role(|roles| roles.composer_rule),
            );
            let body = Body {
                title: Line::from(format!("hello {separator} 2 messages")),
                lines: vec![Line::from("\u{276f} is the release ready to ship?")],
            };
            let composer = Composer {
                top: Some(edge.clone()),
                lines: vec![Line::from("  is the release ready?")],
                caret_row: 0,
                caret: 2,
                bottom: Some(edge),
            };
            paint(frame, area, look, body, Some(composer), false, true);
        }),
        // A pane under three rows draws no rules at all.
        entry("pane_frame", "too short", 80, 2, |frame, area, look| {
            let separator = look.glyph(|glyphs| glyphs.separator);
            let body = Body {
                title: Line::from(format!("hello {separator} 2 messages")),
                lines: vec![
                    Line::from("\u{276f} is the release ready to ship?"),
                    Line::from("\u{25cf} Almost. It waits on the changelog."),
                ],
            };
            paint(frame, area, look, body, None, false, true);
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
        // A run that just finished done names its bot and done at the right end for five seconds.
        entry(
            "status_line",
            "finished done",
            80,
            1,
            |frame, area, look| {
                let mut state = activity_state();
                state.finished = Some(Finished {
                    bot: "hello".to_string(),
                    state: RunState::Done,
                    more: 0,
                    until: state.now + 5_000,
                });
                bar(frame, area, &state, look)
            },
        ),
        // A run that just failed names its bot and failed with the failed sign and a more count.
        entry(
            "status_line",
            "finished failed",
            80,
            1,
            |frame, area, look| {
                let mut state = activity_state();
                state.finished = Some(Finished {
                    bot: "hello".to_string(),
                    state: RunState::Failed,
                    more: 2,
                    until: state.now + 5_000,
                });
                bar(frame, area, &state, look)
            },
        ),
        // A failed send on a short body keeps its resend key on this row with the failure words.
        entry(
            "status_line",
            "failure with resend key",
            80,
            1,
            |frame, area, look| {
                let mut state = activity_state();
                state.last_error = Some(StatusLine {
                    source: Source::ChatSend,
                    text: "bots: quota-spent".to_string(),
                });
                state.size = bots_tui::state::Size { cols: 80, rows: 10 };
                state.chat_view.bot = Some(BotId("hello".to_string()));
                state.chat_view.mode = ChatMode::Typing;
                state.chat_view.draft = "ship it".to_string();
                state.chat_view.notice_target = Some((BotId("hello".to_string()), None));
                state.help = Some(Help::default());
                bar(frame, area, &state, look)
            },
        ),
        // A stale warning the header line had no room for stands here in the stale ink.
        entry(
            "status_line",
            "overflow stale",
            80,
            1,
            |frame, area, look| {
                let state = activity_state();
                let status =
                    status_line::bar_parts(&state, look, usize::from(area.width), Some("stale 2m"));
                footer_keys::draw(frame, area, &state, look, &status);
            },
        ),
        // A failure warning the header line had no room for stands here in the failure ink.
        entry(
            "status_line",
            "overflow failed",
            80,
            1,
            |frame, area, look| {
                let state = activity_state();
                let status = status_line::bar_parts(
                    &state,
                    look,
                    usize::from(area.width),
                    Some("status failed"),
                );
                footer_keys::draw(frame, area, &state, look, &status);
            },
        ),
        // A long failure drops its speaker first so the cause keeps the room the row has left.
        entry(
            "status_line",
            "failure without speaker",
            80,
            1,
            |frame, area, look| {
                let mut state = activity_state();
                state.last_error = Some(StatusLine {
                    source: Source::Shell,
                    text: "bots-ui: while reading the inbox the index stayed locked and \
                           no question could be listed"
                        .to_string(),
                });
                bar(frame, area, &state, look)
            },
        ),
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
        // A conversation page names its place and its last run on two quiet rows.
        entry("footer_keys", "conversation", 80, 2, |frame, area, look| {
            let mut state = state_on();
            state.chat_view.bot = Some(BotId("hello".to_string()));
            state.checkout = Some("skilled-scratch".to_string());
            state.branch = Some("main".to_string());
            state.steps.bot = Some(BotId("hello".to_string()));
            state.steps.usage_records = vec![bots_tui::model::StepRecord {
                record: "usage".to_string(),
                scope: Some("run".to_string()),
                tokens_in: Some(92_000),
                tokens_out: Some(238),
                cost_usd: Some(0.42),
                ..bots_tui::model::StepRecord::default()
            }];
            state.steps.run = Some(bots_tui::model::StepRecord {
                record: "run".to_string(),
                model: Some("cli-pi/opus-4.5-20261201".to_string()),
                ..bots_tui::model::StepRecord::default()
            });
            let lines = footer_keys::page_footer(&state, look, usize::from(area.width));
            frame.render_widget(Paragraph::new(lines), area);
        }),
        // A failed read replaces the place words on the first conversation row.
        entry("footer_keys", "warning", 80, 2, |frame, area, look| {
            let mut state = state_on();
            state.chat_view.bot = Some(BotId("hello".to_string()));
            state.checkout = Some("skilled-scratch".to_string());
            state.branch = Some("main".to_string());
            state.status.error = Some("index locked".to_string());
            let lines = footer_keys::page_footer(&state, look, usize::from(area.width));
            frame.render_widget(Paragraph::new(lines), area);
        }),
        // Another bot that waits puts its cue at the right edge of the place row.
        entry("footer_keys", "waiting cue", 80, 2, |frame, area, look| {
            let mut state = state_on();
            state.chat_view.bot = Some(BotId("hello".to_string()));
            state.checkout = Some("skilled-scratch".to_string());
            state.branch = Some("main".to_string());
            state.inbox.rows = vec![InboxItem {
                id: ItemId("cue".to_string()),
                bot_id: "digest".to_string(),
                question: "Which digest should ship?".to_string(),
                state: ItemState::Open,
                at: "2026-11-25T21:12:04.000Z".to_string(),
                ..InboxItem::default()
            }];
            let lines = footer_keys::page_footer(&state, look, usize::from(area.width));
            frame.render_widget(Paragraph::new(lines), area);
        }),
        // The health sheet holds the keys and names its ids key on the bar.
        entry("footer_keys", "health", 80, 2, |frame, area, look| {
            let mut state = state_on();
            state.health = Some(bots_tui::state::Health::default());
            footer_keys::draw(frame, area, &state, look, &[])
        }),
        // The live view holds the keys while its run works.
        entry("footer_keys", "live", 80, 2, |frame, area, look| {
            let mut state = state_on();
            state.live = Some(bots_tui::state::LiveView {
                picked: Some(1),
                ..bots_tui::state::LiveView::default()
            });
            state.steps.run = Some(bots_tui::model::StepRecord::default());
            footer_keys::draw(frame, area, &state, look, &[])
        }),
        // A stop that is asked takes the bar until the operator answers it.
        entry("footer_keys", "stop asking", 80, 2, |frame, area, look| {
            let mut state = state_on();
            state.chat_view.bot = Some(BotId("hello".to_string()));
            state.timelines.stop_asks = Some("hello".to_string());
            footer_keys::draw(frame, area, &state, look, &[])
        }),
        // At the narrowest width the chip gives way and the first key with Esc stay.
        entry("footer_keys", "no chip", 24, 2, |frame, area, look| {
            footer_keys::draw(frame, area, &state_on(), look, &[])
        }),
        // A take-back ask holds a long first key, so its Esc loses the word Keep.
        entry("footer_keys", "bare Esc", 24, 2, |frame, area, look| {
            let mut state = state_on();
            state.permissions = Some(bots_tui::state::permissions::PermissionsPage {
                asking: Some("grant-1".to_string()),
                ..bots_tui::state::permissions::PermissionsPage::default()
            });
            footer_keys::draw(frame, area, &state, look, &[])
        }),
        // The steps bar keeps its chip at a middle width and shortens two hints.
        entry(
            "footer_keys",
            "shortened words",
            60,
            2,
            |frame, area, look| {
                let mut state = state_on();
                state.live = Some(bots_tui::state::LiveView {
                    picked: Some(1),
                    ..bots_tui::state::LiveView::default()
                });
                state.steps.run = Some(bots_tui::model::StepRecord::default());
                state.steps.end = Some(bots_tui::model::StepRecord::default());
                footer_keys::draw(frame, area, &state, look, &[])
            },
        ),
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
/// A state at a whole 140x40 frame whose status read names the fixture's four bots and whose
/// inbox read holds the fixture's open items, so the bots list draws real rows.
fn sidebar_state() -> State {
    let mut state = pane_support::base(140, 40);
    pane_support::land(&mut state, Payload::Inbox(pane_support::inbox_fixture()));
    state
}

/// The list of bots with every last run seen but the one of `archive`, which ended after the run
/// last seen for it.
fn unseen_state() -> State {
    let mut state = sidebar_state();
    bots_tui::state::baseline_seen(&mut state);
    if let Some(entry) = state.seen_runs.iter_mut().find(|(bot, _)| bot == "archive") {
        entry.1 = String::new();
    }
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
