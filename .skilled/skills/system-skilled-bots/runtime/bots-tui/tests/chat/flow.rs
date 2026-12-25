// ───────────────────────────────────────────────────────────────────
// MODULE: Chat Flow Tests
// ───────────────────────────────────────────────────────────────────

//! The chat flows: the send's exit routing, the four footer lines, the chat worker beside the
//! reads, the quit with a send out and one send read back through the transcript.

use std::sync::atomic::AtomicBool;
use std::time::{Duration, Instant};

use ratatui::backend::TestBackend;
use ratatui::Terminal;

use super::common::fixture::{fixture, Fixture};
use super::support::*;
use bots_tui::app::App;
use bots_tui::cli::{chat_send, chat_transcript};
use bots_tui::components::footer_keys;
use bots_tui::ids::Surface;
use bots_tui::keys::{self, FooterLine, Key};
use bots_tui::model::{Message, Role, Transcript};
use bots_tui::state::{
    cond, context_stack, ChatMode, ChatOk, ChatSending, Effect, Msg, Payload, Size, Source, State,
    StatusLine,
};
use bots_tui::text::age::elapsed_label;
use bots_tui::text::draft::draft_caret;
use bots_tui::update::update;
use bots_tui::Options;

/// A state at one size on the chat tab with the transcript fixture landed, so a flow test starts
/// from the rows the pane draws.
fn chat_state(cols: u16, rows: u16) -> State {
    let mut state = base(cols, rows);
    land_chat(&mut state, "chat-transcript.json");
    state
}

/// The loop on the chat tab at 80x24 with the bot chosen, so a key resolves against a real size.
fn app_on_chat<'t>(terminal: &'t mut Terminal<TestBackend>, fx: &Fixture) -> App<'t, TestBackend> {
    let mut app = App::new(terminal, fx.program.clone(), Options::default());
    app.state.size = Size { cols: 80, rows: 24 };
    app.state.chat_view.bot = Some(hello());
    app
}

/// Polls the fixture log until one line contains the needle, so a test waits on the child rather
/// than on a fixed sleep.
fn wait_for_line(fx: &Fixture, needle: &str, limit: Duration) -> bool {
    let started = Instant::now();
    loop {
        if fx.logged().iter().any(|line| line.contains(needle)) {
            return true;
        }
        if started.elapsed() >= limit {
            return false;
        }
        std::thread::sleep(Duration::from_millis(100));
    }
}

/// Kills the process group a sleeping fixture send leads, so no send outlives its test.
fn kill_group_of(fx: &Fixture) {
    let pgid = fx.logged().iter().find_map(|line| {
        line.strip_prefix("fixture-chat-pgid ")
            .and_then(|rest| rest.split_whitespace().next())
            .map(str::to_string)
    });
    let Some(pgid) = pgid else {
        return;
    };
    let _ = std::process::Command::new("kill")
        // Without `--`, the kill of procps reads the first digit of the group as the whole number,
        // so a group that starts with a 1 becomes -1, every process of the account.
        .args(["-TERM", "--", &format!("-{pgid}")])
        .status();
}

/// Runs the real send against one fixture scenario and reduces its outcome, so a test reads the
/// routing the screen takes rather than a hand-built result.
fn sent(name: &str, scenario: &str) -> (State, Vec<Effect>) {
    let fx = fixture(name, scenario);
    let outcome = chat_send(&fx.program, &hello(), "is the release ready?");
    let mut state = chat_state(80, 24);
    state.chat_view.mode = ChatMode::Typing;
    state.chat_view.sending = Some(ChatSending {
        bot: hello(),
        text: "is the release ready?".to_string(),
        removed: 0,
        started_at: now(),
    });
    state.chat_view.draft = String::new();
    let effects = update(
        &mut state,
        Msg::ChatSent {
            bot: hello(),
            conversation: None,
            text: "is the release ready?".to_string(),
            outcome,
        },
    );
    (state, effects)
}

/// Asserts every chat row bound where the state stands draws its label on one of the two lines.
fn assert_labels_drawn(state: &State, one: &str, two: &str) {
    let stack = context_stack(state);
    let facts = cond(state);
    for row in keys::CHAT_ROWS {
        // The help panel lists a row that no footer line draws, so this frame cannot show it.
        if row.line == FooterLine::Help {
            continue;
        }
        if !stack.contains(&row.context) || !keys::row_holds(row, &facts) {
            continue;
        }
        assert!(
            one.contains(row.label) || two.contains(row.label),
            "the {:?} row labelled {:?} is not drawn: {one:?} / {two:?}",
            row.context,
            row.label
        );
    }
}

/// A send that exited 0 appended a message, so the transcript is read again.
#[test]
fn exit_0_reads_the_transcript_again() {
    let (state, effects) = sent("chat-exit-0", "ok");
    assert_eq!(
        effects,
        vec![Effect::Fetch {
            surface: Surface::Chat,
            bot: Some(hello()),
            generation: state.chat.generation,
        }]
    );
    assert_eq!(state.chat_view.sending, None);
    assert_eq!(state.chat_view.draft, "");
    assert_eq!(state.last_error, None);
}

/// A send that exited 5 parked its reply, so the transcript is read again and the notice names the
/// key that reaches the run it waits behind.
#[test]
fn exit_5_reads_the_parked_reply() {
    let (state, effects) = sent("chat-exit-5", "chat-park");
    assert_eq!(
        effects,
        vec![Effect::Fetch {
            surface: Surface::Chat,
            bot: Some(hello()),
            generation: state.chat.generation,
        }]
    );
    assert_eq!(
        state.last_error,
        Some(StatusLine {
            source: Source::ChatWaiting,
            text: "This run waits on you: Alt+N opens the next waiting item.".to_string(),
        })
    );
}

/// A send that exited 1 appended a failed reply, so the transcript is read again and the line is named.
#[test]
fn exit_1_reads_the_failure_and_names_it() {
    let (state, effects) = sent("chat-exit-1", "chat-fail");
    assert_eq!(
        effects,
        vec![Effect::Fetch {
            surface: Surface::Chat,
            bot: Some(hello()),
            generation: state.chat.generation,
        }]
    );
    assert_eq!(
        state.last_error,
        Some(StatusLine {
            source: Source::ChatSend,
            text: "bots: chat --message exited 1: executor exited 1".to_string(),
        })
    );
}

/// A send that exited 2 appended nothing, so the draft comes back to be edited and sent again.
#[test]
fn exit_2_puts_the_draft_back() {
    let (state, effects) = sent("chat-exit-2", "chat-usage");
    assert!(effects.is_empty(), "{effects:?}");
    assert_eq!(state.chat_view.draft, "is the release ready?");
    assert_eq!(
        state.last_error,
        Some(StatusLine {
            source: Source::ChatSend,
            text: "bots: chat: the message is empty".to_string(),
        })
    );
    assert_eq!(state.chat_view.mode, ChatMode::Typing);
}

/// A send that exited 4 appended nothing, so the draft comes back and Enter sends it once more.
#[test]
fn exit_4_puts_the_draft_back_and_sends_once_more() {
    let (mut state, effects) = sent("chat-exit-4", "chat-refuse-body-secret");
    no_question(&mut state);
    assert!(effects.is_empty(), "{effects:?}");
    assert_eq!(state.chat_view.draft, "is the release ready?");
    assert_eq!(
        state.last_error,
        Some(StatusLine {
            source: Source::ChatSend,
            text: "bots: body-secret".to_string(),
        })
    );
    assert_eq!(
        update(&mut state, Msg::Key(Key::Enter)),
        vec![Effect::ChatSend {
            bot: hello(),
            text: "is the release ready?".to_string(),
        }]
    );
}

/// The main context draws the shell's keys and the chat pane's scroll and type keys.
#[test]
fn keys_main_lines() {
    let state = chat_state(80, 24);
    let one = footer_keys::key_line(&state, FooterLine::One, 80);
    let two = footer_keys::key_line(&state, FooterLine::Two, 80);
    assert_eq!(one, "Enter Type · Tab Bots · ↑↓ Scroll · Ctrl+W Close");
    assert_eq!(two, "/ Commands · ? Help · Ctrl+D Exit");
    assert_labels_drawn(&state, &one, &two);
}

/// Typing draws one line, the send key, the new-line key, the way out and help while the draft is
/// empty, and the editing keys move to help; the exit key stays on the second line.
#[test]
fn keys_typing_lines() {
    let mut state = chat_state(80, 24);
    state.chat_view.mode = ChatMode::Typing;
    let one = footer_keys::key_line(&state, FooterLine::One, 80);
    let two = footer_keys::key_line(&state, FooterLine::Two, 80);
    assert_eq!(
        one,
        "Enter Send · Ctrl+J New line · Esc Read · ? Every key · Tab Bots"
    );
    assert_eq!(two, "/ Commands · Ctrl+D Exit");
    assert_labels_drawn(&state, &one, &two);
}

/// A send in flight trades the send key for the queue key, which holds one line behind the send.
#[test]
fn keys_sending_lines() {
    let mut state = chat_state(80, 24);
    state.chat_view.mode = ChatMode::Typing;
    state.chat_view.sending = Some(ChatSending {
        bot: hello(),
        text: "hi".to_string(),
        removed: 0,
        started_at: now(),
    });
    let one = footer_keys::key_line(&state, FooterLine::One, 80);
    let two = footer_keys::key_line(&state, FooterLine::Two, 80);
    assert_eq!(
        one,
        "Enter Queue · Ctrl+J New line · Ctrl+C Stop · Esc Read · ? Every key · Tab Bots"
    );
    assert_eq!(two, "/ Commands · Ctrl+D Exit");
    assert_labels_drawn(&state, &one, &two);
}

/// The reads keep landing while a send is out, so the bar carries the count of the newest status
/// read as the send goes out.
#[test]
fn worker_reads_go_on_while_a_send_is_out() {
    let fx = fixture("chat-worker-reads", "chat-sleep");
    let mut terminal = Terminal::new(TestBackend::new(80, 24)).expect("the test terminal opens");
    let mut app = app_on_chat(&mut terminal, &fx);
    app.state.chat_view.mode = ChatMode::Typing;
    app.state.chat_view.draft = "hi".to_string();
    assert_eq!(app.handle(Msg::Key(Key::Enter)), None);
    // Long enough for the send to be out and the fixture to be sleeping on it.
    std::thread::sleep(Duration::from_millis(300));

    assert_eq!(app.handle(Msg::Tick { now: now() }), None);
    assert!(
        !app.settle(Duration::from_secs(3)),
        "the send is still out, so the loop is not idle"
    );
    assert_eq!(app.state.status.last_ok_at, Some(now()));
    assert!(app.state.chat_view.sending.is_some());
    // A conversation draws no header line, so the landed read shows in the state, not on a bar.

    assert_eq!(
        app.handle(Msg::Tick {
            now: now() + 60_000
        }),
        None
    );
    let _ = app.settle(Duration::from_secs(3));
    assert_eq!(
        app.state.status.last_ok_at,
        Some(now() + 60_000),
        "the status read lands again under the send"
    );

    kill_group_of(&fx);
}

/// A send has no deadline of its own and leads its own process group, so a quit never reaches it.
#[test]
fn worker_send_has_no_deadline_and_its_own_group() {
    let fx = fixture("chat-worker-send", "chat-slow");
    let mut program = fx.program.clone();
    program.read_timeout = Duration::from_secs(1);
    program.answer_timeout = Duration::from_secs(1);

    let started = Instant::now();
    let outcome = chat_send(&program, &hello(), "hi").expect("the fixture answers");
    let elapsed = started.elapsed();
    assert_eq!(outcome.code, 0);
    assert!(elapsed >= Duration::from_secs(2), "{elapsed:?}");

    let logged = fx.logged();
    assert!(
        logged.iter().any(|line| line == "fixture-chat-done"),
        "{logged:?}"
    );
    let group = logged
        .iter()
        .find(|line| line.starts_with("fixture-chat-pgid "))
        .expect("the fixture logs its process group");
    let mut parts = group.split_whitespace();
    assert_eq!(parts.next(), Some("fixture-chat-pgid"));
    let pgid = parts.next().expect("the line names a pgid");
    let pid = parts.next().expect("the line names a pid");
    assert_eq!(pgid, pid, "the send leads its own group: {group}");
    assert!(
        logged
            .iter()
            .any(|line| line == "fixture-chat-fds stdout=null"),
        "{logged:?}"
    );
}

/// A quit returns at once while a chat send is out, and the send still appends its reply.
#[test]
fn quit_does_not_wait_for_a_chat_send() {
    let fx = fixture("chat-quit", "chat-slow");
    let mut terminal = Terminal::new(TestBackend::new(80, 24)).expect("the test terminal opens");
    let mut app = app_on_chat(&mut terminal, &fx);
    app.state.chat_view.mode = ChatMode::Typing;
    app.state.chat_view.draft = "hi".to_string();
    assert_eq!(app.handle(Msg::Key(Key::Enter)), None);
    // Long enough for the send to be out and the fixture to be sleeping on it.
    std::thread::sleep(Duration::from_millis(300));

    // The first press draws the exit hint, and the second one leaves at once.
    assert_eq!(app.handle(Msg::Key(Key::Ctrl('d'))), None);
    let started = Instant::now();
    assert_eq!(app.handle(Msg::Key(Key::Ctrl('d'))), Some(0));
    let elapsed = started.elapsed();
    assert!(elapsed < Duration::from_millis(500), "{elapsed:?}");
    drop(app);

    assert!(
        wait_for_line(&fx, "fixture-chat-done", Duration::from_secs(10)),
        "{:?}",
        fx.logged()
    );
    let logged = fx.logged();
    assert!(
        logged
            .iter()
            .any(|line| line.contains("chat --message - --repo") && line.ends_with("-- hello")),
        "{logged:?}"
    );
}

/// A draft of exactly `len` characters: `first`, numbered words and `last`, one space between.
fn draft_of(len: usize, first: &str, last: &str) -> String {
    let mut words: Vec<String> = vec![first.to_string()];
    let mut index = 0;
    loop {
        let mut candidate = words.clone();
        candidate.push(format!("w{index:04}"));
        candidate.push(last.to_string());
        let width: usize = candidate.iter().map(String::len).sum::<usize>() + candidate.len() - 1;
        if width > len {
            break;
        }
        words.push(format!("w{index:04}"));
        index += 1;
        if width == len {
            break;
        }
    }
    words.push(last.to_string());
    let mut draft = words.join(" ");
    if draft.len() < len {
        // The numbered words leave a remainder, so the last of them grows to the exact length.
        let grow = len - draft.len();
        let at = words.len().saturating_sub(2);
        words[at].push_str(&"z".repeat(grow));
        draft = words.join(" ");
    }
    assert_eq!(draft.len(), len, "{draft:?}");
    draft
}

/// The row the composer's plain top rule draws, directly above the input row that holds the
/// prompt mark.
fn top_rule_row(frame: &[String]) -> usize {
    let footer = frame.len().saturating_sub(1);
    let input = (0..footer)
        .rev()
        .find(|&row| frame[row].contains('\u{276f}'))
        .expect("the composer's input row is drawn");
    assert!(
        input > 0 && frame[input - 1].contains('\u{2500}'),
        "no composer top rule: {frame:#?}"
    );
    input - 1
}

/// The row the input frame's bottom edge draws under the draft, so the rows it frames can be
/// counted: the first row under the top edge that is a rule alone, or that opens on the boxed
/// corner.
fn bottom_rule_row(frame: &[String]) -> usize {
    let top = top_rule_row(frame);
    (top + 1..frame.len())
        .find(|y| {
            let inside = inner(&frame[*y]);
            inside.starts_with('\u{2570}')
                || (!inside.is_empty() && inside.chars().all(|cell| cell == '\u{2500}'))
        })
        .expect("the input frame's bottom edge is drawn")
}

/// A draft wider than the composer wraps, so its first and its last word both stay on screen.
///
/// The frame is 100 columns wide because the chip naming the bot takes its columns from the draft:
/// at 80 columns the draft column holds about 37 characters, so 200 need seven rows and the first
/// word scrolls under the count. A wider page keeps the six-row promise for the same draft.
#[test]
fn ui_06_a_200_character_draft_draws_its_first_and_last_word_in_at_most_6_rows() {
    let mut state = chat_state(100, 24);
    state.chat_view.mode = ChatMode::Typing;
    state.chat_view.draft = draft_of(200, "alphaword", "omegaword");
    state.chat_view.caret = state.chat_view.draft.chars().count();

    let frame = draw_frame(&state, 100, 24);
    assert!(
        frame.iter().any(|row| row.contains("alphaword")),
        "{frame:#?}"
    );
    assert!(
        frame.iter().any(|row| row.contains("omegaword")),
        "{frame:#?}"
    );
    let top = top_rule_row(&frame);
    let bottom = bottom_rule_row(&frame);
    assert!(bottom > top, "{frame:#?}");
    assert!(
        bottom - top - 1 <= 6,
        "{} rows inside the frame: {frame:#?}",
        bottom - top - 1
    );
}

/// A draft past 30 percent of the terminal's rows draws that many, seven at 24 rows, and counts
/// the rows it does not draw on the rule above it.
#[test]
fn ui_06_a_long_draft_draws_7_rows_and_counts_the_rest() {
    let mut state = chat_state(80, 24);
    state.chat_view.mode = ChatMode::Typing;
    state.chat_view.draft = draft_of(700, "alphaword", "omegaword");
    state.chat_view.caret = state.chat_view.draft.chars().count();

    let frame = draw_frame(&state, 80, 24);
    let top = top_rule_row(&frame);
    let bottom = bottom_rule_row(&frame);
    assert_eq!(bottom - top - 1, 7, "{frame:#?}");
    assert!(frame[bottom - 1].contains("omegaword"), "{frame:#?}");
    let rule = frame[top].trim_end();
    let hidden: usize = rule
        .split_once('\u{2191}')
        .and_then(|(_, rest)| rest.split_whitespace().next())
        .and_then(|word| word.parse().ok())
        .expect("the rule counts the rows it does not draw");
    assert!(hidden >= 1, "{rule:?}");
    // The caret at the start of the draft leaves the hidden rows below, on the other rule.
    state.chat_view.caret = 0;
    let frame = draw_frame(&state, 80, 24);
    let below = format!("\u{2193} {hidden} more line");
    assert!(frame.iter().any(|row| row.contains(&below)), "{frame:#?}");

    // A short terminal still draws the draft row the caret sits on, between the same two rules.
    let mut state = chat_state(24, 8);
    state.chat_view.mode = ChatMode::Typing;
    state.chat_view.draft = draft_of(700, "alphaword", "omegaword");
    state.chat_view.caret = state.chat_view.draft.chars().count();
    let frame = draw_frame(&state, 24, 8);
    let row = frame
        .iter()
        .find(|row| in_pane(row).starts_with(" \u{276f} "))
        .expect("the composer's input row is drawn");
    assert!(row.contains("omegaword"), "{row:?}");
    assert!(
        !row.contains('\u{2191}') && !row.contains('+'),
        "the input row counts the rows it cannot draw: {row:?}"
    );
}

/// A draft past the composer's rows takes them from the transcript window only while the window
/// keeps three rows. The folded question has its own fixed row above those transcript rows.
#[test]
fn ui_06_a_long_draft_leaves_three_transcript_rows() {
    let mut state = base(59, 12);
    land(&mut state, Surface::Chat, Payload::Chat(ten_messages()));
    state.chat_view.mode = ChatMode::Typing;
    state.chat_view.draft = draft_of(700, "alphaword", "omegaword");
    state.chat_view.caret = state.chat_view.draft.chars().count();
    assert_eq!(state.body_rows(), 12, "59x12 is the whole terminal");
    assert_eq!(
        bots_tui::layout::chat::chat_window_rows(&state),
        3,
        "the window keeps three transcript rows"
    );

    let frame = draw_frame(&state, 59, 12);
    let top = top_rule_row(&frame);
    let list_top = usize::from(bots_tui::layout::frame::body_rect(&state).y);
    assert_eq!(
        top - list_top,
        4,
        "three transcript rows and the folded question row stand above the composer's rule: {frame:#?}"
    );
    assert!(
        frame[top - 1].contains("Ctrl+] brings it back"),
        "the folded question keeps its own row: {frame:#?}"
    );
    assert!(frame.join("\n").contains("omegaword"), "{frame:#?}");
}

/// A paste lands at the caret with its line feeds kept, and never sends.
#[test]
fn paste_lands_at_the_caret_with_its_line_feeds() {
    let mut state = chat_state(80, 24);
    state.chat_view.mode = ChatMode::Typing;
    state.chat_view.draft = "a".to_string();
    state.chat_view.caret = 1;
    let effects = update(&mut state, Msg::Paste("b\nc\r\nd".to_string()));
    assert!(effects.is_empty(), "{effects:?}");
    assert_eq!(state.chat_view.draft, "ab\nc\nd");
}

/// A chat state in typing mode with this line typed at the composer, so the caret ends past it.
fn typing_state(text: &str) -> State {
    let mut state = chat_state(80, 24);
    state.chat_view.mode = ChatMode::Typing;
    for c in text.chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    state
}

/// Ctrl+J types one line feed at the caret, so the silent key sends one message with one line feed.
#[test]
fn ui_19_ctrl_j_between_two_words_sends_one_message_with_one_line_feed() {
    let mut state = typing_state("hello");
    no_question(&mut state);
    update(&mut state, Msg::Key(Key::Ctrl('j')));
    for c in "world".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    assert_eq!(state.chat_view.draft, "hello\nworld");
    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert_eq!(
        effects,
        vec![Effect::ChatSend {
            bot: hello(),
            text: "hello\nworld".to_string(),
        }]
    );
}

/// A paste keeps its line feeds, reading a carriage return and line feed pair or a lone carriage
/// return as one line feed.
#[test]
fn ui_19_a_paste_keeps_its_line_feeds() {
    let mut state = chat_state(80, 24);
    state.chat_view.mode = ChatMode::Typing;
    let effects = update(&mut state, Msg::Paste("a\r\nb\rc\nd".to_string()));
    assert!(effects.is_empty(), "{effects:?}");
    assert_eq!(state.chat_view.draft, "a\nb\nc\nd");
}

/// The cell the terminal cursor sits on after drawing the whole shell at 80x24.
fn cursor_cell(state: &State) -> (u16, u16) {
    let mut terminal = Terminal::new(TestBackend::new(80, 24)).expect("the test terminal opens");
    terminal
        .draw(|frame| bots_tui::screens::draw(frame, state, &Options::default()))
        .expect("the frame draws");
    let cursor = terminal.backend().cursor_position();
    (cursor.x, cursor.y)
}

/// A character typed between two others lands where the caret is, so the caret follows the text.
#[test]
fn ui_20_typing_ac_then_left_then_b_gives_abc() {
    let mut state = typing_state("ac");
    update(&mut state, Msg::Key(Key::Left));
    update(&mut state, Msg::Key(Key::Char('b')));
    assert_eq!(state.chat_view.draft, "abc");
    assert_eq!(state.chat_view.caret, 2);
}

/// Home takes the caret to the start of its line, Right steps it one character and Backspace
/// removes the character before it. End returns it to the end of the line.
#[test]
fn ui_20_home_end_and_backspace_act_at_the_caret() {
    let mut state = typing_state("hello");
    update(&mut state, Msg::Key(Key::Home));
    assert_eq!(state.chat_view.caret, 0, "Home does not reach the start");
    update(&mut state, Msg::Key(Key::Right));
    update(&mut state, Msg::Key(Key::Backspace));
    assert_eq!(state.chat_view.draft, "ello");
    assert_eq!(state.chat_view.caret, 0);
    update(&mut state, Msg::Key(Key::End));
    assert_eq!(state.chat_view.caret, 4);
}

/// A caret at the start of an empty draft has nowhere to go, so neither arrow moves it.
#[test]
fn ui_20_left_and_right_stop_at_the_ends() {
    let mut state = typing_state("");
    update(&mut state, Msg::Key(Key::Left));
    update(&mut state, Msg::Key(Key::Right));
    assert_eq!(state.chat_view.draft, "");
    assert_eq!(state.chat_view.caret, 0);
}

/// The terminal cursor sits on the caret's cell, one column further right for a caret one
/// character further in.
#[test]
fn ui_20_the_cursor_sits_on_the_caret_cell() {
    let mut state = typing_state("abc");
    state.chat_view.caret = 0;
    let (start, _) = cursor_cell(&state);
    state.chat_view.caret = 1;
    let (one, _) = cursor_cell(&state);
    assert_eq!(one, start + 1, "the cursor is not on the caret's cell");
}

/// The caret walk breaks the draft exactly as the composer's wrap does, so a caret lands on the
/// row and the column the draft draws it at.
#[test]
fn ui_20_draft_caret_maps_a_wrapped_draft() {
    assert_eq!(draft_caret("aaa bbbbb", 6, 9), (1, 5));
    assert_eq!(draft_caret("aaa bbbbb", 6, 3), (0, 3));
    assert_eq!(draft_caret("ab\ncd", 10, 2), (0, 2));
}

/// Enter removes the hidden characters from the draft before the send, and the status row names
/// how many it removed.
#[test]
fn ui_13_enter_removes_a_zero_width_space_and_names_the_count() {
    let mut state = chat_state(80, 24);
    no_question(&mut state);
    state.chat_view.mode = ChatMode::Typing;
    assert!(update(&mut state, Msg::Paste("hi\u{200b}there".to_string())).is_empty());

    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert_eq!(
        effects,
        vec![Effect::ChatSend {
            bot: hello(),
            text: "hithere".to_string(),
        }]
    );
    assert_eq!(
        state.last_error,
        Some(StatusLine {
            source: Source::ChatSend,
            text: "Removed 1 hidden character before sending.".to_string(),
        })
    );
    // A blank row stands between the working row and the composer's top rule, and another above
    // the working row, so the pane's notice stands three rows above the rule; the status row
    // keeps the screen-wide line.
    let frame = draw_frame(&state, 80, 24);
    let rule = top_rule_row(&frame);
    assert_eq!(
        inner(&frame[rule - 1]),
        "",
        "the air row under the working row: {frame:#?}"
    );
    assert!(
        frame[rule - 2].contains("Working"),
        "the working row stands above the composer's rule: {frame:#?}"
    );
    assert_eq!(
        inner(&frame[rule - 3]),
        "",
        "the blank row over the working row: {frame:#?}"
    );
    assert_eq!(
        inner(&frame[rule - 4]),
        "Removed 1 hidden character before sending."
    );
    assert!(
        !frame[23].contains("Removed 1 hidden character"),
        "{:?}",
        frame[23]
    );

    // The reply of the send that drew the notice does not clear it, so the count stays readable.
    let effects = update(
        &mut state,
        Msg::ChatSent {
            bot: hello(),
            conversation: None,
            text: "hithere".to_string(),
            outcome: Ok(ChatOk {
                code: 0,
                warning: None,
            }),
        },
    );
    assert_eq!(
        effects,
        vec![Effect::Fetch {
            surface: Surface::Chat,
            bot: Some(hello()),
            generation: 2,
        }]
    );
    assert_eq!(state.chat_view.sending, None);
    assert_eq!(
        state.last_error,
        Some(StatusLine {
            source: Source::ChatSend,
            text: "Removed 1 hidden character before sending.".to_string(),
        })
    );

    // The next send removes nothing, so its own reply clears the notice.
    assert!(update(&mut state, Msg::Paste("plain".to_string())).is_empty());
    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert_eq!(
        effects,
        vec![Effect::ChatSend {
            bot: hello(),
            text: "plain".to_string(),
        }]
    );
    assert_eq!(
        state.last_error,
        Some(StatusLine {
            source: Source::ChatSend,
            text: "Removed 1 hidden character before sending.".to_string(),
        })
    );
    update(
        &mut state,
        Msg::ChatSent {
            bot: hello(),
            conversation: None,
            text: "plain".to_string(),
            outcome: Ok(ChatOk {
                code: 0,
                warning: None,
            }),
        },
    );
    assert_eq!(state.chat_view.sending, None);
    assert_eq!(state.last_error, None);

    // A draft of hidden characters only sends nothing, and the count is still drawn.
    let mut state = chat_state(80, 24);
    state.chat_view.mode = ChatMode::Typing;
    no_question(&mut state);
    assert!(update(&mut state, Msg::Paste("\u{200b}\u{200b}".to_string())).is_empty());

    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert!(effects.is_empty(), "{effects:?}");
    assert_eq!(
        state.last_error,
        Some(StatusLine {
            source: Source::ChatSend,
            text: "Removed 2 hidden characters before sending.".to_string(),
        })
    );
    let frame = draw_frame(&state, 80, 24);
    let rule = top_rule_row(&frame);
    assert_eq!(
        inner(&frame[rule - 1]),
        "",
        "the blank row over the input's rule:{frame:#?}"
    );
    assert_eq!(
        inner(&frame[rule - 2]),
        "Removed 2 hidden characters before sending."
    );
}

/// A line typed in the chat tab is appended, read back by the reducer and read back by the verb.
#[test]
fn send_reads_back_through_the_transcript() {
    let fx = fixture("chat-send-reads-back", "ok");
    let mut terminal = Terminal::new(TestBackend::new(80, 24)).expect("the test terminal opens");
    let mut app = app_on_chat(&mut terminal, &fx);
    assert_eq!(app.handle(Msg::Tick { now: now() }), None);
    assert!(app.settle(Duration::from_secs(10)), "the first reads land");

    // The bot's question is closed and answered elsewhere, so the bot takes a message.
    assert_eq!(app.handle(Msg::Key(Key::Esc)), None);
    no_question(&mut app.state);
    let drawn = draw_frame(&app.state, 80, 24);
    let main = bots_tui::layout::frame::body_rect(&app.state);
    let page: String = drawn
        .iter()
        .map(|row| {
            row.chars()
                .skip(usize::from(main.x))
                .take(usize::from(main.width))
                .collect::<String>()
        })
        .collect::<Vec<_>>()
        .join(" ");
    let flat = page.split_whitespace().collect::<Vec<_>>().join(" ");
    assert!(
        flat.contains("what changed on main since yesterday?"),
        "{drawn:#?}"
    );
    assert!(
        flat.contains("Three merges: the lint fix, the changelog and the CI cache bump."),
        "{drawn:#?}"
    );

    assert_eq!(app.handle(Msg::Key(Key::Enter)), None);
    for c in ['h', 'e', 'l', 'l', 'o'] {
        assert_eq!(app.handle(Msg::Key(Key::Char(c))), None);
    }
    assert_eq!(app.handle(Msg::Key(Key::Enter)), None);
    assert!(
        app.settle(Duration::from_secs(10)),
        "the send and its read land"
    );

    let texts: Vec<&str> = app
        .state
        .chat
        .rows
        .messages
        .iter()
        .map(|message| message.text.as_str())
        .collect();
    assert!(texts.ends_with(&["hello", "fixture reply"]), "{texts:?}");

    let read = chat_transcript(&fx.program, &hello(), &AtomicBool::new(false))
        .expect("the transcript reads");
    match read.payload {
        Payload::Chat(transcript) => {
            let len = transcript.messages.len();
            assert_eq!(transcript.messages[len - 2].text, "hello");
        }
        other => panic!("the chat read carries a transcript, not {other:?}"),
    }
}

/// Draws the whole shell at one size under one set of flags, so a test can read the ASCII frame.
fn draw_with(state: &State, cols: u16, rows: u16, opts: Options) -> Vec<String> {
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
    terminal
        .draw(|frame| bots_tui::screens::draw(frame, state, &opts))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer();
    (0..rows)
        .map(|y| (0..cols).map(|x| buffer[(x, y)].symbol()).collect())
        .collect()
}

/// The chat title and the working line count the seconds since the send started.
#[test]
fn ui_12_the_working_line_counts_the_seconds_since_the_send() {
    let mut state = chat_state(80, 24);
    no_question(&mut state);
    let started = state.now;
    state.chat_view.mode = ChatMode::Typing;
    for c in "ping".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert!(
        effects
            .iter()
            .any(|effect| matches!(effect, Effect::ChatSend { .. })),
        "the send is out: {effects:?}"
    );
    assert!(state.chat_view.sending.is_some(), "the send is in flight");

    for step in 1..=3 {
        update(
            &mut state,
            Msg::Tick {
                now: started + step * 1_000,
            },
        );
    }

    let drawn = draw_frame(&state, 80, 24);
    assert!(
        drawn
            .iter()
            .any(|row| row.contains("Working") && row.contains("(3s)")),
        "no working line counts the seconds: {drawn:#?}"
    );

    let ascii = draw_with(
        &state,
        80,
        24,
        Options {
            ascii: true,
            ..Options::default()
        },
    );
    let row = match ascii
        .iter()
        .find(|row| row.contains("Working") && row.contains("(3s)"))
    {
        Some(row) => row,
        None => panic!("no ascii working line counts the seconds: {ascii:#?}"),
    };
    assert!(row.is_ascii(), "the ascii working line draws {row:?}");

    assert_eq!(elapsed_label(75_000), "1m 15s");
}

/// A short window keeps the working line while a send is in flight, rather than spending its
/// last row on the message text above it.
#[test]
fn ui_12_a_short_window_keeps_the_working_line() {
    let mut state = chat_state(80, 8);
    no_question(&mut state);
    assert_eq!(
        state.chat.rows.messages.len(),
        2,
        "the page holds the shown bot's two turns"
    );
    state.chat_view.mode = ChatMode::Typing;
    for c in "ping".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    let effects = update(&mut state, Msg::Key(Key::Enter));
    assert!(
        effects
            .iter()
            .any(|effect| matches!(effect, Effect::ChatSend { .. })),
        "the send is out: {effects:?}"
    );
    assert!(state.chat_view.sending.is_some(), "the send is in flight");
    assert_eq!(
        bots_tui::layout::chat::chat_window_rows(&state),
        2,
        "80x8 gives the transcript a two-row window beside the fixed working row"
    );

    let drawn = draw_frame(&state, 80, 8);
    assert!(
        drawn.iter().any(|row| row.contains("Working")),
        "no row draws the working line: {drawn:#?}"
    );
}

/// A four-row and a five-row window keep the working line while a send is in flight, rather than
/// spending their rows on the message text above it.
#[test]
fn ui_12_a_four_and_five_row_window_keeps_the_working_line() {
    for rows in [16, 17] {
        let mut state = chat_state(80, rows);
        no_question(&mut state);
        assert_eq!(
            state.chat.rows.messages.len(),
            2,
            "the page holds the shown bot's two turns at 80x{rows}"
        );
        state.chat_view.mode = ChatMode::Typing;
        for c in "ping".chars() {
            update(&mut state, Msg::Key(Key::Char(c)));
        }
        let effects = update(&mut state, Msg::Key(Key::Enter));
        assert!(
            effects
                .iter()
                .any(|effect| matches!(effect, Effect::ChatSend { .. })),
            "the send is out at 80x{rows}: {effects:?}"
        );
        assert!(
            state.chat_view.sending.is_some(),
            "the send is in flight at 80x{rows}"
        );

        let drawn = draw_frame(&state, 80, rows);
        assert!(
            drawn.iter().any(|row| row.contains("Working")),
            "no row draws the working line at 80x{rows}: {drawn:#?}"
        );
    }
}

/// A transcript of ten messages, alternating human and bot, each with its own short text.
fn ten_messages() -> Transcript {
    let messages = (1..=10)
        .map(|index| Message {
            id: format!("m{index}"),
            bot_id: HELLO.to_string(),
            role: if index % 2 == 1 {
                Role::Human
            } else {
                Role::Bot
            },
            text: format!("msg-{index:02}"),
            at: NOW.to_string(),
            run_id: None,
            by: if index % 2 == 1 {
                "ada".to_string()
            } else {
                "bot".to_string()
            },
        })
        .collect();
    Transcript {
        version: 1,
        conversation_id: HELLO.to_string(),
        messages,
    }
}

/// A conversation of the given messages, in file order, so a test reads the history it sets.
fn transcript_of(messages: &[(Role, &str)]) -> Transcript {
    Transcript {
        version: 1,
        conversation_id: HELLO.to_string(),
        messages: messages
            .iter()
            .enumerate()
            .map(|(index, (role, text))| Message {
                id: format!("m{index}"),
                bot_id: HELLO.to_string(),
                role: role.clone(),
                text: (*text).to_string(),
                at: NOW.to_string(),
                run_id: None,
                by: if *role == Role::Human {
                    "ada".to_string()
                } else {
                    "bot".to_string()
                },
            })
            .collect(),
    }
}

/// The first good read of a conversation fills the history with its human lines, and a later read
/// of the same conversation leaves them alone.
#[test]
fn ui_14_a_fresh_start_fills_the_history_from_the_transcript() {
    let mut state = base(80, 24);
    assert!(
        state.chat_view.history.is_empty(),
        "{:?}",
        state.chat_view.history
    );

    land(
        &mut state,
        Surface::Chat,
        Payload::Chat(transcript_of(&[
            (Role::Human, "first line"),
            (Role::Bot, "reply"),
            (Role::Human, "second line"),
        ])),
    );

    assert_eq!(update(&mut state, Msg::Key(Key::Enter)), Vec::new());
    assert_eq!(state.chat_view.mode, ChatMode::Typing);
    update(&mut state, Msg::Key(Key::Up));
    assert_eq!(state.chat_view.draft, "second line");
    update(&mut state, Msg::Key(Key::Up));
    assert_eq!(state.chat_view.draft, "first line");

    land(
        &mut state,
        Surface::Chat,
        Payload::Chat(transcript_of(&[
            (Role::Human, "first line"),
            (Role::Bot, "reply"),
            (Role::Human, "second line"),
            (Role::Human, "third line"),
        ])),
    );
    assert_eq!(
        state.chat_view.history,
        vec!["first line".to_string(), "second line".to_string()]
    );
}

/// Ctrl+U empties the draft, and Up brings the cleared `abc` back to the composer.
#[test]
fn ui_15_ctrl_u_clears_abc_and_up_brings_it_back() {
    let mut state = typing_state("abc");
    let effects = update(&mut state, Msg::Key(Key::Ctrl('u')));
    assert!(effects.is_empty(), "{effects:?}");
    assert_eq!(state.chat_view.draft, "");
    update(&mut state, Msg::Key(Key::Up));
    assert_eq!(state.chat_view.draft, "abc");
}

/// An empty draft has nothing worth keeping, so Ctrl+U leaves the history as it was.
#[test]
fn ui_15_an_empty_draft_is_left_and_stores_nothing() {
    let mut state = chat_state(80, 24);
    state.chat_view.mode = ChatMode::Typing;
    state.chat_view.history = vec!["one".to_string()];
    let effects = update(&mut state, Msg::Key(Key::Ctrl('u')));
    assert!(effects.is_empty(), "{effects:?}");
    assert_eq!(state.chat_view.history, vec!["one".to_string()]);
}

/// A draft that is already the newest history line is not stored a second time.
#[test]
fn ui_15_a_draft_equal_to_the_newest_line_is_not_stored_twice() {
    let mut state = typing_state("abc");
    state.chat_view.history = vec!["abc".to_string()];
    update(&mut state, Msg::Key(Key::Ctrl('u')));
    assert_eq!(state.chat_view.history, vec!["abc".to_string()]);
    assert_eq!(state.chat_view.draft, "");
}

/// A window scrolled up counts the messages whose first line is still below it on its last row,
/// under a blank row, and the count goes away at the bottom of the transcript.
#[test]
fn ui_11_a_scrolled_window_counts_the_newer_messages_below_it() {
    let mut state = base(80, 24);
    // No ask waits, so the transcript's last row stands right on the composer's rule.
    state.inbox.rows.clear();
    let transcript = ten_messages();
    let texts: Vec<String> = transcript
        .messages
        .iter()
        .map(|message| message.text.clone())
        .collect();
    land(&mut state, Surface::Chat, Payload::Chat(transcript));
    assert_eq!(state.chat_view.mode, ChatMode::Main);
    assert_eq!(state.chat_view.scroll_from_bottom, 0);

    update(&mut state, Msg::Key(Key::PageUp));
    assert!(
        state.chat_view.scroll_from_bottom > 0,
        "PgUp scrolls the window up"
    );

    let frame = draw_frame(&state, 80, 24);
    let rule = top_rule_row(&frame);
    assert_eq!(
        inner(&frame[rule - 1]),
        "",
        "the blank row over the input's rule: {frame:#?}"
    );
    let at = frame
        .iter()
        .position(|row| row.contains("newer message"))
        .expect("the scrolled window counts the messages below it");
    assert_eq!(
        at,
        rule - 2,
        "the marker does not take the transcript's last row: {frame:#?}"
    );
    let marker = &frame[at];
    assert!(
        in_pane(marker).trim_start().starts_with('\u{2193}'),
        "{marker:?}"
    );
    assert_eq!(
        inner(&frame[at - 1]),
        "",
        "the row above the marker is blank: {frame:#?}"
    );

    let counted: usize = in_pane(marker)
        .split_whitespace()
        .nth(1)
        .and_then(|word| word.parse().ok())
        .expect("the marker counts the messages below the window");
    assert!(
        frame
            .iter()
            .any(|row| texts.iter().any(|text| row.contains(text.as_str()))),
        "no message text is drawn: {frame:#?}"
    );
    // The count names the messages whose first line is still below the window: a turn the window
    // cuts between its head and its text counts as on screen, not below it.
    let lines =
        bots_tui::layout::chat::chat_lines(&state, bots_tui::layout::chat::chat_width(&state));
    let end = lines.len() - state.chat_view.scroll_from_bottom;
    let below = lines[end..]
        .iter()
        .filter(|line| matches!(line, bots_tui::layout::chat::ChatLine::Head(_)))
        .count();
    assert_eq!(counted, below, "{frame:#?}");
    assert!(
        below < texts.len(),
        "the window never scrolled up: {frame:#?}"
    );

    while state.chat_view.scroll_from_bottom > 0 {
        update(&mut state, Msg::Key(Key::PageDown));
    }
    let frame = draw_frame(&state, 80, 24);
    assert!(
        !frame.iter().any(|row| row.contains("newer message")),
        "{frame:#?}"
    );
}

/// Paging up to the limit reaches the first line of the transcript, so the oldest message can be
/// read with the marker for the newer ones below it.
#[test]
fn ui_11_page_up_to_the_limit_reaches_the_first_message() {
    let mut state = base(80, 24);
    land(&mut state, Surface::Chat, Payload::Chat(ten_messages()));
    assert_eq!(state.chat_view.mode, ChatMode::Main);

    for _ in 0..50 {
        update(&mut state, Msg::Key(Key::PageUp));
    }
    assert!(
        state.chat_view.scroll_from_bottom > 0,
        "PgUp scrolls the window up"
    );

    let frame = draw_frame(&state, 80, 24);
    assert!(
        frame.iter().any(|row| row.contains("msg-01")),
        "the first message is drawn: {frame:#?}"
    );
}

/// A window of one row keeps a message text line when it is scrolled up, rather than spending its
/// only row on the newer-messages marker or on a label.
#[test]
fn ui_11_a_short_scrolled_window_keeps_a_message_line() {
    let mut state = base(40, 8);
    state.inbox.rows.clear();
    land(&mut state, Surface::Chat, Payload::Chat(ten_messages()));
    assert_eq!(state.chat_view.mode, ChatMode::Main);

    update(&mut state, Msg::Key(Key::Up));
    assert_eq!(state.chat_view.scroll_from_bottom, 1);

    let frame = draw_frame(&state, 40, 8);
    // A conversation gives the transcript every row above the composer's top rule.
    let body = &frame[..top_rule_row(&frame)];
    assert!(
        !body.iter().any(|row| row.contains("newer message")),
        "a short window has no room for the marker: {frame:#?}"
    );
    assert!(
        body.iter().any(|row| row.contains("msg-")),
        "the window keeps a message text line: {frame:#?}"
    );
}

/// One Up press at the head of a transcript longer than its pane hides only the head row of the
/// newest message, so no message is below the window and no marker counts zero of them.
#[test]
fn ui_11_one_up_press_at_the_head_draws_no_zero_count() {
    // Twenty short turns keep the transcript longer than its pane at every size below, where ten
    // would fit whole in a desktop window now that each turn draws one row fewer.
    let long: Transcript = {
        let messages = (1..=20)
            .map(|index| Message {
                id: format!("m{index}"),
                bot_id: HELLO.to_string(),
                role: if index % 2 == 1 {
                    Role::Human
                } else {
                    Role::Bot
                },
                text: format!("msg-{index:02}"),
                at: NOW.to_string(),
                run_id: None,
                by: if index % 2 == 1 {
                    "ada".to_string()
                } else {
                    "bot".to_string()
                },
            })
            .collect();
        Transcript {
            version: 1,
            conversation_id: HELLO.to_string(),
            messages,
        }
    };
    for (cols, rows) in [(80u16, 24u16), (140, 34), (46, 36), (40, 8)] {
        let mut state = base(cols, rows);
        land(&mut state, Surface::Chat, Payload::Chat(long.clone()));
        update(&mut state, Msg::Key(Key::Up));
        assert_eq!(state.chat_view.scroll_from_bottom, 1);
        let frame = draw_frame(&state, cols, rows);
        assert!(
            !frame.iter().any(|row| row.contains("\u{2193} 0")),
            "{cols}x{rows}: a marker counts zero newer messages: {frame:#?}"
        );
    }
}

/// Walking a five-row window up to its limit draws the text of every message, so no message is
/// left readable only by its facts line.
#[test]
fn ui_11_a_five_row_window_shows_every_message_text_while_scrolling() {
    // A conversation gives the transcript every row the composer leaves.
    let mut state = base(80, 13);
    state.inbox.rows.clear();
    land(&mut state, Surface::Chat, Payload::Chat(ten_messages()));
    assert_eq!(state.chat_view.mode, ChatMode::Main);
    assert_eq!(
        bots_tui::layout::chat::chat_window_rows(&state),
        8,
        "80x13 gives the transcript an eight-row window"
    );

    let mut frames = vec![draw_frame(&state, 80, 13)];
    loop {
        let before = state.chat_view.scroll_from_bottom;
        update(&mut state, Msg::Key(Key::Up));
        if state.chat_view.scroll_from_bottom == before {
            break;
        }
        frames.push(draw_frame(&state, 80, 13));
    }

    // The first Up press hides only the newest message's facts line, so no message is below the
    // window and no newer marker is drawn yet.
    let first_up = &frames[1];
    assert!(
        first_up.iter().any(|row| row.contains("above")),
        "the first Up press draws the earlier marker: {first_up:#?}"
    );
    assert!(
        !first_up.iter().any(|row| row.contains("newer")),
        "the first Up press has no newer message to count: {first_up:#?}"
    );
    // The five-row window gives the newer marker one row, so the earlier marker still has room
    // once a message is below the window.
    let counted = frames
        .iter()
        .find(|frame| frame.iter().any(|row| row.contains("newer")))
        .expect("a later Up press draws the newer marker");
    assert!(
        counted.iter().any(|row| row.contains("above")),
        "the newer marker leaves the earlier marker room: {counted:#?}"
    );

    for index in 1..=10 {
        let text = format!("msg-{index:02}");
        assert!(
            frames
                .iter()
                .any(|frame| frame.iter().any(|row| row.contains(&text))),
            "{text} is never drawn while the window scrolls up: {frames:#?}"
        );
    }
}

/// A transcript that fits its window whole does not scroll, so Up leaves the newest text in place
/// rather than trading it for a marker that counts nothing.
#[test]
fn ui_11_a_transcript_that_fits_does_not_scroll() {
    // A conversation gives the transcript every row the composer leaves.
    let mut state = base(80, 24);
    // No ask waits, so the folded ask row takes none of the window.
    state.inbox.rows.clear();
    land(
        &mut state,
        Surface::Chat,
        Payload::Chat(transcript_of(&[
            (Role::Human, "first line"),
            (Role::Bot, "reply"),
            (Role::Human, "second line"),
        ])),
    );
    assert_eq!(state.chat_view.mode, ChatMode::Main);
    assert_eq!(
        bots_tui::layout::chat::chat_window_rows(&state),
        18,
        "80x24 gives the transcript eighteen rows, the last left as air over the input rule"
    );

    update(&mut state, Msg::Key(Key::Up));
    assert_eq!(
        state.chat_view.scroll_from_bottom, 0,
        "a transcript that fits its window has nothing above it to scroll to"
    );

    let frame = draw_frame(&state, 80, 24);
    assert!(
        !frame.iter().any(|row| row.contains("newer")),
        "no row counts newer messages over a transcript that fits: {frame:#?}"
    );
}

/// A scrolled window of four rows or more fills every row it has, and every window from two to
/// eight rows draws each message's text at some scroll step, so no message is left readable only by
/// its facts line. A turn takes two rows at least, its text and the facts line under it, so the
/// sweep starts at the two rows that hold both. A message that wraps to three lines is in the sweep
/// too.
///
/// A scrolled window of three rows or fewer keeps the whole-turn cut, so it owes a message text
/// line at every step. One of four rows or more cuts its lines by line: a step of such a window can
/// land on a facts line or on the blank between two turns, and what it owes is the filled window
/// that moves the text by one line.
#[test]
fn ui_11_every_window_and_scroll_step_draws_a_message_text() {
    let long = draft_of(200, "alphaword", "omegaword");
    let mut cases = (1..=6)
        .map(|n| {
            let messages = (1..=n)
                .map(|index| {
                    let role = if index % 2 == 1 {
                        Role::Human
                    } else {
                        Role::Bot
                    };
                    (role, format!("msg-{index:02}"))
                })
                .collect();
            (format!("n={n}"), messages)
        })
        .collect::<Vec<_>>();
    cases.push((
        "n=3 long".to_string(),
        vec![
            (Role::Human, "msg-01".to_string()),
            (Role::Bot, long),
            (Role::Human, "msg-03".to_string()),
        ],
    ));

    for (label, messages) in cases {
        let pairs: Vec<(Role, &str)> = messages
            .iter()
            .map(|(role, text)| (role.clone(), text.as_str()))
            .collect();
        let mut state = base(80, 24);
        state.inbox.rows.clear();
        land(
            &mut state,
            Surface::Chat,
            Payload::Chat(transcript_of(&pairs)),
        );
        let all = bots_tui::layout::chat::chat_lines(&state, 80);
        let len = all.len();
        let every: Vec<String> = all
            .into_iter()
            .filter_map(|line| match line {
                bots_tui::layout::chat::ChatLine::Text(text) => Some(text.line),
                _ => None,
            })
            .collect();

        // A turn is its head and its text, so the sweep starts at the two rows a turn needs and a
        // one-row window is left out of it.
        for rows in 2..=8 {
            let mut drawn: Vec<String> = Vec::new();
            for s in 0..=(len + 2) {
                state.chat_view.scroll_from_bottom = s;
                let window = bots_tui::layout::chat::chat_window(&state, 80, rows);
                assert!(
                    window.len() <= rows,
                    "{label} rows={rows} s={s}: {} lines for {rows} rows: {window:?}",
                    window.len()
                );
                // A scrolled window of four rows or more cuts by line and draws every row it has,
                // so no notch trades a line of the conversation for a blank.
                if s > 0 && rows > 3 && len > rows {
                    assert_eq!(
                        window.len(),
                        rows,
                        "{label} rows={rows} s={s}: {} lines for {rows} rows: {window:?}",
                        window.len()
                    );
                }
                // A window of three rows or fewer keeps the turn cut, so it still owes a message
                // text line at every step rather than a facts line or a blank alone.
                if rows <= 3 {
                    assert!(
                        window
                            .iter()
                            .any(|line| matches!(line, bots_tui::layout::chat::ChatLine::Text(_))),
                        "{label} rows={rows} s={s}: no message text drawn: {window:?}"
                    );
                }
                drawn.extend(window.iter().filter_map(|line| match line {
                    bots_tui::layout::chat::ChatLine::Text(text) => Some(text.line.clone()),
                    _ => None,
                }));
                // A marker that counts zero is the jump-to-bottom button over a scroll inside the
                // newest message's own lines, so it stands only while the window is scrolled.
                if window
                    .iter()
                    .any(|line| matches!(line, bots_tui::layout::chat::ChatLine::Newer(0)))
                {
                    assert!(s > 0, "{label} rows={rows}: a jump button at the bottom");
                }
                // A scroll kept from a smaller terminal must not draw a newer marker over a
                // transcript that fits with the divider's rows to spare.
                if len + 2 <= rows {
                    assert!(
                        !window
                            .iter()
                            .any(|line| matches!(line, bots_tui::layout::chat::ChatLine::Newer(_))),
                        "{label} rows={rows} s={s}: a newer marker over a transcript that fits: \
                         {window:?}"
                    );
                }
            }
            let missing: Vec<&String> =
                every.iter().filter(|line| !drawn.contains(*line)).collect();
            assert!(
                missing.is_empty(),
                "{label} rows={rows}: no scroll step draws {missing:?}"
            );
        }
    }
}

/// A chat read the runtime refuses with its JSON object reads as a sentence with a next step, said
/// once, with no brace on the error line or in the frame. The raw line stays in the fields panel.
/// A reason with no sentence of its own reads as its reason and detail.
#[test]
fn a_chat_read_refusal_reads_as_a_sentence_with_a_step() {
    let step = "Pick another bot in the bots list, or run /bots:create.";
    for (reason, sentence) in [
        ("bot-unknown", "hello is not a bot in this repository."),
        ("odd-thing", "odd-thing: hello"),
    ] {
        let fx = fixture(
            &format!("chat-read-refusal-{reason}"),
            &format!("chat-read-refuse-{reason}"),
        );
        let error = chat_transcript(&fx.program, &hello(), &AtomicBool::new(false))
            .expect_err("the read is refused");
        assert!(error.line.contains('{'), "the raw line keeps the object");
        for (cols, rows) in [(80u16, 24u16), (141, 40)] {
            let mut state = base(cols, rows);
            state.chat_view.bot = Some(hello());
            fail_chat(&mut state, &error.line);
            let status = state
                .last_error
                .as_ref()
                .map(|line| line.text.clone())
                .unwrap_or_default();
            assert!(!status.contains('{'), "{status}");
            let frame = draw_frame(&state, cols, rows).join("\n");
            assert!(!frame.contains('{'), "{reason} at {cols}x{rows}:\n{frame}");
            let shown_sentence = if cols >= 141 {
                sentence
            } else {
                "hello is not a bot in this"
            };
            let matches = frame.matches(shown_sentence).count();
            if reason == "bot-unknown" {
                assert_eq!(matches, 1, "{cols}x{rows}:\n{frame}");
            } else {
                assert_eq!(
                    frame.matches("odd-thing: hello").count(),
                    1,
                    "odd-thing at {cols}x{rows}:\n{frame}"
                );
            }
            let shown_step = if cols >= 141 {
                step
            } else {
                "Pick another bot in the bots list"
            };
            assert_eq!(
                frame.contains(shown_step),
                reason == "bot-unknown",
                "{reason} at {cols}x{rows}:\n{frame}"
            );
            update(&mut state, Msg::Key(Key::Ctrl('p')));
            for c in "fields".chars() {
                update(&mut state, Msg::Key(Key::Char(c)));
            }
            update(&mut state, Msg::Key(Key::Enter));
            let fields = draw_frame(&state, cols, rows).join("\n");
            if cols >= 141 {
                assert!(
                    fields.contains('{'),
                    "the fields panel keeps the raw line:\n{fields}"
                );
            } else {
                assert!(
                    fields.contains("error") && fields.contains('\u{2026}'),
                    "the fields panel names the clipped raw line:\n{fields}"
                );
            }
        }
    }
}

/// A start-up state whose first reads are still out, with a draft typed before the operator asks
/// for the next question.
fn before_the_questions(status_read: bool) -> State {
    let mut state = bots_tui::state::start_state(None);
    state.size = Size { cols: 80, rows: 24 };
    state.now = now();
    if status_read {
        land_reply(&mut state, Surface::Status, Ok(status_payload()));
    }
    for c in "hi".chars() {
        update(&mut state, Msg::Key(Key::Char(c)));
    }
    assert_eq!(state.chat_view.draft, "hi");
    state
}

/// The status fixture as a read's payload.
fn status_payload() -> Payload {
    Payload::Status(status_fixture())
}

/// Reduces one read's reply at the surface's newest generation, the way the loop hands it over.
fn land_reply(state: &mut State, surface: Surface, outcome: Result<Payload, &str>) -> Vec<Effect> {
    let remote = match surface {
        Surface::Status => &mut state.status.generation,
        _ => &mut state.inbox.generation,
    };
    *remote += 1;
    let generation = *remote;
    let outcome = outcome
        .map(|payload| bots_tui::state::Read {
            payload,
            warning: None,
        })
        .map_err(|line| bots_tui::state::ReadError {
            kind: bots_tui::state::FailKind::Exit(1),
            line: line.to_string(),
        });
    update(
        state,
        Msg::Fetched {
            surface,
            generation,
            outcome,
        },
    )
}

/// The words the toast draws, empty while none stands.
fn toast(state: &State) -> &str {
    state.toast.as_ref().map_or("", |toast| toast.text.as_str())
}

/// An answer given before the questions were read never becomes a chat message: the number and
/// the `Enter` after an early `Alt+N` are dropped, a paste with them, and the oldest question
/// opens once the read lands.
#[test]
fn an_early_next_question_never_reaches_a_message() {
    for status_read in [false, true] {
        let mut state = before_the_questions(status_read);
        let mut effects = update(&mut state, Msg::Key(Key::Alt('n')));
        assert_eq!(toast(&state), "Reading the questions", "{status_read}");
        effects.extend(update(&mut state, Msg::Key(Key::Char('1'))));
        effects.extend(update(&mut state, Msg::Paste("1\n".to_string())));
        effects.extend(update(&mut state, Msg::Key(Key::Enter)));
        assert!(
            !effects
                .iter()
                .any(|effect| matches!(effect, Effect::ChatSend { .. })),
            "{status_read}: {effects:?}"
        );
        assert_eq!(state.chat_view.draft, "hi", "{status_read}");
        assert!(state.overlay.is_none());

        if !status_read {
            land_reply(&mut state, Surface::Status, Ok(status_payload()));
            update(&mut state, Msg::Key(Key::Char('1')));
            assert_eq!(state.chat_view.draft, "hi", "the first read ends no wait");
        }
        let typed_to = state.chat_view.bot.clone().expect("a bot is shown");
        land_reply(
            &mut state,
            Surface::Inbox,
            Ok(Payload::Inbox(inbox_items())),
        );
        let oldest = bots_tui::state::waiting_walk(&state)
            .first()
            .map(|item| item.id.clone());
        assert!(oldest.is_some(), "the fixture lists a waiting question");
        assert_eq!(
            state.overlay.as_ref().map(|open| open.item_id.clone()),
            oldest,
            "{status_read}"
        );
        assert_eq!(toast(&state), "", "the wait's line goes with the wait");
        // The question can stand on another bot's page, and the draft waits on its own.
        bots_tui::update::tabs::open_or_focus(&mut state, &typed_to.0);
        assert_eq!(state.chat_view.draft, "hi", "{status_read}");
    }
}

/// A questions read that fails ends the wait and says so, and so does a press after the failure;
/// `Esc` ends the wait by hand. The keys then type again.
#[test]
fn a_failed_question_read_ends_the_wait() {
    let mut state = before_the_questions(true);
    update(&mut state, Msg::Key(Key::Alt('n')));
    update(&mut state, Msg::Key(Key::Char('1')));
    land_reply(&mut state, Surface::Inbox, Err("index locked"));
    assert_eq!(toast(&state), "Questions not read");
    assert_eq!(state.chat_view.draft, "hi");
    assert!(state.overlay.is_none());

    state.toast = None;
    update(&mut state, Msg::Key(Key::Alt('n')));
    assert_eq!(toast(&state), "Questions not read");
    update(&mut state, Msg::Key(Key::Char('!')));
    assert_eq!(state.chat_view.draft, "hi!", "the keys type again");

    let mut state = before_the_questions(true);
    update(&mut state, Msg::Key(Key::Alt('n')));
    update(&mut state, Msg::Key(Key::Esc));
    assert_eq!(toast(&state), "");
    update(&mut state, Msg::Key(Key::Char('!')));
    assert_eq!(state.chat_view.draft, "hi!", "Esc gives the keys back");
    land_reply(
        &mut state,
        Surface::Inbox,
        Ok(Payload::Inbox(inbox_items())),
    );
    assert!(state.overlay.is_none(), "a wait given up opens nothing");

    // Keys still leave the screen while it waits.
    let mut state = before_the_questions(true);
    update(&mut state, Msg::Key(Key::Alt('n')));
    update(&mut state, Msg::Key(Key::Ctrl('d')));
    let effects = update(&mut state, Msg::Key(Key::Ctrl('d')));
    assert_eq!(effects, vec![Effect::Quit { code: 0 }]);
}
