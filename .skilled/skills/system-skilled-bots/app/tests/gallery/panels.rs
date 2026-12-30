// ───────────────────────────────────────────────────────────────────
// MODULE: Panel Gallery Entries
// ───────────────────────────────────────────────────────────────────

//! The panels over the body: `panel`, `palette_panel`, `palette_confirm`, `help_panel`,
//! `health_page`, `permissions_page` and `elsewhere_page`.
//! The help panel measures their own rectangle from the state's size, so every
//! entry sizes its state for the frame its area comes from and draws into that frame's body band.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::widgets::Paragraph;
use ratatui::Frame;

use bots_tui::components::{
    elsewhere_page, health_page, help_panel, palette_confirm, palette_panel, panel,
    permissions_page,
};
use bots_tui::ids::{BotId, ItemId};
use bots_tui::model::{
    CheckoutScope, InboxItem, ItemState, KeptTree, QuestionFacts, RunDelivery, RunDetail, RunEntry,
    RunExit, StandingGrant, TimelineEntry, TimelinePayload, WaitingElsewhere,
};
use bots_tui::state::permissions::{ElsewherePage, PermissionsPage, TakenBack};
use bots_tui::state::Health;
use bots_tui::state::{palette_listed, Help, Palette, Payload, RunRead, Shown, State, Verb};
use bots_tui::style::look::Look;
use bots_tui::style::metrics::CHROME_ROWS;

use crate::pane_support;
use crate::Entry;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The columns a panel part draws in, the mockup's narrow frame.
const PANEL_COLS: u16 = 80;

/// The body rows a panel part draws in, the rows the mockup's narrow frame leaves it.
const BODY_ROWS: u16 = 17;

/// The rows a state is sized for, the body plus the chrome rows the bands around it take.
const FRAME_ROWS: u16 = BODY_ROWS + CHROME_ROWS;

/// The columns of the box states, wide enough for a title and both counts on their own edges.
const BOX_COLS: u16 = 40;

/// The rows of the box states, the two borders and the rows the box holds.
const BOX_ROWS: u16 = 7;

/// The rows of the short body the scrolled command menu draws in.
const MENU_ROWS: u16 = 10;

/// The rows of the short body the scrolled help panel draws in.
const SHORT_ROWS: u16 = 8;

/// The first text row the scrolled help panel shows.
const SCROLLED_HELP: usize = 2;

/// The columns of the narrow pass confirm, the width a phone held flat draws it in.
const PASS_COLS: u16 = 24;

/// The rows of a body too short for a docked panel rule.
const BARE_ROWS: u16 = 5;

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Every state of the panels this file owns, one entry per state of each component.
pub fn entries() -> Vec<Entry> {
    let mut entries = boxes();
    entries.extend(palettes());
    entries.extend(confirms());
    entries.extend(helps());
    entries.extend(health_pages());
    entries.extend(sheets());
    entries
}

/// The box states and the docked form: the plain frame, the frame naming the rows it hides above,
/// below and on both of its edges, and one rule over raised rows.
fn boxes() -> Vec<Entry> {
    vec![
        entry("panel", "plain", BOX_COLS, BOX_ROWS, |frame, area, look| {
            boxed(frame, area, look, 0, 0)
        }),
        entry("panel", "above", BOX_COLS, BOX_ROWS, |frame, area, look| {
            boxed(frame, area, look, 2, 0)
        }),
        entry("panel", "below", BOX_COLS, BOX_ROWS, |frame, area, look| {
            boxed(frame, area, look, 0, 3)
        }),
        entry("panel", "both", BOX_COLS, BOX_ROWS, |frame, area, look| {
            boxed(frame, area, look, 2, 3)
        }),
        // A panel docked at the foot opens on one rule, and its rows stand under it raised.
        entry("panel", "docked", BOX_COLS, BOX_ROWS, docked),
    ]
}

/// The command menu states: every command, a narrowed list, a miss, a list no row arms, a window
/// scrolled to the row Enter would run, a refusal, a panel too short for its confirm line, a
/// shrunken head and the runs of the shown bot.
fn palettes() -> Vec<Entry> {
    vec![
        menu_entry("all", |frame, area, look| {
            let state = menu_state("", PANEL_COLS, FRAME_ROWS);
            palette_panel::draw_palette(frame, area, &state, look)
        }),
        // A word-start match is the command the operator is typing, so the border names its
        // position in the narrowed list.
        menu_entry("filtered", |frame, area, look| {
            let state = menu_state("r", PANEL_COLS, FRAME_ROWS);
            palette_panel::draw_palette(frame, area, &state, look)
        }),
        // A filter that matches nothing says so, so an empty panel never reads as a slow one.
        menu_entry("no match", |frame, area, look| {
            let state = menu_state("zzz", PANEL_COLS, FRAME_ROWS);
            palette_panel::draw_palette(frame, area, &state, look)
        }),
        // A match inside a word arms no row, so Enter sends nothing until an arrow arms one.
        menu_entry("none armed", |frame, area, look| {
            let state = menu_state("able", PANEL_COLS, FRAME_ROWS);
            palette_panel::draw_palette(frame, area, &state, look)
        }),
        // The window follows the selection, so the last row keeps its own line at the bottom.
        entry(
            "palette_panel",
            "scrolled",
            PANEL_COLS,
            MENU_ROWS,
            |frame, area, look| {
                let state = inbox_menu_state(PANEL_COLS, MENU_ROWS + CHROME_ROWS);
                palette_panel::draw_palette(frame, area, &state, look)
            },
        ),
        // A refused ask keeps its line in the menu and says why under the filter line.
        menu_entry("refusal", |frame, area, look| {
            let mut state = menu_state("ask", PANEL_COLS, FRAME_ROWS);
            if let Some(palette) = state.palette.as_mut() {
                palette.refusal = Some("name a bot first: ask @bot <text>".to_string());
            }
            palette_panel::draw_palette(frame, area, &state, look)
        }),
        // A pass confirm too long for a low narrow panel gives way to the taller note.
        entry(
            "palette_panel",
            "make the window taller",
            PASS_COLS,
            6,
            |frame, area, look| {
                let state = pass_state(PASS_COLS, 8);
                palette_panel::draw_palette(frame, area, &state, look)
            },
        ),
        // A confirm line that fits only alone leaves the title alone over its rows.
        entry(
            "palette_panel",
            "short head",
            PASS_COLS,
            7,
            |frame, area, look| {
                let state = pass_state(PASS_COLS, 9);
                palette_panel::draw_palette(frame, area, &state, look)
            },
        ),
        // The shown bot has runs, so the menu names each by its age with its standing mark.
        menu_entry("run entries", |frame, area, look| {
            let state = run_menu_state();
            palette_panel::draw_palette(frame, area, &state, look)
        }),
    ]
}

/// The confirm rows under the menu entries, whole in the palette and as the narrow forms the
/// caller hands this part.
fn confirms() -> Vec<Entry> {
    vec![
        entry(
            "palette_confirm",
            "in the palette",
            PANEL_COLS,
            BODY_ROWS,
            |frame, area, look| {
                let mut state = menu_state("", PANEL_COLS, FRAME_ROWS);
                if let Some(palette) = state.palette.as_mut() {
                    palette.confirm = Some((Verb::Run, BotId("digest".to_string())));
                }
                palette_panel::draw_palette(frame, area, &state, look)
            },
        ),
        // Where the confirm rows cannot stand whole the caller hands this part the taller note.
        entry(
            "palette_confirm",
            "taller",
            PASS_COLS,
            2,
            |frame, area, look| {
                let style = look.role(|roles| roles.row);
                let lines = palette_confirm::text_lines(
                    bots_tui::layout::palette::TALLER,
                    usize::from(area.width).saturating_sub(2),
                    style,
                );
                frame.render_widget(Paragraph::new(lines), area);
            },
        ),
        // A long pass confirm at a narrow panel width wraps so the command reads whole.
        entry(
            "palette_confirm",
            "wrapped",
            PASS_COLS,
            8,
            |frame, area, look| {
                let state = pass_state(PASS_COLS, FRAME_ROWS);
                let text = bots_tui::layout::palette::confirm_line(&state)
                    .expect("the pass confirm line stands");
                let style = look.role(|roles| roles.row);
                let lines = palette_confirm::text_lines(
                    &text,
                    usize::from(area.width).saturating_sub(2),
                    style,
                );
                frame.render_widget(Paragraph::new(lines), area);
            },
        ),
    ]
}

/// The help panel states: the whole list, a list scrolled by its own keys in a short body, the
/// keys stacked on a narrow terminal and a body too short for the panel rule.
fn helps() -> Vec<Entry> {
    vec![
        entry(
            "help_panel",
            "whole",
            PANEL_COLS,
            BODY_ROWS,
            |frame, area, look| {
                let mut state = pane_support::base(PANEL_COLS, FRAME_ROWS);
                state.help = Some(Help::default());
                help_panel::draw_help(frame, area, &state, look)
            },
        ),
        // The inbox tab lists the prompt keys as well, so a short body shows part of the list and
        // the border counts the rows on both sides of the view.
        entry(
            "help_panel",
            "scrolled",
            PANEL_COLS,
            SHORT_ROWS,
            |frame, area, look| {
                let rows = SHORT_ROWS + CHROME_ROWS;
                let mut state = pane_support::base(PANEL_COLS, rows);
                state.help = Some(Help {
                    scroll: SCROLLED_HELP,
                });
                help_panel::draw_help(frame, area, &state, look)
            },
        ),
        // Below the narrow width each key stands over its words, two cells in.
        entry(
            "help_panel",
            "narrow",
            40,
            BODY_ROWS,
            |frame, area, look| {
                let mut state = pane_support::base(40, FRAME_ROWS);
                state.help = Some(Help::default());
                help_panel::draw_help(frame, area, &state, look)
            },
        ),
        // A panel docked above the input can take a body under six rows on a frame that still
        // draws, so it starts with its section row and draws no rule.
        entry(
            "help_panel",
            "no rule",
            PANEL_COLS,
            BARE_ROWS,
            |frame, area, look| {
                let mut state = pane_support::base(PANEL_COLS, 12);
                state.help = Some(Help::default());
                help_panel::draw_help(frame, area, &state, look)
            },
        ),
    ]
}

/// The health page states: the fixture's bots, two of them held and one with a launchd job not
/// loaded, beside a listener that is down; the calm line when nothing needs a look; one run
/// detail, the settings, a failed first read and the same blocks with their ids named.
fn health_pages() -> Vec<Entry> {
    vec![
        entry(
            "health_page",
            "blocks",
            PANEL_COLS,
            BODY_ROWS,
            |frame, area, look| {
                let mut state = pane_support::base(PANEL_COLS, FRAME_ROWS);
                if let Some(listener) = state.status.rows.listeners.first_mut() {
                    listener.state = "down".to_string();
                }
                state.health = Some(Health::default());
                health_page::draw_health(frame, area, &state, look)
            },
        ),
        entry(
            "health_page",
            "calm",
            PANEL_COLS,
            BODY_ROWS,
            |frame, area, look| {
                let mut state = pane_support::base(PANEL_COLS, FRAME_ROWS);
                for row in &mut state.status.rows.rows {
                    row.state = "ok".to_string();
                    row.flags = vec!["ok".to_string()];
                    row.held_by = None;
                    row.launchd.clear();
                    row.last_run = None;
                }
                state.health = Some(Health::default());
                health_page::draw_health(frame, area, &state, look)
            },
        ),
        // One failed run opened whole under its title and rules, with what it left behind.
        entry(
            "health_page",
            "run detail",
            PANEL_COLS,
            BODY_ROWS,
            |frame, area, look| {
                let detail = RunDetail {
                    run_id: "20261125T210404Z-e7d1c0a5".to_string(),
                    bot_id: "hello".to_string(),
                    source: "schedule".to_string(),
                    dispatched_at: "2026-11-25T21:04:04.000Z".to_string(),
                    exit: RunExit {
                        reason: "timeout".to_string(),
                        class: Some("budget".to_string()),
                        detail: Some("ran past 30 minutes".to_string()),
                        refusal: None,
                    },
                    duration_minutes: Some(30.0),
                    cost_usd: Some(0.0123),
                    delivery: vec![RunDelivery {
                        channel: "telegram".to_string(),
                        target: "ops".to_string(),
                        state: "delivered".to_string(),
                        evidence: None,
                    }],
                    run_folder: "/state/runs/20261125T210404Z-e7d1c0a5".to_string(),
                    worktree: Some(KeptTree {
                        path: "/trees/hello-1".to_string(),
                        branch: Some("bots/hello-1".to_string()),
                        kept_reason: Some("dirty".to_string()),
                        diff_stat: Some("2 files changed".to_string()),
                    }),
                    answer: Some("Partial notes before the timeout.".to_string()),
                    ..RunDetail::default()
                };
                let mut state = pane_support::base(PANEL_COLS, FRAME_ROWS);
                state.health = Some(Health {
                    run: Some(RunRead {
                        run_id: detail.run_id.clone(),
                        detail: Some(detail),
                        error: None,
                    }),
                    ..Health::default()
                });
                health_page::draw_health(frame, area, &state, look)
            },
        ),
        // The same sheet under its settings title, one row for each setting.
        entry(
            "health_page",
            "settings",
            PANEL_COLS,
            BODY_ROWS,
            |frame, area, look| {
                let mut state = pane_support::base(PANEL_COLS, FRAME_ROWS);
                state.health = Some(Health {
                    settings: true,
                    ..Health::default()
                });
                health_page::draw_health(frame, area, &state, look)
            },
        ),
        // No read ever landed and the first one failed, so one note line stands alone.
        entry(
            "health_page",
            "read failed",
            PANEL_COLS,
            BODY_ROWS,
            |frame, area, look| {
                let mut state = pane_support::base(PANEL_COLS, FRAME_ROWS);
                state.status.rows.rows.clear();
                state.status.last_ok_at = None;
                state.status.error = Some("bots: status --json exited 1: index locked".to_string());
                state.health = Some(Health::default());
                health_page::draw_health(frame, area, &state, look)
            },
        ),
        // The blocks with their holder and job ids named, as the ids key asks for. The taller
        // body keeps the last block and its job line in view beside the holder ids.
        entry(
            "health_page",
            "ids shown",
            PANEL_COLS,
            BODY_ROWS + 3,
            |frame, area, look| {
                let mut state = pane_support::base(PANEL_COLS, BODY_ROWS + 3 + CHROME_ROWS);
                if let Some(listener) = state.status.rows.listeners.first_mut() {
                    listener.state = "down".to_string();
                }
                state.health = Some(Health {
                    ids: true,
                    ..Health::default()
                });
                health_page::draw_health(frame, area, &state, look)
            },
        ),
    ]
}

/// The permissions page with one that stands, with none, before its first read lands, after a
/// failed read, with one that ended, while a take back is asked about and after one, and the
/// page of a repository that holds a question, knows its folder or holds none waiting.
fn sheets() -> Vec<Entry> {
    let page = |state: &'static str, rows: Vec<StandingGrant>| {
        entry(
            "permissions_page",
            state,
            PANEL_COLS,
            BODY_ROWS,
            move |frame, area, look| {
                let mut state = sheet_state();
                let mut page = PermissionsPage::default();
                page.list.rows.clone_from(&rows);
                page.list.last_ok_at = Some(state.now);
                state.permissions = Some(page);
                permissions_page::draw(frame, area, &state, look);
            },
        )
    };
    let elsewhere =
        |name: &'static str, waiting_elsewhere: Vec<WaitingElsewhere>, home: Option<String>| {
            entry(
                "elsewhere_page",
                name,
                PANEL_COLS,
                BODY_ROWS,
                move |frame, area, look| {
                    let mut state = sheet_state();
                    state.status.rows.checkout = Some(CheckoutScope {
                        waiting_elsewhere: waiting_elsewhere.clone(),
                        ..CheckoutScope::default()
                    });
                    state.elsewhere = Some(ElsewherePage {
                        identity: "acme/shop".to_string(),
                        home: home.clone(),
                    });
                    elsewhere_page::draw(frame, area, &state, look);
                },
            )
        };
    vec![
        page("listed", vec![standing()]),
        page("empty", Vec::new()),
        // The first read failed and no list ever landed, so the page stops at its warning.
        entry(
            "permissions_page",
            "read failed",
            PANEL_COLS,
            BODY_ROWS,
            |frame, area, look| {
                let mut state = sheet_state();
                let mut page = PermissionsPage::default();
                page.list.error = Some("bots: grants --json exited 1: index locked".to_string());
                state.permissions = Some(page);
                permissions_page::draw(frame, area, &state, look);
            },
        ),
        // The page opened before its first read landed, so one reading line stands.
        entry(
            "permissions_page",
            "reading",
            PANEL_COLS,
            BODY_ROWS,
            |frame, area, look| {
                let mut state = sheet_state();
                state.permissions = Some(PermissionsPage::default());
                permissions_page::draw(frame, area, &state, look);
            },
        ),
        // One that stands and one that ended, the ended one faint under its heading.
        page("ended", vec![standing(), ended_grant()]),
        // The picked block asks whether to take it back before anything is sent.
        entry(
            "permissions_page",
            "take-back ask",
            PANEL_COLS,
            BODY_ROWS,
            |frame, area, look| {
                let mut state = sheet_state();
                let mut page = PermissionsPage::default();
                page.list.rows = vec![standing()];
                page.list.last_ok_at = Some(state.now);
                page.asking = Some("hello.delete".to_string());
                state.permissions = Some(page);
                permissions_page::draw(frame, area, &state, look);
            },
        ),
        // The take back went through, so a done foot row stands at the page bottom.
        entry(
            "permissions_page",
            "taken back",
            PANEL_COLS,
            BODY_ROWS,
            |frame, area, look| {
                let mut state = sheet_state();
                let mut page = PermissionsPage::default();
                page.list.rows = vec![ended_grant()];
                page.list.last_ok_at = Some(state.now);
                page.outcome = Some(TakenBack::AsksAgain {
                    bot: "hello".to_string(),
                });
                state.permissions = Some(page);
                permissions_page::draw(frame, area, &state, look);
            },
        ),
        // The take back failed, so a failed foot row stands at the page bottom instead.
        entry(
            "permissions_page",
            "take-back failed",
            PANEL_COLS,
            BODY_ROWS,
            |frame, area, look| {
                let mut state = sheet_state();
                let mut page = PermissionsPage::default();
                page.list.rows = vec![standing()];
                page.list.last_ok_at = Some(state.now);
                page.outcome = Some(TakenBack::Failed);
                state.permissions = Some(page);
                permissions_page::draw(frame, area, &state, look);
            },
        ),
        elsewhere(
            "waiting",
            vec![WaitingElsewhere {
                identity: "acme/shop".to_string(),
                waiting: 2,
                checkout: Default::default(),
            }],
            None,
        ),
        // The folder is known, so its cd command stands under the direction line.
        elsewhere(
            "known folder",
            vec![WaitingElsewhere {
                identity: "acme/shop".to_string(),
                waiting: 2,
                checkout: Some("/Users/ada/code/shop".to_string()),
            }],
            Some("/Users/ada".to_string()),
        ),
        // Nothing waits there any more, so the title stands alone.
        elsewhere("none waiting", Vec::new(), None),
    ]
}

/// A state sized for the frame a page's body band comes from.
fn sheet_state() -> State {
    let mut state = State::default();
    state.size.cols = PANEL_COLS;
    state.size.rows = FRAME_ROWS;
    state
}

/// One permission of a bot for one command.
fn standing() -> StandingGrant {
    StandingGrant {
        grant_id: "hello.delete".to_string(),
        bot_id: "hello".to_string(),
        kind: "delete".to_string(),
        expires_at: "2099-01-01T00:00:00.000Z".to_string(),
        covers: Some("action".to_string()),
        action: Some(r#"{"command":"rm -r tmp/cache"}"#.to_string()),
        state: Some("active".to_string()),
        ..StandingGrant::default()
    }
}

/// One permission of the same bot that already ended by being taken back.
fn ended_grant() -> StandingGrant {
    StandingGrant {
        grant_id: "hello.delete-old".to_string(),
        bot_id: "hello".to_string(),
        kind: "delete".to_string(),
        expires_at: "1970-01-01T00:00:00.000Z".to_string(),
        covers: Some("action".to_string()),
        action: Some(r#"{"command":"rm -r tmp/cache"}"#.to_string()),
        state: Some("ended".to_string()),
        ended_because: Some("taken-back".to_string()),
        ..StandingGrant::default()
    }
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

/// One command menu entry, its state sized for the frame the menu is measured against.
fn menu_entry(state: &'static str, draw: impl Fn(&mut Frame, Rect, &Look) + 'static) -> Entry {
    entry("palette_panel", state, PANEL_COLS, BODY_ROWS, draw)
}

/// Draws the panel frame with a row of its own inside it, so the counts read against a box in use.
fn boxed(frame: &mut Frame, area: Rect, look: &Look, above: usize, below: usize) {
    let style = look.role(|roles| roles.panel);
    let block = panel::block(look, " Approval ", above, below, style);
    let inner = block.inner(area);
    frame.render_widget(block, area);
    frame.render_widget(Paragraph::new("status   ready").style(style), inner);
}

/// Draws the docked form with a row of its own under the rule, so the raised rows read in use.
fn docked(frame: &mut Frame, area: Rect, look: &Look) {
    let (rows, raised) = panel::raise(frame, area, 1, look);
    let edge = Rect { height: 1, ..area };
    frame.render_widget(Paragraph::new(panel::rule_line(look, area.width)), edge);
    let style = raised.role(|roles| roles.row);
    frame.render_widget(Paragraph::new("status   ready").style(style), rows);
}

/// A state at the given frame size whose open menu sits over the routines list, narrowed by a
/// filter.
///
/// The routines tab names one bot on its selected row, so the menu lists the six verbs that bot
/// answers to beside the bot command and the filter.
fn menu_state(filter: &str, cols: u16, rows: u16) -> State {
    let mut state = pane_support::base(cols, rows);
    pane_support::land(
        &mut state,
        Payload::Routines(pane_support::routines_fixture()),
    );
    state.chat_view.bot = state
        .routines
        .rows
        .first()
        .map(|routine| routine.bot_id.clone());
    state.palette = Some(Palette {
        filter: filter.to_string(),
        ..Palette::default()
    });
    state
}

/// A state at a short frame whose open menu sits over the inbox list with its last row selected,
/// so the window shows the rows above the one Enter runs.
fn inbox_menu_state(cols: u16, rows: u16) -> State {
    let mut state = pane_support::base(cols, rows);
    pane_support::land(&mut state, Payload::Inbox(pane_support::inbox_fixture()));
    state.palette = Some(Palette::default());
    let last = palette_listed(&state).len().saturating_sub(1);
    if let Some(palette) = state.palette.as_mut() {
        palette.selected = last;
    }
    state
}

/// A state whose menu waits on the pass for one long question of the shown bot.
fn pass_state(cols: u16, rows: u16) -> State {
    let mut state = menu_state("", cols, rows);
    let question = InboxItem {
        id: ItemId("pass-question".to_string()),
        bot_id: "digest".to_string(),
        question: "Delete every old build folder in this workspace?".to_string(),
        state: ItemState::Open,
        facts: QuestionFacts {
            asks: Some("approval".to_string()),
            ..QuestionFacts::default()
        },
        ..InboxItem::default()
    };
    // The menu offers the pass only on a question whose card was read to its end.
    let facts = state.card_facts(&question);
    state.overlay_view.read_whole.push(facts);
    state.inbox.rows.push(question);
    if let Some(palette) = state.palette.as_mut() {
        palette.pass = Some(ItemId("pass-question".to_string()));
    }
    state
}

/// A menu state narrowed to runs, with one done run and one failed run in the shown timeline.
fn run_menu_state() -> State {
    let mut state = menu_state("run", PANEL_COLS, FRAME_ROWS);
    let run = |at: &str, id: &str, word: &str, reason: &str, minutes: u64| {
        TimelineEntry::Run(RunEntry {
            at: at.to_string(),
            run_id: Some(id.to_string()),
            state: word.to_string(),
            duration_ms: Some(minutes * 60_000),
            reason: Some(reason.to_string()),
            ..RunEntry::default()
        })
    };
    state.timelines.by_bot.insert(
        "digest".to_string(),
        Shown {
            payload: Some(TimelinePayload {
                entries: vec![
                    run(
                        "2026-11-25T20:14:04.000Z",
                        "20261125T201404Z-11111111",
                        "done",
                        "converged",
                        12,
                    ),
                    run(
                        "2026-11-25T21:04:04.000Z",
                        "20261125T210404Z-22222222",
                        "failed",
                        "timeout",
                        30,
                    ),
                ],
                ..TimelinePayload::default()
            }),
            ..Shown::default()
        },
    );
    state
}
