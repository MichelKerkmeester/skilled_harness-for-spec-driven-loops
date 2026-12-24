// ───────────────────────────────────────────────────────────────────
// MODULE: Chat Gallery Entries
// ───────────────────────────────────────────────────────────────────

//! The chat tab: `composer`, `highlight`, `markdown`, `scroll_marker`, `slash_list`, `turn` and
//! `working_line`.
//! Every entry hands the component the area it draws in, so an entry at the size a part needs
//! reads the way the pane reads it.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::text::Line;
use ratatui::widgets::Paragraph;
use ratatui::Frame;

use bots_tui::components::composer::chat_composer_block;
use bots_tui::components::highlight::code_spans;
use bots_tui::components::markdown::md_spans;
use bots_tui::components::scroll_marker::{below_line, earlier_line, newer_line};
use bots_tui::components::slash_list;
use bots_tui::components::turn::text_line;
use bots_tui::components::welcome::{welcome_rows, Form};
use bots_tui::components::working_line;
use bots_tui::ids::{BotId, Surface};
use bots_tui::layout::chat::{chat_composer_framed, chat_turn_lines};
use bots_tui::layout::slash_list::list_rows;
use bots_tui::model::{Message, Role, Transcript};
use bots_tui::state::{ChatMode, ChatSending, Palette, Payload, Size, State};
use bots_tui::style::look::Look;
use bots_tui::text::markdown::render;

use crate::chat_support::{self, hello, now};
use crate::Entry;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The rows of the frame state every part is built at, tall enough for a framed composer.
const STATE_ROWS: u16 = 24;

/// The rows of the short body state, where the composer draws one bare row and no rules.
const SHORT_ROWS: u16 = 10;

/// The fixture instant of a turn's message, a week before the clock every gallery state draws
/// against, so the facts line under it names a whole day age.
const WEEK_AGO: &str = "2026-11-18T21:14:04.000Z";

/// The columns a transcript line draws in, enough for a turn's text and its facts line whole.
const LINE_COLS: u16 = 70;

/// The columns the composer draws in at the width the mockups use.
const COMPOSER_COLS: u16 = 80;

/// The rows a framed composer takes: its frame's two edges and the one row a draft of one row
/// needs.
const COMPOSER_ROWS: u16 = 3;

/// The rows a framed composer takes when its draft needs more rows than the six it draws.
const COMPOSER_SCROLLED_ROWS: u16 = 9;

/// The columns a newer marker's full form needs.
const NEWER_FULL_COLS: u16 = 40;

/// The columns a newer marker's shortened form needs, and its full form does not.
const NEWER_SHORT_COLS: u16 = 20;

/// The columns a newer marker draws in when only its count fits.
const NEWER_BARE_COLS: u16 = 8;

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// One gallery entry: the component it belongs to, the state it draws and the area it draws in.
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

/// Draws the lines a component returns at the top of the area, cut to the area's own edges.
fn lines(frame: &mut Frame, area: Rect, rows: Vec<Line<'static>>) {
    frame.render_widget(Paragraph::new(rows), area);
}

/// A chat state of the given size whose transcript holds the given messages, oldest first.
fn transcript_state(cols: u16, rows: u16, messages: Vec<Message>) -> State {
    let mut state = chat_support::base(cols, rows);
    chat_support::land(
        &mut state,
        Surface::Chat,
        Payload::Chat(Transcript {
            messages,
            ..Transcript::default()
        }),
    );
    state
}

/// The fixture transcript state a turn is drawn from.
fn turn_state(messages: Vec<Message>) -> State {
    transcript_state(LINE_COLS, STATE_ROWS, messages)
}

/// One message of the fixture transcript, written by ada to the hello bot a week before the
/// fixture instant.
fn message(role: Role, text: &str) -> Message {
    Message {
        id: String::new(),
        bot_id: chat_support::HELLO.to_string(),
        role,
        text: text.to_string(),
        at: WEEK_AGO.to_string(),
        run_id: None,
        by: "ada".to_string(),
    }
}

/// The whole head of one turn: every line its message wraps to, at the area's own width.
fn turn_entry(name: &'static str, state: State, index: usize) -> Entry {
    let rows = chat_turn_lines(&state, index, usize::from(LINE_COLS)).len();
    entry(
        "turn",
        name,
        LINE_COLS,
        u16::try_from(rows).expect("a turn fits the gallery's area"),
        move |frame, area, look| {
            let width = usize::from(area.width);
            let drawn: Vec<Line<'static>> = chat_turn_lines(&state, index, width)
                .iter()
                .map(|text| text_line(&state, look, text, width))
                .collect();
            lines(frame, area, drawn);
        },
    )
}

/// One reply rendered from its markdown, every line it wraps to at the area's own width.
fn markdown_entry(name: &'static str, text: &'static str) -> Entry {
    let rows = render(text, usize::from(LINE_COLS)).len();
    entry(
        "markdown",
        name,
        LINE_COLS,
        u16::try_from(rows).expect("a reply fits the gallery's area"),
        move |frame, area, look| {
            let drawn: Vec<Line<'static>> = render(text, usize::from(area.width))
                .iter()
                .map(|line| Line::from(md_spans(look, line, false)))
                .collect();
            lines(frame, area, drawn);
        },
    )
}

/// One marker line naming the three messages hidden on its side of the window.
fn marker_entry(
    name: &'static str,
    cols: u16,
    line: impl Fn(usize, &Look) -> Line<'static> + 'static,
) -> Entry {
    entry("scroll_marker", name, cols, 1, move |frame, area, look| {
        let width = usize::from(area.width);
        lines(frame, area, vec![line(width, look)]);
    })
}

/// The transcript held after a line went to the hello bot three seconds ago.
fn working_state() -> State {
    let mut state = turn_state(vec![message(Role::Human, "is the release ready?")]);
    state.chat_view.sending = Some(ChatSending {
        bot: hello(),
        text: "is the release ready?".to_string(),
        removed: 0,
        started_at: now() - 3_000,
    });
    state
}

/// A draft of more rows than the composer draws, so the framed composer scrolls it.
fn long_draft() -> String {
    "the release notes are ready and the three merges are on main ".repeat(8)
}

/// A composer state of the given body height with the given mode and draft, caret at the end.
fn composer_state(rows: u16, mode: ChatMode, draft: &str) -> State {
    let mut state = transcript_state(COMPOSER_COLS, rows, Vec::new());
    state.chat_view.mode = mode;
    state.chat_view.draft = draft.to_string();
    state.chat_view.caret = draft.chars().count();
    state
}

/// The same empty draft with a send out, which takes the hint away from the prompt.
fn composer_sending() -> State {
    let mut state = composer_state(STATE_ROWS, ChatMode::Typing, "");
    state.chat_view.sending = Some(ChatSending {
        bot: hello(),
        text: "is the release ready?".to_string(),
        removed: 0,
        started_at: now(),
    });
    state
}

/// A composer state, drawn in its frame in a body tall enough to hold it.
fn composer_entry(name: &'static str, state: State, rows: u16) -> Entry {
    entry(
        "composer",
        name,
        COMPOSER_COLS,
        rows,
        move |frame, area, look| {
            let framed = chat_composer_framed(&state);
            let block = chat_composer_block(&state, look, usize::from(area.width), framed);
            let mut drawn: Vec<Line<'static>> = Vec::new();
            drawn.extend(block.top);
            drawn.extend(block.lines);
            drawn.extend(block.bottom);
            lines(frame, area, drawn);
        },
    )
}

/// A conversation page at the composer's width with the command menu open on the given filter
/// and selection: a chosen bot and nothing else, so the page draws its composer and the list
/// rides under the input with rows to spare.
fn slash_state(filter: &str, selected: usize) -> State {
    let mut state = State {
        size: Size {
            cols: COMPOSER_COLS,
            rows: STATE_ROWS,
        },
        palette: Some(Palette {
            filter: filter.to_string(),
            selected,
            ..Palette::default()
        }),
        ..State::default()
    };
    state.chat_view.bot = Some(BotId("digest".to_string()));
    state
}

/// One state of the list under the input, painted with the rows the component itself returns and
/// sized by the measure the composer block reads, so the area and the drawn rows agree.
fn slash_entry(name: &'static str, state: State) -> Entry {
    let rows = u16::try_from(list_rows(&state)).expect("the list fits the gallery's area");
    entry(
        "slash_list",
        name,
        COMPOSER_COLS,
        rows,
        move |frame, area, look| {
            let drawn = slash_list::rows(&state, look, usize::from(area.width));
            lines(frame, area, drawn);
        },
    )
}

// ───────────────────────────────────────────────────────────────────
// 4. ENTRIES
// ───────────────────────────────────────────────────────────────────

/// Every state of the chat parts this file owns, one entry per state of each component.
pub fn entries() -> Vec<Entry> {
    let mut entries: Vec<Entry> = Vec::new();
    entries.extend(turn_entries());
    entries.extend(markdown_entries());
    entries.extend(highlight_entries());
    entries.extend(marker_entries());
    entries.push(working_entry());
    entries.extend(welcome_entries());
    entries.extend(composer_entries());
    entries.extend(slash_list_entries());
    entries
}

/// The four states of the list under the input: five commands with the first chosen, the same
/// five with a later one chosen, the list narrowed by the letters typed, and the one row that
/// says no command fits.
fn slash_list_entries() -> Vec<Entry> {
    vec![
        slash_entry("first chosen", slash_state("", 0)),
        slash_entry("later chosen", slash_state("", 2)),
        slash_entry("narrowed", slash_state("r", 0)),
        slash_entry("no match", slash_state("zzz", 0)),
    ]
}

/// Lines of one block tagged `tag`, each drawn with its runs coloured by kind.
fn highlight_entry(name: &'static str, tag: &'static str, code: &'static [&'static str]) -> Entry {
    entry(
        "highlight",
        name,
        LINE_COLS,
        u16::try_from(code.len()).expect("a block fits the gallery's area"),
        move |frame, area, look| {
            let drawn: Vec<Line<'static>> = code
                .iter()
                .map(|text| Line::from(code_spans(look, tag, text)))
                .collect();
            lines(frame, area, drawn);
        },
    )
}

/// The two highlight states: a rust block with every kind of run, and a diff.
fn highlight_entries() -> Vec<Entry> {
    vec![
        highlight_entry(
            "rust",
            "rust",
            &[
                "fn main() {",
                "    let n = 42; // the answer",
                "    print(\"hi\");",
                "}",
            ],
        ),
        highlight_entry("diff", "diff", &["@@ -1 +1 @@", "-old line", "+new line"]),
    ]
}

/// The markdown states: the inline marks with a heading and a list, a fenced block, and the quote,
/// task items, table and rule a reply draws as structure.
fn markdown_entries() -> Vec<Entry> {
    vec![
        markdown_entry(
            "inline",
            "# Release\nShips **today** with *one* fix in `ci.yml`:\n- the cache bump",
        ),
        markdown_entry("block", "```rust\nfn main() {\n    let n = 1;\n}\n```"),
        markdown_entry(
            "quote, tasks, table and rule",
            "> Fewer handoffs.\n- [x] staged\n- [ ] canary\n| p | ms |\n| - | - |\n| p99 | 890 |\n---",
        ),
    ]
}

/// The eight message states the mark and the facts line tell apart.
fn turn_entries() -> Vec<Entry> {
    let asked = "what changed on main since yesterday?";
    let replied = "Three merges: the lint fix, the changelog and the CI cache bump.";
    let wrapped = "what changed on main since yesterday?\nand did the cache warm up?";
    let listed = "Three merges landed on main:\n- the lint fix, which also removes the two unused imports\n- the changelog for the release notes\n- the CI cache bump";
    vec![
        turn_entry("human", turn_state(vec![message(Role::Human, asked)]), 0),
        turn_entry(
            "human wrapped",
            turn_state(vec![message(Role::Human, wrapped)]),
            0,
        ),
        turn_entry(
            "human unanswered",
            turn_state(vec![message(Role::Human, "did the cache warm up?")]),
            0,
        ),
        turn_entry(
            "bot done",
            turn_state(vec![
                message(Role::Human, asked),
                message(Role::Bot, replied),
            ]),
            1,
        ),
        turn_entry(
            "bot list",
            turn_state(vec![
                message(Role::Human, asked),
                message(Role::Bot, listed),
            ]),
            1,
        ),
        turn_entry(
            "bot needs you",
            turn_state(vec![
                message(Role::Human, asked),
                message(Role::Bot, "needs you: approve the release notes"),
            ]),
            1,
        ),
        turn_entry(
            "bot failed",
            turn_state(vec![
                message(Role::Human, asked),
                message(Role::Bot, "failed: executor exited 1"),
            ]),
            1,
        ),
        turn_entry(
            "unknown role",
            turn_state(vec![message(
                Role::Unknown("system".to_string()),
                "the transcript was rewritten",
            )]),
            0,
        ),
    ]
}

/// The six marker states: the line above the window, the three forms of the line below it, and
/// the whole and bare forms of the line under a turn too tall for the window.
fn marker_entries() -> Vec<Entry> {
    vec![
        marker_entry("earlier", NEWER_FULL_COLS, |width, look| {
            earlier_line(3, width, look)
        }),
        marker_entry("newer whole", NEWER_FULL_COLS, |width, look| {
            newer_line(3, width, look)
        }),
        marker_entry("newer short", NEWER_SHORT_COLS, |width, look| {
            newer_line(3, width, look)
        }),
        marker_entry("newer bare", NEWER_BARE_COLS, |width, look| {
            newer_line(3, width, look)
        }),
        marker_entry("below whole", NEWER_FULL_COLS, |width, look| {
            below_line(26, width, look, true)
        }),
        marker_entry("below bare", NEWER_BARE_COLS, |width, look| {
            below_line(26, width, look, true)
        }),
    ]
}

/// The welcome block's five states: ready, loading, refused, no bot and folded to one line.
fn welcome_entries() -> Vec<Entry> {
    let ready = || Form::Ready("hello".to_string());
    let cases: [(&'static str, Form, u16); 5] = [
        ("ready", ready(), 10),
        ("loading", Form::Loading("hello".to_string()), 10),
        (
            "refused",
            Form::Refused(vec![
                "Pick another bot in the bots list, or run /bots:create.".to_string(),
            ]),
            10,
        ),
        ("no bot", Form::NoBots, 10),
        ("folded", ready(), 2),
    ];
    cases
        .into_iter()
        .map(|(name, form, rows)| {
            let mut state = turn_state(Vec::new());
            state.mouse = true;
            entry(
                "welcome",
                name,
                LINE_COLS,
                rows,
                move |frame, area, look| {
                    let rows = welcome_rows(
                        &state,
                        look,
                        &form,
                        usize::from(area.width),
                        usize::from(area.height),
                    );
                    lines(
                        frame,
                        area,
                        rows.into_iter().map(|(line, _)| line).collect(),
                    );
                },
            )
        })
        .collect()
}

/// The one working line, naming the bot the turn went to and the time since the send.
fn working_entry() -> Entry {
    let state = working_state();
    entry(
        "working_line",
        "one",
        LINE_COLS,
        1,
        move |frame, area, look| {
            let line = working_line::line(&state, look, usize::from(area.width));
            lines(frame, area, vec![line]);
        },
    )
}

/// The seven composer states: its two modes, its draft's rows, its bare form and a send on its way.
fn composer_entries() -> Vec<Entry> {
    vec![
        composer_entry(
            "idle",
            composer_state(STATE_ROWS, ChatMode::Main, ""),
            COMPOSER_ROWS,
        ),
        composer_entry(
            "typing empty",
            composer_state(STATE_ROWS, ChatMode::Typing, ""),
            COMPOSER_ROWS,
        ),
        composer_entry(
            "typing",
            composer_state(STATE_ROWS, ChatMode::Typing, "is the release ready?"),
            COMPOSER_ROWS,
        ),
        composer_entry(
            "several rows",
            composer_state(STATE_ROWS, ChatMode::Typing, &long_draft()),
            COMPOSER_SCROLLED_ROWS,
        ),
        composer_entry(
            "bare",
            composer_state(SHORT_ROWS, ChatMode::Typing, "is the release ready?"),
            1,
        ),
        composer_entry(
            "bare wrapped",
            composer_state(SHORT_ROWS, ChatMode::Typing, &long_draft()),
            1,
        ),
        composer_entry("sending", composer_sending(), COMPOSER_ROWS),
    ]
}
