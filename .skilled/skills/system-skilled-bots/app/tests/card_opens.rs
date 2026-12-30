// ───────────────────────────────────────────────────────────────────
// MODULE: Card Opens Tests
// ───────────────────────────────────────────────────────────────────

//! A question opens by itself on its bot's page and every key reaches the thing that is on screen, driven through the reducer.
//! Each press goes through `update` and is followed by the frame it leads to, so nothing here calls a handler itself.

mod common;
#[path = "answer_flow/support.rs"]
mod support;

use serde_json::json;

use bots_tui::ids::{BotId, ItemId};
use bots_tui::keys::Key;
use bots_tui::layout::chat::card_drawn;
use bots_tui::model::{
    ActivityGroup, ActivityRow, CheckoutScope, InboxItem, ListenerRow, RunDetail, RunState,
};
use bots_tui::state::card::Answer;
use bots_tui::state::{
    AnswerOk, ChatMode, Effect, FailKind, Msg, Payload, Read, ReadError, Scope, State, Verb, Zone,
};
use bots_tui::update::update;

use support::{
    item, land_change, long_permission, own_words, page, permission, read, replies, ASKED, NOW,
    OTHER,
};

// ───────────────────────────────────────────────────────────────────
// 1. HELPERS
// ───────────────────────────────────────────────────────────────────

/// One key as it arrives with others in one burst: no frame stands between it and the next.
fn burst(state: &mut State, key: Key) -> Vec<Effect> {
    update(state, Msg::Key(key))
}

/// One key typed by hand, with the frame that follows it.
fn press(state: &mut State, key: Key) -> Vec<Effect> {
    let effects = burst(state, key);
    frame(state);
    effects
}

/// A text typed by hand.
fn type_text(state: &mut State, text: &str) -> Vec<Effect> {
    text.chars()
        .flat_map(|c| press(state, Key::Char(c)))
        .collect()
}

/// What a whole drawn frame tells the state.
fn frame(state: &mut State) {
    card_drawn(state);
    state.footer_unseen = false;
}

/// The clock moves on by this many milliseconds and a frame follows.
fn later(state: &mut State, ms: i64) {
    let now = state.now + ms;
    update(state, Msg::Tick { now });
    frame(state);
}

/// The page of `hello` with its question open by itself, drawn and past its first quiet second.
fn guest(fields: serde_json::Value) -> State {
    let mut state = arrived(vec![item(ASKED, "hello", fields)]);
    assert_eq!(opened(&state), Some(ASKED), "the question opens by itself");
    assert!(state.card.as_ref().is_some_and(|card| card.is_guest()));
    later(&mut state, 2_000);
    state
}

/// The page of `hello` in the message box, once these questions were read.
fn arrived(items: Vec<InboxItem>) -> State {
    let mut state = page(items);
    state.chat_view.mode = ChatMode::Typing;
    later(&mut state, 0);
    land_change(&mut state);
    state
}

/// The question whose card is open.
fn opened(state: &State) -> Option<&str> {
    state.overlay.as_ref().map(|open| open.item_id.0.as_str())
}

/// The answer the open card has chosen.
fn chosen(state: &State) -> Option<Answer> {
    state.card.as_ref().and_then(|card| card.chosen())
}

/// The answers among the effects: the question, the words and the scope.
fn sent(effects: &[Effect]) -> Vec<(String, String, Option<Scope>)> {
    effects
        .iter()
        .filter_map(|effect| match effect {
            Effect::SendAnswer(call) => Some((call.id.0.clone(), call.text.clone(), call.scope)),
            _ => None,
        })
        .collect()
}

/// Whether an effect writes: an answer, a message or a verb.
fn writes(effects: &[Effect]) -> bool {
    effects.iter().any(|effect| {
        matches!(
            effect,
            Effect::SendAnswer(_) | Effect::ChatSend { .. } | Effect::Verb { .. }
        )
    })
}

/// The page of `hello` in the message box, with a run of it at work.
fn at_work() -> State {
    let mut state = arrived(Vec::new());
    state.steps.bot = Some(BotId("hello".to_string()));
    state.activity.rows = vec![ActivityGroup {
        rows: vec![ActivityRow {
            identity: "hello".to_string(),
            bot_id: "hello".to_string(),
            state: RunState::Working,
            run_id: Some("20261125T211300Z-0a1b2c3d".to_string()),
            ..ActivityRow::default()
        }],
        ..ActivityGroup::default()
    }];
    state.activity.last_ok_at = Some(state.now);
    assert!(bots_tui::state::cond(&state).at_work, "the run is at work");
    state
}

/// The text of every cell of one frame.
fn drawn(state: &State) -> String {
    use ratatui::{backend::TestBackend, Terminal};
    let backend = TestBackend::new(state.size.cols, state.size.rows);
    let mut terminal = Terminal::new(backend).expect("the backend never fails");
    terminal
        .draw(|frame| bots_tui::screens::draw(frame, state, &bots_tui::Options::default()))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer().clone();
    buffer
        .content()
        .chunks(usize::from(state.size.cols))
        .map(|row| row.iter().map(|cell| cell.symbol()).collect::<String>())
        .collect::<Vec<_>>()
        .join("\n")
}

// ───────────────────────────────────────────────────────────────────
// 2. A CARD THAT OPENED BY ITSELF
// ───────────────────────────────────────────────────────────────────

/// A number takes the card and `Enter` sends the answer it chose, once that choice was drawn.
#[test]
fn a_guest_card_takes_a_number_and_then_enter() {
    let mut state = guest(permission());
    assert!(!writes(&press(&mut state, Key::Char('1'))));
    assert_eq!(chosen(&state), Some(Answer::Yes));
    let effects = press(&mut state, Key::Enter);
    assert_eq!(sent(&effects).len(), 1, "{effects:?}");
    assert_eq!(sent(&effects)[0].0, ASKED);
    assert_eq!(state.chat_view.draft, "");
}

/// The habits that end in `Enter` answer nothing: the arrow that brings the last message back, a
/// number with `Enter` in one burst and a sentence typed at a card nobody asked for.
#[test]
fn a_guest_card_is_not_answered_by_habit() {
    for fields in [permission(), own_words()] {
        let mut state = guest(fields.clone());
        let mut effects = press(&mut state, Key::Up);
        effects.extend(press(&mut state, Key::Enter));
        assert!(sent(&effects).is_empty(), "an arrow answered: {effects:?}");

        let mut state = guest(fields.clone());
        let mut effects = burst(&mut state, Key::Char('1'));
        effects.extend(burst(&mut state, Key::Enter));
        assert!(sent(&effects).is_empty(), "a burst answered: {effects:?}");

        let mut state = guest(fields);
        let mut effects = type_text(&mut state, "look at the tests first");
        assert_eq!(opened(&state), None, "the letters are the message's");
        assert_eq!(state.chat_view.draft, "look at the tests first");
        effects.extend(press(&mut state, Key::Enter));
        assert!(!writes(&effects), "a sentence left: {effects:?}");
        assert_eq!(opened(&state), Some(ASKED));
        assert_eq!(chosen(&state), None);
        assert_eq!(state.chat_view.draft, "look at the tests first");
    }
}

/// A number typed in the first second was meant for the message box.
#[test]
fn a_number_in_the_first_second_is_text() {
    let mut state = arrived(vec![item(ASKED, "hello", replies())]);
    press(&mut state, Key::Char('2'));
    assert_eq!(chosen(&state), None);
    assert_eq!(state.chat_view.draft, "2");
}

/// The clock moves about once a second. A card that opens right before it moves is a second old by
/// that clock a moment later, and a number typed then is still the message's.
#[test]
fn a_tick_right_after_the_card_opened_is_no_quiet_second() {
    let mut state = arrived(vec![item(ASKED, "hello", permission())]);
    later(&mut state, 1_000);
    let mut effects = press(&mut state, Key::Char('1'));
    effects.extend(press(&mut state, Key::Enter));
    assert!(sent(&effects).is_empty(), "{effects:?}");
    assert_eq!(state.chat_view.draft, "1");
}

/// The wheel moves a command longer than its room and leaves the card where it stands. With the
/// command at its end it scrolls the page.
#[test]
fn the_wheel_reads_the_command_before_it_moves_the_page() {
    let mut state = arrived(vec![item(ASKED, "hello", long_permission())]);
    update(
        &mut state,
        Msg::Resize {
            cols: 120,
            rows: 40,
        },
    );
    state.mouse = true;
    frame(&mut state);
    let page = state.chat_view.scroll_from_bottom;
    update(&mut state, Msg::Wheel { up: false });
    assert_eq!(state.overlay_view.top, 1);
    assert_eq!(state.chat_view.scroll_from_bottom, page);
}

/// `no questions` says yes too, so a command nobody read to its end only gets its card opened. Read
/// to its end it waits on a line that names the question.
#[test]
fn no_pass_is_given_on_a_command_that_was_not_read() {
    let ask = |state: &mut State| {
        press(state, Key::Ctrl('p'));
        type_text(state, "no");
        press(state, Key::Enter)
    };
    let mut state = arrived(vec![item(ASKED, "hello", long_permission())]);
    press(&mut state, Key::Esc);
    assert!(!writes(&ask(&mut state)));
    assert!(state.palette.is_none(), "no confirm line waits");
    assert_eq!((opened(&state), chosen(&state)), (Some(ASKED), None));

    for _ in 0..40 {
        press(&mut state, Key::PageDown);
    }
    press(&mut state, Key::Esc);
    assert!(!writes(&ask(&mut state)));
    let shown = drawn(&state);
    assert!(
        shown.contains("Delete last year's build folders?") && shown.contains("20 times at most"),
        "{shown}"
    );
    let effects = press(&mut state, Key::Enter);
    let yes = (ASKED.to_string(), "yes".to_string(), Some(Scope::Bypass(1)));
    assert_eq!(sent(&effects), [yes]);
}

/// The run writes its record after its question. Until that record was read no yes is open, and a
/// read that came too early is made again after the next read of the questions, one at a time.
#[test]
fn a_change_that_came_too_early_is_read_again() {
    let mut fields = permission();
    fields["where"] = serde_json::Value::Null;
    let asked = || vec![item(ASKED, "hello", fields.clone())];
    let mut state = page(asked());
    press(&mut state, Key::Ctrl('n'));
    press(&mut state, Key::Char('1'));
    assert_eq!(chosen(&state), None, "the change is not known yet");
    let early = ReadError {
        kind: FailKind::Exit(4),
        line: "bots: run-unknown".to_string(),
    };
    update(
        &mut state,
        Msg::RunShown {
            run_id: ASKED.to_string(),
            outcome: Err(early),
        },
    );
    frame(&mut state);
    let shown = drawn(&state);
    assert!(shown.contains("The change could not be read"), "{shown}");
    let again = |effects: &[Effect]| {
        let wanted = |effect: &&Effect| matches!(effect, Effect::FetchRun { .. });
        effects.iter().filter(wanted).count()
    };
    assert_eq!(again(&read(&mut state, asked())), 1);
    assert_eq!(again(&read(&mut state, asked())), 0, "one is out already");
    land_change(&mut state);
    assert!(!drawn(&state).contains("could not be read"));
    assert_eq!(again(&read(&mut state, asked())), 0);

    // The questions were read before the record, so nothing says yet where the command runs.
    press(&mut state, Key::Char('1'));
    assert_eq!(chosen(&state), None);
    assert!(drawn(&state).contains("Wait for the folder it runs in or say no."));
    assert_eq!(state.next_poll_at, state.now, "they are read at once");
    read(&mut state, vec![item(ASKED, "hello", permission())]);
    frame(&mut state);
    press(&mut state, Key::Char('1'));
    assert_eq!(chosen(&state), Some(Answer::Yes));
}

/// A command with eight changed files, read to its end with `Enter` in a window of this size.
/// `words` lengthens the question past what the question screen holds, so the card takes the
/// whole window instead and draws its own keys in the footer.
fn command_and_change(cols: u16, rows: u16, opened: bool, words: usize) -> State {
    let files: Vec<serde_json::Value> = (1..=8)
        .map(|n| {
            json!({
                "path": format!("src/export/part-{n}/csv.ts"), "status": "changed",
                "added": 3, "removed": 1, "patch": "@@ -1,2 +1,4 @@\n-1 a\n+1 a\n+2 b\n+2 c",
            })
        })
        .collect();
    let change = json!({ "state": "read", "files": files, "added": 24, "removed": 8 });
    let mut fields = permission();
    fields["where"] =
        json!({ "kind": "copy", "path": ".worktrees/412-hello", "branch": "worktrees/412-hello" });
    if words > 0 {
        fields["asked"] = json!("word ".repeat(words));
    }
    let mut state = page(vec![item(ASKED, "hello", fields)]);
    update(&mut state, Msg::Resize { cols, rows });
    press(&mut state, Key::Ctrl('n'));
    let detail = RunDetail {
        run_id: ASKED.to_string(),
        change: serde_json::from_value(change).expect("the change parses"),
        ..RunDetail::default()
    };
    let outcome = Ok(Read {
        payload: Payload::Run(Box::new(detail)),
        warning: None,
    });
    let run_id = ASKED.to_string();
    update(&mut state, Msg::RunShown { run_id, outcome });
    frame(&mut state);
    if opened {
        press(&mut state, Key::Ctrl('o'));
    }
    state
}

/// A chosen yes brings the command back once reading scrolled it away, since the send line then
/// says that exactly this is run. Where the card takes the whole window the rule over the text also
/// names what stands under it: `Command` over the command and `Change` once only the change is left
/// there. The question screen draws no rules.
#[test]
fn a_yes_stands_under_the_command_it_is_for() {
    let mut windows = 0;
    for (cols, rows, opened) in [
        (80, 24, true),
        (120, 36, true),
        (32, 24, true),
        (80, 12, false),
        (46, 16, false),
        (32, 12, false),
    ] {
        let at = format!("{cols}x{rows}");
        let mut state = command_and_change(cols, rows, opened, 0);
        windows += usize::from(bots_tui::layout::chat::question_page(&state));
        let mut pressed = 0;
        while state
            .card
            .as_ref()
            .is_some_and(|card| card.unread().is_some())
        {
            let before = drawn(&state);
            assert!(!writes(&press(&mut state, Key::Enter)), "{at}");
            assert_ne!(drawn(&state), before, "{at}: the key moves the text");
            pressed += 1;
            assert!(pressed < 60, "{at}: reading never ends");
        }
        let end = drawn(&state);
        assert!(end.contains("csv.ts"), "{at}:\n{end}");
        assert!(!end.contains("rm -r dist"), "{at}:\n{end}");
        assert!(!end.contains("╌ Command"), "{at}:\n{end}");
        let window = bots_tui::layout::chat::question_page(&state);
        // The smallest window shares one area, where the rules scroll with the text.
        if window && (cols, rows) != (32, 12) {
            assert!(end.contains("╌ Change  8 files"), "{at}:\n{end}");
        }
        press(&mut state, Key::Char('1'));
        assert_eq!(chosen(&state), Some(Answer::Yes), "{at}");
        let yes = drawn(&state);
        assert!(yes.contains("rm -r dist/2025-*"), "{at}:\n{yes}");
        assert_eq!(yes.contains("╌ Command"), window, "{at}:\n{yes}");
        assert_eq!(sent(&press(&mut state, Key::Enter)).len(), 1, "{at}");
    }
    assert!(
        windows > 0,
        "no size took the window, so no rule was checked"
    );
}

/// The question with this command open in a window of this size, its run read and nothing changed.
fn command_alone(cols: u16, rows: u16, fields: serde_json::Value) -> State {
    let mut state = page(vec![item(ASKED, "hello", fields)]);
    update(&mut state, Msg::Resize { cols, rows });
    press(&mut state, Key::Ctrl('n'));
    land_change(&mut state);
    frame(&mut state);
    state
}

/// The same question after `Enter` read it to its end.
fn command_read(cols: u16, rows: u16, fields: serde_json::Value) -> State {
    let mut state = command_alone(cols, rows, fields);
    for _ in 0..60 {
        if state
            .card
            .as_ref()
            .is_some_and(|card| card.unread().is_none())
        {
            return state;
        }
        press(&mut state, Key::Enter);
    }
    panic!("{cols}x{rows}: reading never ends");
}

/// A command whose question names another action, so a row warns under it.
fn warned() -> serde_json::Value {
    let mut fields = permission();
    fields["clash"] = json!({ "row": "other", "command": "delete", "question": "post" });
    fields
}

/// A yes to a command without a change brings the command back too, in each window that lost it,
/// and also after the window changed its height.
#[test]
fn a_yes_to_a_command_alone_shows_it() {
    for fields in [permission(), warned()] {
        for cols in [24, 32, 46, 80] {
            for rows in 8..=24 {
                for (key, answer) in [('1', Answer::Yes), ('2', Answer::Standing)] {
                    let mut state = command_read(cols, rows, fields.clone());
                    press(&mut state, Key::Char(key));
                    if chosen(&state) != Some(answer) {
                        assert_eq!(key, '2', "{cols}x{rows}: only the long answer lacks room");
                        continue;
                    }
                    let shown = drawn(&state);
                    assert!(
                        shown.contains("rm -r dist"),
                        "{cols}x{rows} {key}:\n{shown}"
                    );
                    let rows = if rows < 16 { rows + 1 } else { 8 };
                    update(&mut state, Msg::Resize { cols, rows });
                    frame(&mut state);
                    let shown = drawn(&state);
                    let there = shown.contains("rm -r dist") || chosen(&state).is_none();
                    assert!(there, "to {cols}x{rows} {key}:\n{shown}");
                }
            }
        }
    }
}

/// With an answer chosen the text still scrolls up to its first row and stays there.
#[test]
fn a_chosen_yes_lets_the_text_go_up() {
    for (cols, rows) in [(24, 8), (32, 8)] {
        let mut state = command_read(cols, rows, permission());
        press(&mut state, Key::Char('1'));
        assert_eq!(chosen(&state), Some(Answer::Yes));
        for _ in 0..12 {
            let top = state.overlay_view.top;
            press(&mut state, Key::Up);
            assert!(state.overlay_view.top <= top, "{cols}x{rows}");
        }
        let shown = drawn(&state);
        assert!(shown.contains("hello wants to"), "{cols}x{rows}:\n{shown}");
        later(&mut state, 0);
        assert_eq!(drawn(&state), shown, "{cols}x{rows}: it stays there");
    }
}

/// The change under a command names itself once the command has gone up, never under an empty
/// `Command`, and each arrow moves the text.
#[test]
fn no_rule_stands_over_nothing() {
    for (cols, rows, opened) in [(80, 24, true), (32, 24, true), (80, 12, false)] {
        let mut state = command_and_change(cols, rows, opened, 0);
        // A folded change stands in one text with its command once its names were asked for.
        for _ in 0..if opened { 0 } else { 60 } {
            press(&mut state, Key::Enter);
        }
        for key in [Key::Up, Key::Down, Key::Up] {
            loop {
                let shown = drawn(&state);
                let at = format!("{cols}x{rows}:\n{shown}");
                let lines: Vec<&str> = shown.lines().collect();
                if let Some(label) = lines.iter().position(|row| row.contains("╌ Command")) {
                    let under = lines[label + 1..].iter().find(|row| !row.contains(" ↑ "));
                    assert!(!under.is_some_and(|row| row.contains("╌ Change")), "{at}");
                }
                let top = state.overlay_view.top;
                press(&mut state, key);
                if state.overlay_view.top == top {
                    break;
                }
                assert_ne!(drawn(&state), shown, "{at}\nthe key moves nothing");
            }
            let command = drawn(&state).contains("rm -r dist");
            assert_eq!(command, key == Key::Up, "{cols}x{rows}: {key:?}");
        }
    }
}

/// The footer names the key that opens a folded change under a command, also while nothing scrolls.
/// The row of keys draws only while the card takes the whole window, which now stands when the
/// question screen cannot hold what an answer needs, so the question here is long enough for that.
/// Where the screen stands in place of the input it draws no row of keys over the conversation.
#[test]
fn a_folded_change_names_the_key_that_opens_it() {
    for (cols, rows) in [(79, 24), (72, 30), (64, 36)] {
        let shown = drawn(&command_and_change(cols, rows, false, 300));
        assert!(shown.contains("Enter Read on"), "{cols}x{rows}:\n{shown}");
        assert!(shown.contains("Ctrl+O Open all"), "{cols}x{rows}:\n{shown}");
    }
}

/// A command with a hidden part: its answers stand without a hole, and a typed yes gets the reason
/// it does nothing also where the card has no row to spare.
#[test]
fn a_masked_command_says_why_a_typed_yes_does_nothing() {
    let mut fields = permission();
    fields["args"] = json!({ "command": "curl -H [redacted: TOKEN] example.com" });
    fields["masked"] = json!(true);
    fields["standing"] = json!({ "offer": false, "because": "masked" });
    let shown = drawn(&command_alone(32, 24, fields.clone()));
    let lines: Vec<&str> = shown.lines().collect();
    let first = lines.iter().position(|row| row.contains("1. Yes is not"));
    let second = lines.iter().position(|row| row.contains(" 2. "));
    let between = &lines[first.expect("a yes")..second.expect("a second answer")];
    assert!(
        between.iter().all(|row| !row.trim().is_empty()),
        "\n{shown}"
    );

    let mut state = command_alone(32, 12, fields);
    press(&mut state, Key::Char('3'));
    type_text(&mut state, "yes");
    let shown = drawn(&state);
    assert!(shown.contains("Say no: hidden secret."), "\n{shown}");
    assert!(!writes(&press(&mut state, Key::Enter)));
}

/// The last line under a yes says that exactly this is run, so the command itself comes back and not
/// only the fields beside it, also where they fill more than one page. Where the one row left draws
/// no row of the command and no mark fits beside the row it draws, no yes is right: the card asks
/// for a larger window and sends nothing.
#[test]
fn a_yes_shows_the_command_and_not_only_its_other_fields() {
    let few = json!({ "command": "mail send", "to": "ops@example.com", "text": "Done" });
    let mut many = few.clone();
    for n in 1..=26 {
        many[format!("part{n:02}")] = json!("x");
    }
    for (name, args) in [("few", few), ("many", many)] {
        let mut fields = permission();
        fields["args"] = args;
        for cols in [24, 32, 46, 80, 120] {
            for rows in [8, 10, 12, 16, 24, 40] {
                let at = format!("{name} {cols}x{rows}");
                let mut state = command_read(cols, rows, fields.clone());
                press(&mut state, Key::Char('1'));
                if (cols, rows) == (24, 8) {
                    // The one row left draws who asks, and no mark fits beside those words, so
                    // the frame says nothing of the command hidden below it.
                    assert_eq!(chosen(&state), None, "{at}");
                    assert!(!writes(&press(&mut state, Key::Enter)), "{at}");
                    let shown = drawn(&state);
                    assert!(shown.contains("Enlarge for Yes"), "{at}:\n{shown}");
                    continue;
                }
                assert_eq!(chosen(&state), Some(Answer::Yes), "{at}");
                let shown = drawn(&state);
                assert!(shown.contains("mail send"), "{at}:\n{shown}");
                assert!(writes(&press(&mut state, Key::Enter)), "{at}");
            }
        }
    }
}

/// The line that says why no yes can be given is never cut: where it gets one row it says it in
/// fewer words.
#[test]
fn the_reason_for_no_yes_stands_whole_in_one_row() {
    let mut nowhere = permission();
    nowhere["where"] = serde_json::Value::Null;
    for (cols, rows, words) in [
        (80, 24, "Wait for the folder it runs in or say no."),
        (32, 12, "No folder yet. Wait or say no."),
        (24, 12, "Wait or say no."),
    ] {
        let shown = drawn(&command_read(cols, rows, nowhere.clone()));
        assert!(shown.contains(words), "{cols}x{rows}:\n{shown}");
    }

    let mut masked = permission();
    masked["args"] = json!({ "command": "curl -H [redacted: TOKEN] example.com" });
    masked["masked"] = json!(true);
    masked["standing"] = json!({ "offer": false, "because": "masked" });
    for (cols, rows) in [(32, 12), (24, 12)] {
        let mut state = command_alone(cols, rows, masked.clone());
        press(&mut state, Key::Char('3'));
        type_text(&mut state, "yes");
        let shown = drawn(&state);
        let words = "Say no: hidden secret.";
        assert!(shown.contains(words), "{cols}x{rows}:\n{shown}");

        // The record of the run names the folder and the change, so without it both are missing.
        let mut state = page(vec![item(ASKED, "hello", nowhere.clone())]);
        update(&mut state, Msg::Resize { cols, rows });
        press(&mut state, Key::Ctrl('n'));
        let error = ReadError {
            kind: FailKind::Exit(4),
            line: "bots: run-unknown".to_string(),
        };
        let lost = Msg::RunShown {
            run_id: ASKED.to_string(),
            outcome: Err(error),
        };
        update(&mut state, lost);
        frame(&mut state);
        for _ in 0..20 {
            press(&mut state, Key::Enter);
        }
        let shown = drawn(&state);
        let words = "No folder. Say no.";
        assert!(shown.contains(words), "{cols}x{rows}:\n{shown}");
    }
}

/// A receiver whose letters only look like a to z gets the warning a command gets, and a letter with
/// an accent gets none.
#[test]
fn a_receiver_with_an_odd_letter_warns() {
    for (to, warns) in [("josé@example.com", false), ("b\u{43e}b@example.com", true)] {
        let mut details = permission();
        details["args"] = json!({ "to": to, "text": "Привет" });
        let mut beside = permission();
        beside["args"] = json!({ "command": "mail send", "to": to });
        for fields in [details, beside] {
            let shown = drawn(&command_alone(80, 30, fields));
            let row = shown.contains("Some letters here only look like a to z.");
            assert_eq!(row, warns, "{to}:\n{shown}");
        }
    }
}

/// A confirm line that fits no way is not offered in words, and the menu says what helps. The
/// first run keeps the docked panel; on a conversation page the menu rides in the list under the
/// input, which wraps the confirm at the input's width and draws no taller-window row.
#[test]
fn a_low_menu_offers_no_yes_it_does_not_show() {
    for (cols, rows, fits) in [(32, 12, true), (80, 12, true), (24, 8, false)] {
        let mut state = guest(permission());
        update(&mut state, Msg::Resize { cols, rows });
        frame(&mut state);
        press(&mut state, Key::Esc);
        // A first run keeps the docked panel: the status read has landed with no bot ever seen,
        // so the menu docks as a panel instead of riding in the list under the input.
        state.status.last_ok_at = Some(state.now);
        state.status.rows.rows.retain(|row| row.kind != "bot");
        press(&mut state, Key::Ctrl('p'));
        type_text(&mut state, "no");
        press(&mut state, Key::Enter);
        let shown = drawn(&state);
        let at = format!("{cols}x{rows}:\n{shown}");
        assert_eq!(shown.contains("20 times at most"), fits, "{at}");
        // The yes is offered in the confirm line's own words, which the menu draws only while the
        // line fits. The row of keys that named the Enter key no longer draws over a conversation.
        assert_eq!(shown.contains("Yes to this one"), fits, "{at}");
        assert_eq!(shown.contains("Make the window"), !fits, "{at}");
        assert_eq!(writes(&press(&mut state, Key::Enter)), fits, "{at}");
    }
}

/// An `Enter` that came with the one before it was typed before the confirm line stood on the
/// screen, so neither the pass nor a verb leaves with it.
#[test]
fn a_confirm_line_waits_for_the_frame_that_shows_it() {
    for (entry, wanted) in [("no", "20 times at most"), ("stop", "bots stop")] {
        let mut state = guest(permission());
        press(&mut state, Key::Esc);
        press(&mut state, Key::Ctrl('p'));
        type_text(&mut state, entry);
        let mut effects = burst(&mut state, Key::Enter);
        effects.extend(burst(&mut state, Key::Enter));
        effects.extend(burst(&mut state, Key::ShiftEnter));
        assert!(!writes(&effects), "{entry}: {effects:?}");
        assert!(drawn(&state).contains(wanted), "{entry}");
        frame(&mut state);
        assert!(writes(&press(&mut state, Key::Enter)), "{entry}");
    }
}

/// While an answer is on the way the next question of the bot rests: after the pass and after the
/// card that sends was closed.
#[test]
fn no_other_question_opens_while_an_answer_is_on_the_way() {
    let two = || {
        vec![
            item(ASKED, "hello", permission()),
            item(OTHER, "hello", permission()),
        ]
    };
    let mut state = page(two());
    press(&mut state, Key::Ctrl('n'));
    land_change(&mut state);
    press(&mut state, Key::Char('1'));
    assert_eq!(sent(&press(&mut state, Key::Enter)).len(), 1);
    press(&mut state, Key::Esc);
    later(&mut state, 1_000);
    assert_eq!(opened(&state), None, "after the card was closed");

    let mut state = guest(permission());
    press(&mut state, Key::Esc);
    press(&mut state, Key::Ctrl('p'));
    type_text(&mut state, "no");
    press(&mut state, Key::Enter);
    assert!(drawn(&state).contains("20 times at most"));
    // The other question came while the confirm line stood.
    state.inbox.rows = two();
    assert_eq!(sent(&press(&mut state, Key::Enter)).len(), 1);
    later(&mut state, 1_000);
    assert_eq!(opened(&state), None, "after the pass");
}

/// A second click on a hint of the footer lands on the hint that took its place, so it presses
/// nothing: an answer chosen by a click never leaves with a double click.
#[test]
fn a_double_click_on_the_footer_sends_nothing() {
    use bots_tui::components::footer_keys::key_at;
    // A question long enough that the screen cannot hold it at this width, so the card takes the
    // whole window and draws its keys in the footer, yet short enough to be read whole there.
    let mut fields = permission();
    fields["asked"] = json!("word ".repeat(100));
    let mut state = page(vec![item(ASKED, "hello", fields)]);
    state.mouse = true;
    state.size.cols = 59;
    press(&mut state, Key::Ctrl('n'));
    land_change(&mut state);
    // An answer that means yes chooses it first, and the next `Enter` sends it.
    press(&mut state, Key::Char('3'));
    type_text(&mut state, "yes");
    let row = state.size.rows - 1;
    let at = (0..state.size.cols).find(|&at| key_at(&state, at, row) == Some(Key::Enter));
    let column = at.expect("the footer names the key");
    update(&mut state, Msg::Click { column, row });
    frame(&mut state);
    assert_eq!(chosen(&state), Some(Answer::Yes));
    assert_eq!(key_at(&state, column, row), Some(Key::Enter));
    state.press_held = true;
    let effects = update(&mut state, Msg::Click { column, row });
    assert!(!writes(&effects), "{effects:?}");
    assert_eq!(chosen(&state), Some(Answer::Yes));
    state.press_held = false;
    let effects = update(&mut state, Msg::Click { column, row });
    assert_eq!(sent(&effects).len(), 1, "a click of its own sends");
}

/// The words under the pointer are the words that act, also where a header line too narrow for its
/// warning hands that warning to the footer and the hints make room for it.
#[test]
fn a_footer_hint_is_pressed_on_the_cells_it_draws() {
    use bots_tui::components::footer_keys::footer_buttons;
    use bots_tui::components::header::top_bar;
    use bots_tui::state::Button;
    use bots_tui::style::look::{Look, Tier};
    use bots_tui::style::sheet::SHEET;
    let look = Look::new(&SHEET, Tier::C16, false, false);
    let mut handed_over = 0;
    for cols in 24..=120 {
        let mut state = page(vec![item(ASKED, "hello", permission())]);
        state.mouse = true;
        state.size.cols = cols;
        state.status.rows.listeners = ["slack", "telegram", "discord", "email", "webhook"]
            .map(|channel| ListenerRow {
                channel: channel.to_string(),
                state: "down".to_string(),
                ..ListenerRow::default()
            })
            .to_vec();
        handed_over += usize::from(top_bar(&state, cols, &look).overflow.is_some());
        let screen = drawn(&state);
        let last: Vec<char> = screen.lines().last().expect("a footer").chars().collect();
        for (button, cells) in footer_buttons(&state) {
            let Button::Footer(_, words) = &button else {
                panic!("{button:?} is not a hint");
            };
            let shown: String = last
                .iter()
                .skip(usize::from(cells.x))
                .take(usize::from(cells.width))
                .collect();
            assert_eq!(&shown, words, "{cols} columns: {last:?}");
        }
    }
    assert!(handed_over > 0, "no width handed the warning over");
}

/// A refusal given elsewhere is a no, whatever word stands in it.
#[test]
fn a_refusal_with_the_word_yes_reads_as_a_no() {
    let mut state = guest(permission());
    let mut fields = permission();
    fields["state"] = json!("answered");
    fields["answer"] = json!({
        "text": "yes", "scope": "deny", "by": "cli", "answeredAt": "2026-11-25T21:14:00.000Z",
    });
    read(&mut state, vec![item(ASKED, "hello", fields)]);
    let said = drawn(&state);
    assert!(said.contains(": No"), "{said}");
    assert!(!said.contains(": Yes"), "{said}");
}

/// Words in the box keep the keys: no read opens a question over them.
#[test]
fn a_draft_is_left_alone() {
    let mut state = page(Vec::new());
    state.chat_view.mode = ChatMode::Typing;
    frame(&mut state);
    type_text(&mut state, "step ");
    state.inbox.rows = vec![item(ASKED, "hello", permission())];
    later(&mut state, 5_000);
    assert_eq!(opened(&state), None);
    press(&mut state, Key::Char('1'));
    assert_eq!(state.chat_view.draft, "step 1");

    // They were begun before the question came, so `Enter` opens it with nothing chosen.
    let effects = press(&mut state, Key::Enter);
    assert!(!writes(&effects), "{effects:?}");
    assert_eq!((opened(&state), chosen(&state)), (Some(ASKED), None));
    assert_eq!(state.chat_view.draft, "step 1");
}

/// Words begun while the question rests on the page are its answer, on the line of No, and the
/// next drawn `Enter` sends them.
#[test]
fn words_begun_at_rest_go_on_the_line_of_no() {
    let mut state = guest(permission());
    press(&mut state, Key::Esc);
    assert_eq!(opened(&state), None);
    type_text(&mut state, "keep 2024");
    let effects = press(&mut state, Key::Enter);
    assert!(!writes(&effects), "{effects:?}");
    assert_eq!(chosen(&state), Some(Answer::No));
    assert_eq!(
        state.card.as_ref().map(|card| card.words()),
        Some("keep 2024")
    );
    // The words stand on the send line first, and the `Enter` after it sends them.
    let effects = press(&mut state, Key::Enter);
    assert!(!writes(&effects), "{effects:?}");
    let effects = press(&mut state, Key::Enter);
    assert_eq!(
        sent(&effects),
        vec![(
            ASKED.to_string(),
            "keep 2024".to_string(),
            Some(Scope::Deny)
        )]
    );
}

/// `Esc` closes the question for good. No read and no emptied box opens it again, and the key to
/// the next question does.
#[test]
fn a_closed_question_stays_closed() {
    let mut state = guest(permission());
    press(&mut state, Key::Esc);
    later(&mut state, 5_000);
    assert_eq!(opened(&state), None);
    press(&mut state, Key::Char('h'));
    press(&mut state, Key::Backspace);
    later(&mut state, 1_000);
    assert_eq!(opened(&state), None, "an emptied box opened it");
    press(&mut state, Key::Ctrl('n'));
    assert_eq!(opened(&state), Some(ASKED));
    assert!(!state.card.as_ref().is_some_and(|card| card.is_guest()));
}

/// A question put off is the last one the key comes back to.
#[test]
fn a_question_put_off_waits_behind_the_others() {
    let mut state = guest(permission());
    state.inbox.rows.push(item(
        OTHER,
        "digest",
        json!({ "at": "2026-11-25T21:13:00.000Z" }),
    ));
    press(&mut state, Key::Esc);
    press(&mut state, Key::Ctrl('n'));
    assert_eq!(
        opened(&state),
        Some(OTHER),
        "the other one was not shown yet"
    );
    press(&mut state, Key::Ctrl('n'));
    assert_eq!(opened(&state), Some(ASKED));
}

/// A question opens on its own bot's page alone and over nothing the operator has open.
#[test]
fn a_question_opens_over_nothing() {
    let elsewhere = arrived(vec![item(OTHER, "digest", permission())]);
    assert_eq!(opened(&elsewhere), None, "it is another bot's");

    type Busy = fn(&mut State);
    let busy: [(&str, Busy); 8] = [
        ("menu", |state| state.palette = Some(Default::default())),
        ("help", |state| state.help = Some(Default::default())),
        ("health", |state| state.health = Some(Default::default())),
        ("permissions", |state| {
            state.permissions = Some(Default::default())
        }),
        ("viewer", |state| state.viewer = Some(0)),
        ("fields", |state| state.chat_detail = true),
        ("list", |state| {
            state.zone = Zone::Panel;
            state.chat_view.mode = ChatMode::Main;
        }),
        ("stop question", |state| {
            state.timelines.stop_asks = Some("hello".to_string());
            state.activity = at_work().activity;
        }),
    ];
    for (name, open) in busy {
        let mut state = page(vec![item(ASKED, "hello", permission())]);
        open(&mut state);
        later(&mut state, 0);
        assert_eq!(opened(&state), None, "{name}");
    }
}

// ───────────────────────────────────────────────────────────────────
// 3. THE WAY AFTER AN ANSWER
// ───────────────────────────────────────────────────────────────────

/// After an answer `Ctrl+N` opens the next question and `Ctrl+X` still takes the answer back.
#[test]
fn an_answer_is_taken_back_from_the_next_card() {
    let mut state = guest(permission());
    state.inbox.rows.push(item(OTHER, "digest", permission()));
    press(&mut state, Key::Char('1'));
    assert_eq!(sent(&press(&mut state, Key::Enter)).len(), 1);
    press(&mut state, Key::Ctrl('n'));
    assert_eq!(opened(&state), Some(OTHER));
    update(
        &mut state,
        Msg::Answered {
            id: ItemId(ASKED.to_string()),
            text: "yes".to_string(),
            scope: Scope::Once,
            outcome: Ok(AnswerOk { warning: None }),
        },
    );
    frame(&mut state);
    let effects = press(&mut state, Key::Ctrl('x'));
    assert!(
        effects
            .iter()
            .any(|effect| matches!(effect, Effect::TakeBack { id, .. } if id.0 == ASKED)),
        "{effects:?}"
    );
}

// ───────────────────────────────────────────────────────────────────
// 4. STOPPING A RUN
// ───────────────────────────────────────────────────────────────────

/// Whether the effects stop the run of `hello`.
fn stops(effects: &[Effect]) -> bool {
    effects.iter().any(
        |effect| matches!(effect, Effect::Verb { verb: Verb::Stop, bot, .. } if bot.0 == "hello"),
    )
}

/// `Ctrl+C` asks first. `Enter` stops the run and leaves the draft, `Esc` keeps it.
#[test]
fn ctrl_c_asks_before_it_stops() {
    let mut state = at_work();
    type_text(&mut state, "next");
    assert!(press(&mut state, Key::Ctrl('c')).is_empty());
    assert_eq!(state.timelines.stop_asks.as_deref(), Some("hello"));
    let shown = drawn(&state);
    // The stop question names its own keys on its line. The row of keys that also named Ctrl+C no
    // longer draws over a conversation, and a second Ctrl+C still leaves, as the next test proves.
    for word in ["Enter Stop", "Esc Keep"] {
        assert!(shown.contains(word), "{word} is missing:\n{shown}");
    }
    assert!(!writes(&press(&mut state, Key::Esc)));
    assert_eq!(state.timelines.stop_asks, None);
    assert_eq!(state.chat_view.draft, "next");

    press(&mut state, Key::Ctrl('c'));
    let effects = press(&mut state, Key::Enter);
    assert!(stops(&effects), "{effects:?}");
    assert_eq!(state.chat_view.draft, "next", "the draft was not sent");

    // An `Enter` that came with the key was typed before the question stood there.
    let mut state = at_work();
    burst(&mut state, Key::Ctrl('c'));
    assert!(burst(&mut state, Key::Enter).is_empty());
    frame(&mut state);
    assert!(stops(&press(&mut state, Key::Enter)));
}

/// Two quick presses leave the app and stop nothing, and a letter goes on with the message.
#[test]
fn ctrl_c_twice_leaves_and_a_letter_writes_on() {
    let mut state = at_work();
    burst(&mut state, Key::Ctrl('c'));
    let effects = burst(&mut state, Key::Ctrl('c'));
    assert!(
        matches!(effects.as_slice(), [Effect::Quit { code: 0 }]),
        "{effects:?}"
    );

    let mut state = at_work();
    press(&mut state, Key::Ctrl('c'));
    press(&mut state, Key::Char('o'));
    assert_eq!(state.timelines.stop_asks, None);
    assert_eq!(state.chat_view.draft, "o");
}

/// The run ends while the question stands: the question goes, and an `Enter` already on its way
/// sends no draft until the footer that says so was drawn.
#[test]
fn an_enter_after_the_run_ended_waits_for_its_footer() {
    let mut state = at_work();
    type_text(&mut state, "next");
    press(&mut state, Key::Ctrl('c'));
    state.activity.rows.clear();
    update(&mut state, Msg::Tick { now: NOW + 10 });
    assert_eq!(state.timelines.stop_asks, None);
    assert!(!writes(&burst(&mut state, Key::Enter)));
    assert_eq!(state.chat_view.draft, "next");
    frame(&mut state);
    assert!(writes(&press(&mut state, Key::Enter)));
}

// ───────────────────────────────────────────────────────────────────
// 5. LETTERS, THE LIST AND THE PAGES
// ───────────────────────────────────────────────────────────────────

/// A letter on the page starts the message, and the same letter in the list is a command.
#[test]
fn a_letter_on_the_page_starts_the_message() {
    let mut state = page(Vec::new());
    for c in "pyedtra".chars() {
        press(&mut state, Key::Char(c));
    }
    assert_eq!(state.chat_view.draft, "pyedtra");
    assert_eq!(state.chat_view.mode, ChatMode::Typing);
    assert!(state.palette.is_none() && !state.chat_detail && state.rename.is_none());
}

/// `Enter` on a bot in the list opens its question as one the operator asked for, and the message
/// box of a bot that asks nothing.
#[test]
fn enter_in_the_list_opens_the_bot() {
    let mut state = page(vec![item(ASKED, "hello", permission())]);
    state.zone = Zone::Panel;
    press(&mut state, Key::Enter);
    assert_eq!(opened(&state), Some(ASKED));
    assert!(!state.card.as_ref().is_some_and(|card| card.is_guest()));

    let mut state = page(Vec::new());
    state.zone = Zone::Panel;
    press(&mut state, Key::Enter);
    assert_eq!(state.zone, Zone::Pane);
    assert_eq!(state.chat_view.mode, ChatMode::Typing);
}

/// The arrows of the list reach another repository, `Enter` opens its page and `Esc` leads back.
#[test]
fn the_list_reaches_another_repository() {
    let mut state = page(Vec::new());
    state.zone = Zone::Panel;
    let checkout: CheckoutScope = serde_json::from_value(json!({
        "identity": "~/code/skilled",
        "bots": ["hello", "digest"],
        "waitingElsewhere": [{ "identity": "~/code/shop", "waiting": 2 }]
    }))
    .expect("the checkout parses");
    assert_eq!(checkout.waiting_elsewhere.len(), 1);
    state.status.rows.checkout = Some(checkout);
    press(&mut state, Key::Up);
    let picked = state.picked_elsewhere().map(|page| page.identity.clone());
    assert_eq!(picked.as_deref(), Some("~/code/shop"));
    press(&mut state, Key::Enter);
    assert!(state.elsewhere.is_some());
    assert!(drawn(&state).contains("shop"));
    press(&mut state, Key::Esc);
    assert!(state.elsewhere.is_none());
    assert_eq!(state.zone, Zone::Panel);
}

/// The menu opens the page of permissions and `Esc` closes it.
#[test]
fn the_menu_opens_the_permissions() {
    let mut state = page(Vec::new());
    press(&mut state, Key::Char('/'));
    type_text(&mut state, "permissions");
    press(&mut state, Key::Enter);
    assert!(state.permissions.is_some());
    assert!(drawn(&state).contains("PERMISSIONS"), "{}", drawn(&state));
    press(&mut state, Key::Esc);
    assert!(state.permissions.is_none());
}

/// With no bot remembered the page holds the keys on the bot that needs the operator most, its
/// question open as a card that opened by itself, and the list starts closed.
#[test]
fn the_first_screen_is_the_page() {
    let mut state = page(vec![item(OTHER, "digest", permission())]);
    state.chat_view.bot = None;
    state.chat_view.mode = ChatMode::Main;
    state.start_on_chat = true;
    let mut rows = state.status.rows.clone();
    rows.checkout = Some(CheckoutScope {
        bots: vec!["digest".to_string(), "hello".to_string()],
        ..CheckoutScope::default()
    });
    state.status.generation = 1;
    update(
        &mut state,
        Msg::Fetched {
            surface: bots_tui::ids::Surface::Status,
            generation: 1,
            outcome: Ok(bots_tui::state::Read {
                payload: bots_tui::state::Payload::Status(rows),
                warning: None,
            }),
        },
    );
    assert_eq!(state.zone, Zone::Pane);
    assert!(!state.list_open, "the list starts closed");
    assert_eq!(state.chat_view.bot, Some(BotId("digest".to_string())));
    assert_eq!(opened(&state), Some(OTHER));
    // The question opened by itself, so its numbers are still the message's until it was seen.
    assert!(
        state.card.as_ref().is_some_and(|card| card.is_guest()),
        "the card opened by itself"
    );
}
