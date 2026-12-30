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
use ratatui::text::{Line, Span};
use ratatui::widgets::Paragraph;
use ratatui::Frame;

use bots_tui::components::composer::chat_composer_block;
use bots_tui::components::highlight::code_spans;
use bots_tui::components::markdown::{md_spans, thought_spans};
use bots_tui::components::scroll_marker::{below_line, earlier_line, newer_line};
use bots_tui::components::slash_list;
use bots_tui::components::turn::{
    failed_note_line, failed_text_line, head_line, sending_mark_line, sent_text_line, text_line,
};
use bots_tui::components::welcome::{welcome_rows, Form};
use bots_tui::components::working_line;
use bots_tui::ids::{BotId, ItemId, Surface};
use bots_tui::layout::chat::{
    chat_composer_framed, chat_draft_drawn_rows, chat_failed_turn, chat_sent_line, chat_text_lines,
    chat_turn_lines,
};
use bots_tui::layout::slash_list::list_rows;
use bots_tui::model::{
    ActivityGroup, ActivityRow, InboxItem, ItemState, Message, Role, RunEntry, RunProgress,
    RunState, RunStep, StatusLastRun, StatusRow, TimelineEntry, TimelinePayload, Transcript,
};
use bots_tui::screens::bot_page::chat_pane;
use bots_tui::state::{
    palette_listed, ChatFailed, ChatMode, ChatQueued, ChatSending, Command, Help, Palette, Payload,
    Remote, Shown, Size, State, Verb,
};
use bots_tui::style::look::Look;
use bots_tui::text::markdown::{render, MdLine};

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

/// The columns a below marker draws in when only its short command fits.
const BELOW_SHORT_COLS: u16 = 35;

/// The columns an earlier marker draws in with its count words and no key.
const EARLIER_SHORT_COLS: u16 = 20;

/// The columns an earlier marker draws in with its bare count.
const EARLIER_BARE_COLS: u16 = 10;

/// The columns a failed send note draws in, wide enough for its full hint.
const FAILED_NOTE_COLS: u16 = 100;

/// The columns a small page working line draws in.
const SMALL_PAGE_COLS: u16 = 40;

/// The columns a narrow framed composer draws in.
const NARROW_COMPOSER_COLS: u16 = 26;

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

/// One refused send turn: its words drawn as the operator turn, then the failed note under them.
fn failed_turn_entry(name: &'static str, state: State) -> Entry {
    let failed = chat_failed_turn(&state)
        .expect("the fixture holds a failed turn")
        .clone();
    let words = chat_text_lines(&state, &failed.text, usize::from(FAILED_NOTE_COLS));
    let rows = u16::try_from(words.len() + 1).expect("a failed turn fits the gallery's area");
    entry(
        "turn",
        name,
        FAILED_NOTE_COLS,
        rows,
        move |frame, area, look| {
            let width = usize::from(area.width);
            let mut drawn: Vec<Line<'static>> = words
                .iter()
                .enumerate()
                .map(|(at, line)| failed_text_line(line, at == 0, look, width))
                .collect();
            drawn.push(failed_note_line(&failed.reason, look, width));
            lines(frame, area, drawn);
        },
    )
}

/// One sent turn still out: its words drawn as the operator turn, with the sending mark at the
/// right end of its last row where `carries_mark` holds and on a row of its own where it does not.
fn sent_turn_entry(name: &'static str, state: State, carries_mark: bool) -> Entry {
    let sent = chat_sent_line(&state)
        .expect("the fixture holds a send still out")
        .clone();
    let words = chat_text_lines(&state, &sent.text, usize::from(LINE_COLS));
    let rows = words.len() + usize::from(!carries_mark);
    let rows = u16::try_from(rows).expect("a sent turn fits the gallery's area");
    entry("turn", name, LINE_COLS, rows, move |frame, area, look| {
        let width = usize::from(area.width);
        let last = words.len().saturating_sub(1);
        let mut drawn: Vec<Line<'static>> = words
            .iter()
            .enumerate()
            .map(|(at, line)| {
                sent_text_line(line, at == 0, carries_mark && at == last, look, width)
            })
            .collect();
        if !carries_mark {
            drawn.push(sending_mark_line(look, width));
        }
        lines(frame, area, drawn);
    })
}

/// One turn in a conversation where more than one speaker talks, with the speaker name row over
/// its words.
fn named_turn_entry(name: &'static str, state: State, index: usize) -> Entry {
    let rows = chat_turn_lines(&state, index, usize::from(LINE_COLS)).len();
    let rows = u16::try_from(rows + 1).expect("a named turn fits the gallery's area");
    entry("turn", name, LINE_COLS, rows, move |frame, area, look| {
        let width = usize::from(area.width);
        let mut drawn = vec![head_line(&state, look, index, width)];
        for text in chat_turn_lines(&state, index, width) {
            drawn.push(text_line(&state, look, &text, width));
        }
        lines(frame, area, drawn);
    })
}

/// A conversation whose one send out was refused, kept as a failed turn under the transcript.
fn failed_turn_state() -> State {
    let mut state = turn_state(Vec::new());
    state.chat_view.failed = Some(ChatFailed {
        bot: hello(),
        conversation: None,
        text: "is the release ready?".to_string(),
        reason: "bots: chat --message exited 1: executor exited 1".to_string(),
    });
    state
}

/// An empty conversation with the given text still out on its way to the hello bot.
fn sending_state(text: &str) -> State {
    let mut state = turn_state(Vec::new());
    state.chat_view.sending = Some(ChatSending {
        bot: hello(),
        text: text.to_string(),
        removed: 0,
        started_at: now(),
    });
    state
}

/// A conversation where an unknown speaker talks beside the hello bot.
fn multi_speaker_state() -> State {
    turn_state(vec![
        message(Role::Human, "what changed on main since yesterday?"),
        message(Role::Bot, "Three merges landed on main."),
        message(
            Role::Unknown("system".to_string()),
            "the transcript was rewritten",
        ),
    ])
}

/// One reply rendered from its markdown in the plain look, every line it wraps to at the area's
/// own width.
fn markdown_entry(name: &'static str, text: &'static str) -> Entry {
    markdown_mapped_entry(name, text, |look, line| md_spans(look, line, false))
}

/// One reply rendered from its markdown with its runs drawn by the given mapping, every line it
/// wraps to at the area's own width.
fn markdown_mapped_entry(
    name: &'static str,
    text: &'static str,
    draw: impl Fn(&Look, &MdLine) -> Vec<Span<'static>> + 'static,
) -> Entry {
    let rows = render(text, usize::from(LINE_COLS)).len();
    entry(
        "markdown",
        name,
        LINE_COLS,
        u16::try_from(rows).expect("a reply fits the gallery's area"),
        move |frame, area, look| {
            let drawn: Vec<Line<'static>> = render(text, usize::from(area.width))
                .iter()
                .map(|line| Line::from(draw(look, line)))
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

/// The send-out state with the timeline naming a working run of the hello bot.
fn working_run_state() -> State {
    let mut state = working_state();
    state.timelines.by_bot.insert(
        "hello".to_string(),
        Shown {
            payload: Some(TimelinePayload {
                bot_id: "hello".to_string(),
                entries: vec![TimelineEntry::Run(RunEntry {
                    at: "2026-11-25T21:14:02.000Z".to_string(),
                    run_id: Some("r1".to_string()),
                    state: "working".to_string(),
                    ..RunEntry::default()
                })],
                ..TimelinePayload::default()
            }),
            error: None,
        },
    );
    state
}

/// A reported command step with the given title and no ended flag.
fn command_step(title: &str) -> Option<RunStep> {
    Some(RunStep {
        kind: "command".to_string(),
        title: title.to_string(),
        since: "2026-11-25T21:14:02.000Z".to_string(),
        running: None,
    })
}

/// The same state with a fresh activity read whose working row reports the given step.
fn with_reported_step(mut state: State, step: Option<RunStep>) -> State {
    state.activity = Remote {
        rows: vec![ActivityGroup {
            id: "working".to_string(),
            title: "Working".to_string(),
            rows: vec![ActivityRow {
                bot_id: "hello".to_string(),
                state: RunState::Working,
                at: "2026-11-25T21:14:02.000Z".to_string(),
                progress: Some(RunProgress {
                    step,
                    ..RunProgress::default()
                }),
                ..ActivityRow::default()
            }],
        }],
        last_ok_at: Some(state.now),
        ..Remote::default()
    };
    state
}

/// The send-out state while the operator is asked whether the run must stop.
fn stop_asked_state() -> State {
    let mut state = working_state();
    state.timelines.stop_asks = Some("hello".to_string());
    state
}

/// The send-out state while its stop runs.
fn stopping_state() -> State {
    let mut state = working_state();
    state.chat_view.stopping = true;
    state
}

/// The working run state at the width where the page takes its small form.
fn small_working_state() -> State {
    let mut state = working_run_state();
    state.size = Size {
        cols: SMALL_PAGE_COLS,
        rows: STATE_ROWS,
    };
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

/// A draft on a short terminal under the open help panel, which is where the input loses its rules.
fn bare_composer_state(draft: &str) -> State {
    let mut state = composer_state(SHORT_ROWS, ChatMode::Typing, draft);
    state.help = Some(Help::default());
    assert!(!chat_composer_framed(&state), "the input kept its rules");
    state
}

/// The same empty draft with a send out, which keeps its hint: the page says that it sends.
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

/// A composer at rest whose last read was a refusal no typed line can fix, holding its draft.
fn held_refusal_state() -> State {
    let mut state = composer_state(STATE_ROWS, ChatMode::Main, "is the release ready?");
    state.chat.error = Some(
        "bots: chat --transcript --json exited 4: {\"version\":1,\"reason\":\"bot-unknown\",\"class\":null,\"detail\":\"hello\"}"
            .to_string(),
    );
    state
}

/// A composer with a draft set aside on Ctrl+S and no draft in the input.
fn stashed_state() -> State {
    let mut state = composer_state(STATE_ROWS, ChatMode::Main, "");
    state.chat_view.stash = "set aside text".to_string();
    state
}

/// A narrow composer typing a long draft with a draft set aside, its caret at the end.
fn narrow_stashed_state() -> State {
    let mut state = transcript_state(NARROW_COMPOSER_COLS, STATE_ROWS, Vec::new());
    state.chat_view.mode = ChatMode::Typing;
    state.chat_view.draft = long_draft();
    state.chat_view.caret = state.chat_view.draft.chars().count();
    state.chat_view.stash = "set aside text".to_string();
    state
}

/// A conversation composer typing a draft while the command menu rides under the input.
fn slash_filter_state() -> State {
    let mut state = composer_state(STATE_ROWS, ChatMode::Typing, "is the release ready?");
    state.palette = Some(Palette {
        filter: "r".to_string(),
        selected: 0,
        ..Palette::default()
    });
    state
}

/// A composer at rest while a question of the hello bot waits open and unfolded.
fn answer_placeholder_state() -> State {
    let mut state = composer_state(STATE_ROWS, ChatMode::Main, "");
    state.inbox.rows = vec![InboxItem {
        id: ItemId("q1".to_string()),
        bot_id: "hello".to_string(),
        state: ItemState::Open,
        expires_at: "2099-01-01T00:00:00.000Z".to_string(),
        ..InboxItem::default()
    }];
    state
}

/// A composer state, drawn in its frame in a body tall enough to hold it.
fn composer_entry(name: &'static str, state: State, rows: u16) -> Entry {
    let cols = state.size.cols;
    entry("composer", name, cols, rows, move |frame, area, look| {
        let framed = chat_composer_framed(&state);
        let block = chat_composer_block(&state, look, usize::from(area.width), framed);
        let mut drawn: Vec<Line<'static>> = Vec::new();
        drawn.extend(block.top);
        drawn.extend(block.lines);
        drawn.extend(block.bottom);
        lines(frame, area, drawn);
    })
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

/// The same conversation with a confirm question waiting in place of the entries.
fn slash_confirm_state() -> State {
    let mut state = slash_state("", 0);
    if let Some(palette) = state.palette.as_mut() {
        palette.confirm = Some((Verb::Run, BotId("digest".to_string())));
    }
    state
}

/// The same conversation in a window too short for the whole list.
fn slash_short_state() -> State {
    let mut state = slash_state("", 0);
    state.size.rows = 9;
    state
}

/// The same conversation with the timeline listing three runs of the shown bot, the choice and
/// the window standing on the first of them.
fn slash_run_state() -> State {
    let mut state = slash_state("", 0);
    state.now = now();
    state.timelines.by_bot.insert(
        "digest".to_string(),
        Shown {
            payload: Some(TimelinePayload {
                bot_id: "digest".to_string(),
                entries: vec![
                    TimelineEntry::Run(RunEntry {
                        at: "2026-11-23T21:14:04.000Z".to_string(),
                        run_id: Some("r-done".to_string()),
                        state: "done".to_string(),
                        duration_ms: Some(720_000),
                        ..RunEntry::default()
                    }),
                    TimelineEntry::Run(RunEntry {
                        at: "2026-11-24T21:14:04.000Z".to_string(),
                        run_id: Some("r-failed".to_string()),
                        state: "failed".to_string(),
                        duration_ms: Some(60_000),
                        reason: Some("executor exited 1".to_string()),
                        ..RunEntry::default()
                    }),
                    TimelineEntry::Run(RunEntry {
                        at: "2026-11-25T21:12:04.000Z".to_string(),
                        run_id: Some("r-working".to_string()),
                        state: "working".to_string(),
                        ..RunEntry::default()
                    }),
                ],
                ..TimelinePayload::default()
            }),
            error: None,
        },
    );
    let at = palette_listed(&state)
        .iter()
        .position(|entry| matches!(entry.command, Command::RunDetail(_)))
        .expect("a run entry stands in the list");
    if let Some(palette) = state.palette.as_mut() {
        palette.selected = at;
        palette.scroll = at;
    }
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
    entries.extend(working_entries());
    entries.extend(welcome_entries());
    entries.extend(composer_entries());
    entries.extend(slash_list_entries());
    entries
}

/// The eight states of the list under the input: five commands with the first chosen, the same
/// five with a later one chosen, the list narrowed by the letters typed, the one row that says
/// no command fits, the confirm question in place of the entries, the list with no row armed,
/// the run entries with their marks, and the short window list.
fn slash_list_entries() -> Vec<Entry> {
    vec![
        slash_entry("first chosen", slash_state("", 0)),
        slash_entry("later chosen", slash_state("", 2)),
        slash_entry("narrowed", slash_state("r", 0)),
        slash_entry("no match", slash_state("zzz", 0)),
        slash_entry("confirm question", slash_confirm_state()),
        slash_entry("no row armed", slash_state("able", 0)),
        slash_entry("run entries", slash_run_state()),
        slash_entry("short window", slash_short_state()),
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

/// The markdown states: the inline marks with a heading and a list, a fenced block in one plain
/// look and in per-kind colours, a fenced diff in its colours, the quote, task items, table and
/// rule a reply draws as structure, and a thought line in the quiet italic form.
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
        markdown_mapped_entry(
            "highlighted block",
            "```rust\nfn main() {\n    let n = 42; // the answer\n    print!(\"hi\");\n}\n```",
            |look, line| md_spans(look, line, true),
        ),
        markdown_mapped_entry(
            "thought lines",
            "- Weigh the **risk** and hold the release",
            thought_spans,
        ),
        markdown_mapped_entry(
            "highlighted diff block",
            "```diff\n@@ -1 +1 @@\n-old line\n+new line\n```",
            |look, line| md_spans(look, line, true),
        ),
    ]
}

/// The fourteen message states the mark, the words and the facts line tell apart.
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
        turn_entry(
            "bot stopped",
            turn_state(vec![
                message(Role::Human, asked),
                message(Role::Bot, "failed: stopped-by-operator"),
            ]),
            1,
        ),
        failed_turn_entry("failed send note", failed_turn_state()),
        sent_turn_entry(
            "sending mark on last row",
            sending_state("is the release ready?"),
            true,
        ),
        sent_turn_entry(
            "sending mark on own row",
            sending_state(
                "what changed?\nthe release notes are ready and the three merges are on main",
            ),
            false,
        ),
        turn_entry(
            "bot empty reply",
            turn_state(vec![message(Role::Human, asked), message(Role::Bot, "")]),
            1,
        ),
        named_turn_entry("speaker name", multi_speaker_state(), 2),
    ]
}

/// The eleven marker states: the earlier line whole and shortened in two steps, the newer line
/// whole, short, bare and with nothing below, and the
/// below line whole, short, count alone and bare.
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
        marker_entry("below count alone", NEWER_FULL_COLS, |width, look| {
            below_line(26, width, look, false)
        }),
        marker_entry("below short command", BELOW_SHORT_COLS, |width, look| {
            below_line(26, width, look, true)
        }),
        marker_entry("newer nothing below", NEWER_FULL_COLS, |width, look| {
            newer_line(0, width, look)
        }),
        marker_entry("earlier short", EARLIER_SHORT_COLS, |width, look| {
            earlier_line(3, width, look)
        }),
        marker_entry("earlier bare count", EARLIER_BARE_COLS, |width, look| {
            earlier_line(3, width, look)
        }),
    ]
}

/// One welcome block state, drawn from its form in the given state at the given height.
fn welcome_entry(name: &'static str, form: Form, state: State, rows: u16) -> Entry {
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
}

/// An empty conversation state with the mouse on or off as the case gives.
fn welcome_state(mouse: bool) -> State {
    let mut state = turn_state(Vec::new());
    state.mouse = mouse;
    state
}

/// An empty conversation whose only status row is the hello bot with the given last run.
fn welcome_bot_state(last_run: Option<StatusLastRun>) -> State {
    let mut state = welcome_state(true);
    chat_support::no_question(&mut state);
    state.status.rows.rows = vec![StatusRow {
        kind: "bot".to_string(),
        bot_id: "hello".to_string(),
        last_run,
        ..StatusRow::default()
    }];
    state
}

/// An empty conversation of a bot this repository does not have, so the input is held.
fn welcome_refused_state(mouse: bool) -> State {
    let mut state = welcome_state(mouse);
    state.chat.error = Some(
        "bots: chat --transcript --json exited 4: {\"version\":1,\"reason\":\"bot-unknown\",\"class\":null,\"detail\":\"hello\"}"
            .to_string(),
    );
    state
}

/// A page with bots to choose from and none chosen.
fn welcome_no_bot_chosen_state() -> State {
    let mut state = welcome_bot_state(None);
    state.chat_view.bot = None;
    state
}

/// An empty conversation whose transcript read failed with a refusal no typed line can fix.
fn welcome_read_failed_state() -> State {
    let mut state = welcome_state(true);
    state.chat.error = Some(
        "bots: chat --transcript --json exited 4: {\"version\":1,\"reason\":\"identity-unknown\",\"class\":null,\"detail\":\"hello\"}"
            .to_string(),
    );
    state
}

/// The welcome block's ten states: ready, loading, refused, no bot and folded to one line, a
/// read that failed, no bot chosen, the ready forms for a failed last run and for no run yet,
/// and the key block with the mouse off.
fn welcome_entries() -> Vec<Entry> {
    let ready = || Form::Ready("hello".to_string());
    let refused = || {
        Form::Refused(vec![
            "Pick another bot in the bots list, or run /bots:create.".to_string(),
        ])
    };
    vec![
        welcome_entry("ready", ready(), welcome_state(true), 10),
        welcome_entry(
            "loading",
            Form::Loading("hello".to_string()),
            welcome_state(true),
            10,
        ),
        welcome_entry("refused", refused(), welcome_refused_state(true), 10),
        welcome_entry("no bot", Form::NoBots, welcome_state(true), 10),
        welcome_entry("folded", ready(), welcome_state(true), 2),
        welcome_entry(
            "read failed",
            Form::ReadFailed {
                bot: "hello".to_string(),
                cause: "identity-unknown: hello".to_string(),
            },
            welcome_read_failed_state(),
            10,
        ),
        welcome_entry(
            "no bot chosen",
            Form::NoBotChosen,
            welcome_no_bot_chosen_state(),
            10,
        ),
        welcome_entry(
            "last run failed",
            ready(),
            welcome_bot_state(Some(StatusLastRun {
                dispatched_at: Some("2026-11-25T20:14:04.000Z".to_string()),
                exit_reason: Some("Upload timed out".to_string()),
                exit_class: Some("environment".to_string()),
                ..StatusLastRun::default()
            })),
            10,
        ),
        welcome_entry("never ran", ready(), welcome_bot_state(None), 10),
        welcome_entry("no click line", refused(), welcome_refused_state(false), 10),
    ]
}

/// One working line state, drawn in the given state at the given width.
fn working_entry(name: &'static str, state: State, cols: u16) -> Entry {
    entry("working_line", name, cols, 1, move |frame, area, look| {
        let line = working_line::line(&state, look, usize::from(area.width));
        lines(frame, area, vec![line]);
    })
}

/// The block of a line held back while a send is out: the line, then when it goes out and the key
/// that takes it back. The page draws it above the working line.
fn queued_entry() -> Entry {
    let mut state = working_state();
    state.chat_view.queued = Some(ChatQueued {
        bot: hello(),
        conversation: None,
        text: "and the tests?".to_string(),
        removed: 0,
    });
    entry(
        "working_line",
        "queued",
        LINE_COLS,
        2,
        move |frame, area, look| {
            let page = Rect::new(0, 0, area.width, 24);
            let body = chat_pane(&state, look, page).0.lines;
            let at = body
                .iter()
                .position(|line| line.to_string().starts_with(" Queued:"))
                .expect("the page draws the held line");
            lines(frame, area, body[at..at + 2].to_vec());
        },
    )
}

/// The eight working line states: the send-only line, the line with its steps key, the reported
/// step line and its long clipped form, the stop question and the stopping line, and the bare
/// steps key on a small page.
fn working_entries() -> Vec<Entry> {
    vec![
        working_entry("one", working_state(), LINE_COLS),
        working_entry("steps key", working_run_state(), LINE_COLS),
        working_entry(
            "reported step",
            with_reported_step(working_run_state(), command_step("npm test")),
            LINE_COLS,
        ),
        working_entry("stop question", stop_asked_state(), LINE_COLS),
        working_entry("stopping", stopping_state(), LINE_COLS),
        queued_entry(),
        working_entry("bare steps key", small_working_state(), SMALL_PAGE_COLS),
        working_entry(
            "long step clipped",
            with_reported_step(
                working_run_state(),
                command_step(
                    "npm run build --workspace packages/storefront --configuration release",
                ),
            ),
            LINE_COLS,
        ),
    ]
}

/// The thirteen composer states: its two modes, its draft's rows, its bare form and a send on
/// its way, the held and kept forms at rest, the slash filter in the input row, the stash label
/// and its narrow drop, and the answer placeholder.
fn composer_entries() -> Vec<Entry> {
    let slash_filter = slash_filter_state();
    let slash_rows =
        u16::try_from(list_rows(&slash_filter) + 3).expect("the slash list fits the area");
    let narrow = narrow_stashed_state();
    let narrow_rows = u16::try_from(chat_draft_drawn_rows(&narrow) + 2)
        .expect("a narrow composer fits the gallery's area");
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
        composer_entry("bare", bare_composer_state("is the release ready?"), 1),
        composer_entry("bare wrapped", bare_composer_state(&long_draft()), 1),
        composer_entry("sending", composer_sending(), COMPOSER_ROWS),
        composer_entry("held refusal", held_refusal_state(), COMPOSER_ROWS),
        composer_entry(
            "kept draft",
            composer_state(STATE_ROWS, ChatMode::Main, "is the release ready?"),
            COMPOSER_ROWS,
        ),
        composer_entry("slash filter", slash_filter, slash_rows),
        composer_entry("stash label", stashed_state(), COMPOSER_ROWS),
        composer_entry(
            "answer placeholder",
            answer_placeholder_state(),
            COMPOSER_ROWS,
        ),
        composer_entry("narrow drops stash", narrow, narrow_rows),
    ]
}
