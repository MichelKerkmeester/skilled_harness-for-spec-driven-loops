// ───────────────────────────────────────────────────────────────────
// MODULE: Question Screen Frame Tests
// ───────────────────────────────────────────────────────────────────

//! The question and the permission as a screen in the place of the input on a conversation page:
//! the frames at 120 by 40 and 80 by 24, the send line, the deny editor, the folded hint.

use ratatui::backend::TestBackend;
use ratatui::buffer::Buffer;
use ratatui::style::Modifier;
use ratatui::Terminal;
use serde_json::{json, Value};

use bots_tui::components::footer_keys::bar_line;
use bots_tui::ids::BotId;
use bots_tui::keys::{resolve, Action, Key};
use bots_tui::layout::chat::{card_drawn, question_page, question_rect, question_screen_open};
use bots_tui::layout::overlay::card::card_view;
use bots_tui::model::{InboxItem, Message, Role, RunChange, RunDetail, StatusRow};
use bots_tui::screens::buttons::buttons;
use bots_tui::state::card::{Answer, Card, Enter, Opening};
use bots_tui::state::{
    cond, context_stack, Effect, Msg, Overlay, Payload, Phase, Read, RunRead, Scope, Size, State,
    Zone,
};
use bots_tui::style::look::{on_top, Ink, Look, Tier};
use bots_tui::style::sheet::SHEET;
use bots_tui::update::overlay::on_overlay_action;
use bots_tui::update::update;
use bots_tui::Options;

/// The instant every question here is read at, 2026-11-25T21:14:04Z.
const NOW: i64 = 1_795_641_244_000;

/// The question most cases answer.
const ASKED: &str = "20261125T211204Z-7c1e9a40";

/// The two sizes every frame here is read at.
const SIZES: [(u16, u16); 2] = [(120, 40), (80, 24)];

/// The permission every case opens: one command to delete, with an offer not to be asked again.
fn permission() -> Value {
    json!({
        "asks": "approval",
        "asked": "Delete last year's build folders?",
        "args": { "command": "rm -r dist/2025-*" },
        "masked": false,
        "commandKinds": ["delete"],
        "kindShown": "delete",
        "where": { "kind": "checkout", "path": "~/code/shop", "branch": null },
        "standing": {
            "offer": true, "kind": "delete", "covers": "action", "target": null, "maxHours": 24
        },
    })
}

/// A conversation page at one size with a transcript and the question these fields make open on
/// its card, the way the loop leaves it after the question opened and its run's read landed.
fn page(cols: u16, rows: u16, fields: Value) -> State {
    page_with(cols, rows, fields, 30)
}

/// The same page on a quiet conversation, where the transcript leaves the foot row above the
/// composer free for the folded question's hint.
fn quiet_page(cols: u16, rows: u16, fields: Value) -> State {
    page_with(cols, rows, fields, 0)
}

fn page_with(cols: u16, rows: u16, fields: Value, replies: usize) -> State {
    let mut row = json!({
        "id": ASKED,
        "botId": "hello",
        "state": "open",
        "at": "2026-11-25T21:12:04.000Z",
        "expiresAt": "2026-11-26T01:14:04.000Z",
        "masked": false,
        "question": "Delete last year's build folders?",
    });
    for (key, value) in fields.as_object().expect("the fields are an object") {
        row[key] = value.clone();
    }
    let item: InboxItem = serde_json::from_value(row).expect("the question parses");
    let mut state = State {
        size: Size { cols, rows },
        now: NOW,
        zone: Zone::Pane,
        local_offset: |_| 0,
        next_poll_at: i64::MAX,
        ..State::default()
    };
    state.chat_view.bot = Some(BotId(item.bot_id.clone()));
    state.chat.last_ok_at = Some(NOW);
    state.inbox.last_ok_at = Some(NOW);
    state.inbox.generation = 1;
    state.inbox.rows = vec![item.clone()];
    state.status.rows.rows = ["hello", "digest"]
        .map(|bot| StatusRow {
            kind: "bot".to_string(),
            bot_id: bot.to_string(),
            ..StatusRow::default()
        })
        .to_vec();
    state.chat.rows.messages = (1..=replies)
        .map(|n| Message {
            role: Role::Bot,
            bot_id: "hello".to_string(),
            text: format!("reply {n:02}"),
            ..Message::default()
        })
        .collect();
    // The next-question key opens it, as the loop does, and asks for the run's read.
    press(&mut state, Key::Ctrl('n'));
    assert_eq!(
        state.overlay.as_ref().map(|open| open.item_id.0.as_str()),
        Some(ASKED),
        "the next-question key opens it"
    );
    // The read of the run behind the question lands, changed nothing, as the loop leaves it.
    let run_id = item.id.0.clone();
    let detail = Box::new(RunDetail {
        run_id: run_id.clone(),
        ..RunDetail::default()
    });
    update(
        &mut state,
        Msg::RunShown {
            run_id,
            outcome: Ok(Read {
                payload: Payload::Run(detail),
                warning: None,
            }),
        },
    );
    settle(&mut state);
    state
}

/// Draws one frame and returns each row's text, trailing cells cut.
fn frame(state: &State) -> Vec<String> {
    let mut terminal = Terminal::new(TestBackend::new(state.size.cols, state.size.rows))
        .expect("the test terminal opens");
    terminal
        .draw(|frame| bots_tui::screens::draw(frame, state, &Options::default()))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer();
    (0..state.size.rows)
        .map(|y| {
            (0..state.size.cols)
                .map(|x| buffer[(x, y)].symbol())
                .collect::<String>()
                .trim_end()
                .to_string()
        })
        .collect()
}

/// Draws the frame and tells the card what it showed, as the loop does after each message.
fn settle(state: &mut State) {
    let _ = frame(state);
    card_drawn(state);
}

/// Presses one key as the loop does: the key is handled, the frame draws, what it showed counts.
fn press(state: &mut State, key: Key) -> Vec<Effect> {
    let action = resolve(&context_stack(state), &key, &cond(state));
    let effects = match action {
        Some(Action::TakeBack) => bots_tui::update::answers::take_back_key(state),
        Some(action @ (Action::CardEnter | Action::CardEsc | Action::OpenAll)) => {
            on_overlay_action(state, action)
        }
        _ => update(state, Msg::Key(key)),
    };
    settle(state);
    effects
}

/// Presses and lets go on one cell, drawing between, as the loop does for a click.
fn click(state: &mut State, at: (u16, u16)) -> Vec<Effect> {
    let (column, row) = at;
    let mut effects = update(state, Msg::Press { column, row });
    settle(state);
    effects.extend(update(state, Msg::Release { column, row }));
    settle(state);
    effects
}

/// Types a text a key at a time.
fn type_text(state: &mut State, text: &str) -> Vec<Effect> {
    text.chars()
        .flat_map(|c| press(state, Key::Char(c)))
        .collect()
}

/// The first cell of the first button that `is` names.
fn cell(state: &State, is: impl Fn(&bots_tui::state::Button) -> bool) -> (u16, u16) {
    let all = buttons(state);
    let found = all.iter().find(|(button, _)| is(button));
    let (_, cells) = found.unwrap_or_else(|| panic!("no such button in {all:?}"));
    (cells.x, cells.y)
}

/// The answer buttons of one number, and the send button.
fn answer(number: usize) -> impl Fn(&bots_tui::state::Button) -> bool {
    move |button| matches!(button, bots_tui::state::Button::Answer(_, at) if *at == number)
}

fn send(button: &bots_tui::state::Button) -> bool {
    matches!(button, bots_tui::state::Button::Send(_))
}

/// The answers among the effects, as the text and the scope each is sent with.
fn sends(effects: &[Effect]) -> Vec<(String, Option<Scope>)> {
    effects
        .iter()
        .filter_map(|effect| match effect {
            Effect::SendAnswer(call) => Some((call.text.clone(), call.scope)),
            _ => None,
        })
        .collect()
}

/// The rows above the screen that draw a turn of the conversation.
fn transcript_rows(drawn: &[String], screen_top: u16) -> usize {
    drawn[..usize::from(screen_top)]
        .iter()
        .filter(|row| row.contains("reply"))
        .count()
}

/// The question stands where the input stood: over the full width at the foot of the page, the
/// conversation above it, the page's two footer rows below it, and no input drawn while it is
/// open. The draft the operator was typing is kept and comes back with the input.
#[test]
fn the_question_stands_where_the_input_was_with_the_conversation_above() {
    for (cols, rows) in SIZES {
        let mut state = page(cols, rows, permission());
        state.chat_view.draft = "half a thought".to_string();
        state.chat_view.mode = bots_tui::state::ChatMode::Typing;
        settle(&mut state);
        let drawn = frame(&state);
        let rect = question_rect(&state);
        assert!(question_screen_open(&state), "{cols}x{rows}");
        assert!(!question_page(&state), "{cols}x{rows}");
        // Over the full width, pinned directly above the page's two footer rows.
        assert_eq!((rect.x, rect.width), (0, cols), "{cols}x{rows}");
        assert_eq!(rect.bottom(), rows - 2, "{cols}x{rows}");
        // One rule on top across the whole width, and no box around the rows.
        assert_eq!(drawn[usize::from(rect.y)], "─".repeat(usize::from(cols)));
        assert!(
            !drawn
                .iter()
                .any(|row| row.chars().any(|c| "┌│└┘".contains(c))),
            "{cols}x{rows}: {drawn:#?}"
        );
        // The input is not drawn while the screen is open, and its draft is kept.
        assert!(
            !drawn.iter().any(|row| row.contains("Answer hello")),
            "{cols}x{rows}: {drawn:#?}"
        );
        assert!(
            !drawn.iter().any(|row| row.contains("half a thought")),
            "{cols}x{rows}: {drawn:#?}"
        );
        assert_eq!(state.chat_view.draft, "half a thought", "{cols}x{rows}");
        // Who asks, the question, the command, the deadline and the answers stand.
        for fact in [
            "hello wants to delete",
            "Delete last year's build folders?",
            "rm -r dist/2025-*",
            "Expires in 4h",
            "1. Yes",
            "3. No, and tell",
        ] {
            assert!(
                drawn.iter().any(|row| row.contains(fact)),
                "{cols}x{rows}: no row draws {fact:?}: {drawn:#?}"
            );
        }
        // The conversation stays above the screen, at least three rows of it at 80 by 24.
        let kept = transcript_rows(&drawn, rect.y);
        assert!(
            kept >= 3,
            "{cols}x{rows}: only {kept} transcript rows stay: {drawn:#?}"
        );
        // Folding puts the input back with the draft it kept, and the two footer rows under the
        // screen are the page's own footer rows, the ones the input rides with.
        press(&mut state, Key::Ctrl(']'));
        let folded = frame(&state);
        assert_eq!(
            &drawn[usize::from(rows) - 2..],
            &folded[usize::from(rows) - 2..],
            "{cols}x{rows}: the footer rows under the screen differ from the page's own"
        );
        assert!(
            folded.iter().any(|row| row.contains("half a thought")),
            "{cols}x{rows}: the kept draft does not come back with the input: {folded:#?}"
        );
    }
}

/// The deny editor at both sizes keeps who asks, the question, the command and the deadline on
/// the screen, with the chosen row marked and the line for words open under it. The conversation
/// stays above it: three reply rows at 120 by 40, and two at 80 by 24, the newest among them,
/// where the lower rule and the blank under who asks take one row the old look left above.
#[test]
fn the_deny_editor_keeps_bot_question_command_and_deadline() {
    for (cols, rows) in SIZES {
        let mut state = page(cols, rows, permission());
        press(&mut state, Key::Char('3'));
        assert_eq!(
            state.card.as_ref().map(|card| card.chosen()),
            Some(Some(Answer::No)),
            "{cols}x{rows}"
        );
        let drawn = frame(&state);
        let rect = question_rect(&state);
        for fact in [
            "hello wants to delete",
            "Delete last year's build folders?",
            "rm -r dist/2025-*",
            "Expires in 4h",
        ] {
            assert!(
                drawn.iter().any(|row| row.contains(fact)),
                "{cols}x{rows}: no row draws {fact:?}: {drawn:#?}"
            );
        }
        assert!(
            drawn.iter().any(|row| row.contains("❯ 3. No")),
            "{cols}x{rows}: the chosen row carries no mark: {drawn:#?}"
        );
        assert!(
            drawn.iter().any(|row| row.contains('>')),
            "{cols}x{rows}: no line for words stands open: {drawn:#?}"
        );
        let kept = transcript_rows(&drawn, rect.y);
        let floor = if rows >= 40 { 3 } else { 2 };
        assert!(
            kept >= floor,
            "{cols}x{rows}: only {kept} transcript rows stay: {drawn:#?}"
        );
    }
}

/// One question with a chosen option ends with a short send line, and the answer is sent once by
/// Enter and once by a click on that line: one click chooses and never sends, and a second send
/// finds nothing left to send.
#[test]
fn the_send_line_sends_once_by_enter_and_once_by_click() {
    for (cols, rows) in SIZES {
        // By Enter.
        let mut state = page(cols, rows, permission());
        press(&mut state, Key::Char('1'));
        let drawn = frame(&state);
        assert!(
            drawn.iter().any(|row| row.contains("❯ 1. Yes")),
            "{cols}x{rows}: {drawn:#?}"
        );
        assert!(
            drawn.iter().any(|row| row.contains("Enter to send")),
            "{cols}x{rows}: {drawn:#?}"
        );
        assert!(
            drawn.iter().any(|row| row.contains("Esc to change")),
            "{cols}x{rows}: {drawn:#?}"
        );
        assert!(
            !drawn.iter().any(|row| row.contains("  2. ")),
            "{cols}x{rows}: the options stand beside the send line: {drawn:#?}"
        );
        let effects = press(&mut state, Key::Enter);
        assert_eq!(
            sends(&effects),
            vec![("approve".to_string(), Some(Scope::Once))],
            "{cols}x{rows}: {effects:?}"
        );
        assert!(
            sends(&press(&mut state, Key::Enter)).is_empty(),
            "{cols}x{rows}: a second Enter sent again"
        );
        // By click.
        let mut state = page(cols, rows, permission());
        state.mouse = true;
        settle(&mut state);
        let at = cell(&state, answer(1));
        assert!(
            sends(&click(&mut state, at)).is_empty(),
            "{cols}x{rows}: one click on an answer sent"
        );
        assert_eq!(
            state.card.as_ref().map(|card| card.chosen()),
            Some(Some(Answer::Yes)),
            "{cols}x{rows}"
        );
        let at = cell(&state, send);
        let effects = click(&mut state, at);
        assert_eq!(
            sends(&effects),
            vec![("approve".to_string(), Some(Scope::Once))],
            "{cols}x{rows}: {effects:?}"
        );
        assert!(
            sends(&click(&mut state, at)).is_empty(),
            "{cols}x{rows}: a second click on the send line sent again"
        );
    }
}

/// The arrows move a highlight over the whole list and choose nothing. From nothing, Down goes to
/// the first answer and Up to the last. The highlighted row carries the mark and the strong ink,
/// and the quiet row names the keys that move and choose it, with its short form when narrow.
#[test]
fn arrows_highlight_and_choose_nothing() {
    for (cols, rows, keys) in [
        (120, 40, "Enter to choose · ↑/↓ to move · Esc for later"),
        (80, 24, "Enter to choose · ↑/↓ to move · Esc for later"),
        (40, 24, "Enter choose · ↑↓ move · Esc later"),
    ] {
        let mut state = screen(cols, rows, permission());
        card_drawn(&mut state);
        press(&mut state, Key::Down);
        let at = format!("{cols}x{rows}");
        assert_eq!(
            state.card.as_ref().map(|card| card.chosen()),
            Some(None),
            "{at}"
        );
        assert_eq!(
            state
                .card
                .as_ref()
                .and_then(|card| card.highlighted_number()),
            Some(1),
            "{at}"
        );
        let (drawn, buffer, _) = frame_full(&state);
        let text = format!("{drawn:#?}");
        for option in ["1. Yes", "2. Yes", "3. No"] {
            assert!(
                drawn.iter().any(|row| row.contains(option)),
                "{at}: the option {option:?} is gone: {text}"
            );
        }
        assert!(
            drawn.iter().any(|row| row.contains("❯ 1. Yes")),
            "{at}: the highlighted row carries no mark: {text}"
        );
        assert!(
            !drawn.iter().any(|row| row.contains("Enter to send")),
            "{at}: the send line stands: {text}"
        );
        assert!(
            drawn.iter().any(|row| row.contains(keys)),
            "{at}: no row names {keys:?}: {text}"
        );
        assert!(
            ink_cell(&drawn, &buffer, "1. Yes")
                .modifier
                .contains(Modifier::BOLD),
            "{at}: the highlight is not in the strong ink"
        );
        assert!(
            !ink_cell(&drawn, &buffer, "3. No")
                .modifier
                .contains(Modifier::BOLD),
            "{at}: another row is in the strong ink"
        );
    }
    // From nothing, Up highlights the last answer without choosing it.
    let mut state = screen(80, 24, permission());
    card_drawn(&mut state);
    press(&mut state, Key::Up);
    assert_eq!(state.card.as_ref().map(|card| card.chosen()), Some(None));
    assert_eq!(
        state
            .card
            .as_ref()
            .and_then(|card| card.highlighted_number()),
        Some(3)
    );
    let drawn = frame(&state);
    assert!(
        drawn.iter().any(|row| row.contains("❯ 3. No")),
        "{drawn:#?}"
    );
}

/// The words the operator typed stand on the short send line in quotes, cut with the ellipsis,
/// before they go: the first Enter only shows it and the second sends. The words of a No do too.
#[test]
fn own_words_stand_on_the_send_line_before_they_go() {
    let fields = json!({
        "asks": "answer",
        "asked": "What should the note say?",
        "question": "What should the note say?",
    });
    let mut state = screen(80, 24, fields.clone());
    card_drawn(&mut state);
    type_text(&mut state, "keep the phone sizes");
    assert!(
        press(&mut state, Key::Enter).is_empty(),
        "the first Enter sent own words"
    );
    assert!(state
        .card
        .as_ref()
        .is_some_and(|card| card.words_confirmed()));
    let (drawn, ..) = frame_full(&state);
    let text = format!("{drawn:#?}");
    assert!(
        drawn
            .iter()
            .any(|row| row.contains("“keep the phone sizes”")),
        "the words are not quoted on the send line: {text}"
    );
    for key in ["Enter to send", "Esc to change"] {
        assert!(
            drawn.iter().any(|row| row.contains(key)),
            "the send line does not name {key:?}: {text}"
        );
    }
    assert!(
        !drawn
            .iter()
            .any(|row| row.contains("> keep the phone sizes")),
        "the words editor still stands: {text}"
    );
    assert!(
        !drawn.iter().any(|row| row.contains("goes on in a new run")),
        "the line under the words still stands: {text}"
    );
    let effects = press(&mut state, Key::Enter);
    assert_eq!(
        sends(&effects),
        vec![("keep the phone sizes".to_string(), None)],
        "the second Enter did not send the words"
    );

    // A long line is cut with the ellipsis.
    let long = "keep the phone sizes and the small boards that the review named today";
    let mut state = screen(60, 24, fields);
    card_drawn(&mut state);
    type_text(&mut state, long);
    assert!(press(&mut state, Key::Enter).is_empty());
    let (drawn, ..) = frame_full(&state);
    let text = format!("{drawn:#?}");
    assert!(
        drawn
            .iter()
            .any(|row| row.contains("“") && row.contains("…")),
        "the long words are not cut with the ellipsis: {text}"
    );
    assert!(
        !drawn.iter().any(|row| row.contains(long)),
        "the whole long line stands: {text}"
    );

    // The words of a No stand on the send line the same way, and send the No after.
    let mut state = screen(80, 24, permission());
    card_drawn(&mut state);
    type_text(&mut state, "Move them first");
    assert!(
        press(&mut state, Key::Enter).is_empty(),
        "the first Enter sent the words of a No"
    );
    let (drawn, ..) = frame_full(&state);
    let text = format!("{drawn:#?}");
    assert!(
        drawn.iter().any(|row| row.contains("“Move them first”")),
        "the words of a No are not quoted on the send line: {text}"
    );
    let effects = press(&mut state, Key::Enter);
    assert_eq!(
        sends(&effects),
        vec![("Move them first".to_string(), Some(Scope::Deny))],
        "the second Enter did not send the No with its words"
    );
}

/// A click on the send button of the words row sends the words at once, as it did before the
/// words stood on a send line.
#[test]
fn a_click_on_the_send_button_of_the_words_row_sends_them() {
    let fields = json!({
        "asks": "answer",
        "asked": "What should the note say?",
        "question": "What should the note say?",
    });
    let mut state = screen(80, 24, fields);
    state.mouse = true;
    card_drawn(&mut state);
    type_text(&mut state, "keep it");
    let at = cell(&state, send);
    let effects = click(&mut state, at);
    assert_eq!(
        sends(&effects),
        vec![("keep it".to_string(), None)],
        "a click on the send button of the words row did not send"
    );
}

/// The pointer that only rests on the send button leaves `Enter` a key: the words stand on the
/// send line first and nothing goes.
#[test]
fn an_enter_under_a_resting_pointer_still_shows_the_words_first() {
    let fields = json!({
        "asks": "answer",
        "asked": "What should the note say?",
        "question": "What should the note say?",
    });
    let mut state = screen(80, 24, fields);
    state.mouse = true;
    card_drawn(&mut state);
    type_text(&mut state, "keep it");
    state.pointer = Some(cell(&state, send));
    let effects = press(&mut state, Key::Enter);
    assert!(sends(&effects).is_empty(), "{effects:?}");
    assert!(state
        .card
        .as_ref()
        .is_some_and(|card| card.words_confirmed()));
}

/// An option of 72 cells at 60 columns wraps under its own number, and every word of it stands.
#[test]
fn a_long_option_wraps_at_60_columns() {
    let reply = "Only the code that saves the buyers most is applied to the cart page now";
    assert_eq!(reply.len(), 72);
    let fields = json!({
        "asks": "answer",
        "question": "How should two codes on one cart combine?",
        "asked": "How should two codes on one cart combine?",
        "options": [reply],
    });
    let state = page(60, 24, fields);
    let drawn = frame(&state);
    for word in reply.split(' ') {
        assert!(
            drawn.iter().any(|row| row.contains(word)),
            "the word {word:?} is cut: {drawn:#?}"
        );
    }
    // The option takes two rows, and the second hangs under the option's own text.
    let first = drawn
        .iter()
        .position(|row| row.contains("Only the code"))
        .expect("the option draws");
    assert!(drawn[first].contains("  1. "), "{drawn:#?}");
    let column = drawn[first]
        .find("Only the code")
        .expect("the option draws");
    let second = &drawn[first + 1];
    let indent = " ".repeat(column);
    assert!(
        second.starts_with(indent.as_str()),
        "the wrapped row does not hang under the option's text: {second:?}"
    );
    assert!(
        second.contains("to the cart page now"),
        "the wrapped row loses words: {second:?}"
    );
}

/// The keys row under the deny editor says what Enter does, and Enter does it: it sends the no.
#[test]
fn the_deny_row_says_what_enter_does() {
    for (cols, rows) in SIZES {
        let mut state = page(cols, rows, permission());
        press(&mut state, Key::Char('3'));
        let drawn = frame(&state);
        assert!(
            drawn
                .iter()
                .any(|row| row.trim() == "Enter to send No · Esc to change"),
            "{cols}x{rows}: no row says what Enter does: {drawn:#?}"
        );
        let effects = press(&mut state, Key::Enter);
        assert_eq!(
            sends(&effects),
            vec![("deny".to_string(), Some(Scope::Deny))],
            "{cols}x{rows}: Enter did not do what the row says: {effects:?}"
        );
    }
}

/// A standing offer names its end on the option row, and an answer that offers none says so
/// instead and names no end.
#[test]
fn a_standing_offer_names_its_end() {
    for (cols, rows) in SIZES {
        let state = page(cols, rows, permission());
        let drawn = frame(&state);
        assert!(
            drawn.iter().any(|row| row.contains("until tomorrow 21:14")),
            "{cols}x{rows}: the offer names no end: {drawn:#?}"
        );
        let mut fields = permission();
        fields["standing"] = json!({ "offer": false, "because": "two-actions" });
        let state = page(cols, rows, fields);
        let drawn = frame(&state);
        assert!(
            drawn.iter().any(|row| row.contains("Asks every time")),
            "{cols}x{rows}: the answer that offers none does not say so: {drawn:#?}"
        );
        assert!(
            !drawn.iter().any(|row| row.contains("until")),
            "{cols}x{rows}: an end is named where none is offered: {drawn:#?}"
        );
    }
}

/// A permission folded away with Ctrl+] says on its own row that typing does not answer it and
/// that Ctrl+] brings it back, on a quiet conversation where the transcript leaves the foot row
/// free. The input stands again, typed letters reach the message box and answer nothing, and no
/// Enter sends them to the permission.
#[test]
fn a_folded_permission_says_that_typing_does_not_answer_it() {
    for (cols, rows) in SIZES {
        let mut state = quiet_page(cols, rows, permission());
        press(&mut state, Key::Ctrl(']'));
        assert!(
            state.overlay.is_none(),
            "{cols}x{rows}: the card is folded away"
        );
        let drawn = frame(&state);
        assert!(
            drawn.iter().any(|row| {
                row.contains("Ctrl+] brings it back")
                    && row.contains("typing does not answer the permission")
            }),
            "{cols}x{rows}: no row says typing does not answer it: {drawn:#?}"
        );
        assert!(
            drawn.iter().any(|row| row.trim_end() == " ❯"),
            "{cols}x{rows}: the input does not stand again: {drawn:#?}"
        );
        // Typed letters reach the message box and answer nothing.
        let effects = type_text(&mut state, "run the tests");
        assert!(
            sends(&effects).is_empty(),
            "{cols}x{rows}: typing answered the permission: {effects:?}"
        );
        assert_eq!(state.chat_view.draft, "run the tests", "{cols}x{rows}");
        assert!(
            state.overlay.is_none(),
            "{cols}x{rows}: typing opened the card again"
        );
        assert!(
            frame(&state)
                .iter()
                .any(|row| row.contains("run the tests")),
            "{cols}x{rows}: the typed letters do not stand in the input"
        );
        // No Enter sends the letters to the permission.
        let effects = press(&mut state, Key::Enter);
        assert!(
            sends(&effects).is_empty(),
            "{cols}x{rows}: Enter sent the letters to the permission: {effects:?}"
        );
    }
}

// ───────────────────────────────────────────────────────────────────
// The card frames that used to pin the box, moved here from the card
// frame tests. The machinery builds the same states those tests built.
// ───────────────────────────────────────────────────────────────────

/// Makes this question the open one, with the change of its run where the fields name one.
fn hold(state: &mut State, fields: Value) {
    let mut row = json!({
        "id": "20261125T211204Z-7c1e9a40",
        "botId": "hello",
        "state": "open",
        "at": "2026-11-25T21:12:04.000Z",
        "expiresAt": "2026-11-26T01:14:04.000Z",
        "masked": false,
    });
    for (key, value) in fields.as_object().expect("the fields are an object") {
        row[key] = value.clone();
    }
    // A run with a copy of its own is measured, and one that changed nothing says so.
    if row.get("change").is_none() && row["where"]["kind"] == "copy" {
        row["change"] = json!({ "state": "read" });
    }
    let row_change_known = row.get("change").is_none();
    let change: Option<RunChange> = row
        .get("change")
        .filter(|change| !change.is_null())
        .map(|change| serde_json::from_value(change.clone()).expect("the change parses"));
    let item: InboxItem = serde_json::from_value(row).expect("the question parses");
    // A change named as nothing is still being read.
    if change.is_some() || row_change_known {
        state.overlay_view.run = Some(RunRead {
            run_id: item.id.0.clone(),
            detail: Some(RunDetail {
                change,
                ..RunDetail::default()
            }),
            error: None,
        });
    }
    state.overlay = Some(Overlay {
        item_id: item.id.clone(),
        options: item.options.clone(),
        item,
        phase: Phase::Idle,
        buffer: String::new(),
        caret: 0,
        rerun: None,
    });
}

/// These fields with others put over them.
fn over(mut fields: Value, more: Value) -> Value {
    for (key, value) in more.as_object().expect("the fields are an object") {
        fields[key] = value.clone();
    }
    fields
}

fn its_copy(name: &str) -> Value {
    json!({ "kind": "copy", "path": "~/code/shop", "branch": format!("worktrees/{name}") })
}

fn delete() -> Value {
    json!({
        "asks": "approval",
        "asked": "Delete last year's build folders?",
        "args": { "command": "rm -r dist/2025-*" },
        "commandKinds": ["delete"],
        "kindShown": "delete",
        "where": its_copy("412-hello"),
        "standing": { "offer": true, "kind": "delete", "covers": "action", "maxHours": 24 },
    })
}

fn file(path: &str, status: &str, added: u64, removed: u64) -> Value {
    json!({ "path": path, "status": status, "added": added, "removed": removed })
}

fn twelve_files() -> Value {
    let top = json!({ "top": true });
    json!({
        "state": "read",
        "files": [
            over(file(".github/workflows/ci.yml", "changed", 2, 1), top.clone()),
            over(file("package.json", "changed", 1, 1), top),
            file("src/export/csv.ts", "changed", 96, 4),
            file("src/ui/export-menu.tsx", "changed", 52, 22),
            file("src/export/csv.test.ts", "new", 60, 0),
            file("src/ui/menu.tsx", "changed", 40, 8),
            file("src/ui/menu.test.tsx", "changed", 38, 6),
            file("src/export/options.ts", "changed", 31, 6),
            file("src/export/index.ts", "changed", 8, 2),
            file("README.md", "changed", 5, 1),
            file("src/export/types.ts", "new", 6, 0),
            file("src/ui/labels.ts", "changed", 4, 1),
        ],
        "added": 350,
        "removed": 52,
    })
}

/// A screen of this size with the question open on the page of its bot.
fn screen(cols: u16, rows: u16, fields: Value) -> State {
    let mut state = State {
        size: Size { cols, rows },
        now: NOW,
        ..State::default()
    };
    hold(&mut state, fields);
    let item = state.overlay.as_ref().expect("a question").item.clone();
    state.chat_view.bot = Some(BotId(item.bot_id.clone()));
    state.chat.last_ok_at = Some(NOW);
    state.inbox.last_ok_at = Some(NOW);
    state.inbox.rows = vec![item.clone()];
    state.overlay_view.on_card = true;
    state.card = Some(Card::open(state.card_facts(&item), Opening::Asked));
    state
}

/// The frame with its buffer and the caret the terminal stands at.
fn frame_full(state: &State) -> (Vec<String>, Buffer, (u16, u16)) {
    let mut terminal = Terminal::new(TestBackend::new(state.size.cols, state.size.rows))
        .expect("the terminal opens");
    terminal
        .draw(|frame| {
            let options = Options {
                tier: Tier::Rgb,
                ..Options::default()
            };
            bots_tui::screens::draw(frame, state, &options)
        })
        .expect("the frame draws");
    let caret = terminal.get_cursor_position().expect("a caret");
    let buffer = terminal.backend().buffer().clone();
    let rows = (0..state.size.rows)
        .map(|y| {
            (0..state.size.cols)
                .map(|x| buffer[(x, y)].symbol())
                .collect::<String>()
                .trim_end()
                .to_string()
        })
        .collect();
    (rows, buffer, (caret.x, caret.y))
}

// ───────────────────────────────────────────────────────────────────
// The Ask-card frames moved from the card frame tests. The box they
// pinned is gone; each test keeps the facts that still hold.
// ───────────────────────────────────────────────────────────────────

/// The screen stands at every width where it holds what an answer needs: the question open on the
/// page of its bot with who asks and the deadline beside it, and the question, the command and the
/// answers drawn where the rows leave room. None of the box's chrome draws. Where the screen
/// cannot hold the whole head with every option row and the deny editor, the card takes the
/// window instead, as the box's window showed before the screen existed.
#[test]
fn the_screen_stands_at_every_width() {
    for (cols, rows) in [(120u16, 40u16), (80, 24), (79, 24), (46, 24)] {
        let state = screen(cols, rows, delete());
        assert!(question_screen_open(&state), "{cols}x{rows}");
        assert!(!question_page(&state), "{cols}x{rows}");
        let (drawn, ..) = frame_full(&state);
        let at = format!("{cols}x{rows}: {drawn:#?}");
        assert!(
            drawn
                .iter()
                .any(|row| row.contains("hello wants to delete")),
            "{at}"
        );
        assert!(
            drawn.iter().any(|row| row.contains("Expires in 4h")),
            "{at}"
        );
        assert!(
            !drawn.iter().any(|row| row.contains("─ PERMISSION ")),
            "{at}"
        );
        assert!(!drawn.iter().any(|row| row.contains("└────")), "{at}");
        assert!(
            !drawn.iter().any(|row| row.contains("Close the question")),
            "{at}"
        );
        assert!(
            drawn
                .iter()
                .any(|row| row.contains("Delete last year's build folders?")),
            "{at}"
        );
        assert!(
            drawn.iter().any(|row| row.contains("rm -r dist/2025-*")),
            "{at}"
        );
        assert!(drawn.iter().any(|row| row.contains("1. Yes")), "{at}");
        assert!(
            drawn.iter().any(|row| row.contains("3. No, and tell")),
            "{at}"
        );
    }
    // At 80 by 12 and 24 by 8 the screen cannot hold the head with the answers and the deny
    // editor, so the card takes the window and pages its question there.
    for (cols, rows) in [(80u16, 12u16), (24, 8)] {
        let state = screen(cols, rows, delete());
        assert!(!question_screen_open(&state), "{cols}x{rows}");
        assert!(question_page(&state), "{cols}x{rows}");
        let (drawn, ..) = frame_full(&state);
        let at = format!("{cols}x{rows}: {drawn:#?}");
        // The window's own title rule, head and question, as the box's window drew them.
        assert!(drawn[0].contains("── PERMISSION"), "{at}");
        assert!(
            drawn
                .iter()
                .any(|row| row.contains("hello wants to delete")),
            "{at}"
        );
        assert!(
            drawn.iter().any(|row| row.contains("Delete last year's")),
            "{at}"
        );
        assert!(drawn.iter().any(|row| row.contains("1  Yes")), "{at}");
        if rows >= 12 {
            assert!(
                drawn.iter().any(|row| row.contains("Expires in 4h")),
                "{at}"
            );
            assert!(
                drawn.iter().any(|row| row.contains("rm -r dist/2025-*")),
                "{at}"
            );
            assert!(
                drawn.iter().any(|row| row.contains("3  No, and tell")),
                "{at}"
            );
        } else {
            // Under twelve rows the window pages: a marker names the lines below the fold.
            assert!(drawn.iter().any(|row| row.contains("more lines")), "{at}");
        }
    }
}

/// A change that arrives finds the screen where it stood: the word rows above the change do not
/// move (spare blank rows come and go with the rows left over), and the row that said the change
/// was still being read now says what changed.
#[test]
fn a_change_that_arrives_leaves_the_card_in_its_place() {
    let long = "Delete the build folders of last year now that the release is out and nobody needs them? The dist folders hold every branch merged since January, the cache copies sit beside them where the CI wrote them, and the old tags still point at commits nobody checks out any more. Keep the one folder the release notes link to, and ask before anything outside dist is touched. The nightly job rebuilds them either way, so nothing here is the only copy of a result anyone still reads.";
    let read = json!({ "state": "read" });
    for asked in ["Delete last year's build folders?", long] {
        for (change, summary) in [
            (read.clone(), None),
            (twelve_files(), Some("and 10 more files")),
        ] {
            let fields = over(delete(), json!({ "asked": asked, "change": null }));
            let mut state = screen(80, 24, fields);
            assert!(question_screen_open(&state));
            let (before, ..) = frame_full(&state);
            assert!(
                before.iter().any(|row| row.contains("Reading the change…")),
                "the change is still being read: {before:#?}"
            );
            card_drawn(&mut state);
            let item = state.overlay.as_ref().expect("a question").item.clone();
            state.overlay_view.run = Some(RunRead {
                run_id: item.id.0.clone(),
                detail: Some(RunDetail {
                    change: serde_json::from_value(change.clone()).expect("the change parses"),
                    ..RunDetail::default()
                }),
                error: None,
            });
            let facts = state.card_facts(&item);
            state.card.as_mut().expect("a card").update(facts);
            let (after, ..) = frame_full(&state);
            assert!(question_screen_open(&state));
            assert!(
                !after.join("\n").contains("Reading the change…"),
                "{after:#?}"
            );
            let ha = head_row(&after);
            let hb = head_row(&before);
            // Spare blank rows come and go with the rows left over, so the comparison skips
            // them: every word row from the head through the command stands where it stood.
            fn command_at(drawn: &[String]) -> usize {
                drawn
                    .iter()
                    .position(|row| row.contains("rm -r dist/2025-*"))
                    .expect("the command draws")
            }
            fn words(drawn: &[String], from: usize) -> Vec<&String> {
                drawn[from..=command_at(drawn)]
                    .iter()
                    .filter(|row| !row.trim().is_empty())
                    .collect()
            }
            assert_eq!(words(&after, ha), words(&before, hb), "{after:#?}");
            match summary {
                Some(words) => assert!(after.iter().any(|row| row.contains(words)), "{after:#?}"),
                None => assert!(!after.iter().any(|row| row.contains('▸')), "{after:#?}"),
            }
        }
    }
    // At 24 by 14 the screen cannot hold the long question with every option row, so the card
    // takes the window there.
    let state = screen(
        24,
        14,
        over(delete(), json!({ "asked": long, "change": null })),
    );
    assert!(!question_screen_open(&state), "24x14");
    assert!(question_page(&state), "24x14");
}

/// While no answer is chosen the answers of an opened screen keep their blank row, the evidence
/// draws between the command and the place, and the footer names the key that folds the card
/// where the width leaves room for it.
#[test]
fn an_opened_card_keeps_its_blank_row_and_names_its_fold() {
    let change = json!({
        "state": "read",
        "files": [file("bin/release.sh", "mode", 0, 0), file("docs/notes.md", "changed", 14, 2)],
        "added": 14,
        "removed": 2,
    });
    for (cols, rows) in [(80u16, 24u16), (46, 24)] {
        let mut state = screen(cols, rows, over(delete(), json!({ "change": change })));
        state.card.as_mut().expect("a card").toggle_evidence();
        card_drawn(&mut state);
        let (drawn, ..) = frame_full(&state);
        let at = format!("{cols}x{rows}: {drawn:#?}");
        assert!(
            drawn.iter().any(|row| row.contains("bin/release.sh")),
            "{at}"
        );
        assert!(
            drawn.iter().any(|row| row.contains("docs/notes.md")),
            "{at}"
        );
        let yes = drawn
            .iter()
            .position(|row| row.contains("1. Yes"))
            .expect("a yes");
        assert_eq!(drawn[yes - 1], "", "{at}");
        let hb = head_row(&drawn);
        // A chosen answer replaces the options with the send line and moves nothing above them.
        assert!(state.card.as_mut().expect("a card").choose(1));
        card_drawn(&mut state);
        let (after, ..) = frame_full(&state);
        assert!(
            after.iter().any(|row| row.contains("Enter to send")),
            "{after:#?}"
        );
        let ha = head_row(&after);
        assert_eq!(
            &after[ha..ha + (yes - 1 - hb)],
            &drawn[hb..yes - 1],
            "{after:#?}"
        );
        // The footer names the key that folds the card where the width leaves room for it.
        let fold = cols == 80;
        let bar = bar_line(&state, usize::from(cols) - 1);
        assert_eq!(bar.contains("Ctrl+O Fold all"), fold, "{bar}");
        // Every answer can still be chosen.
        assert!(state.card.as_mut().expect("a card").choose(2));
        card_drawn(&mut state);
        let (after, ..) = frame_full(&state);
        assert!(
            after.iter().any(|row| row.contains("Enter to send")),
            "{after:#?}"
        );
    }
}

/// The reply that opens the line for words, and every other one, stands where it stood before:
/// no choice moves a row above the answers.
#[test]
fn no_choice_moves_a_row_of_a_question_without_room() {
    let asked = "Should the nightly report keep its seven small tables or move every number into one very wide chart that readers can sort by team, week and region, given that prints lose colour, phones cut long rows and Ada asked twice for fewer pages before Friday 9 January?";
    let fields = json!({
        "asks": "answer",
        "asked": asked,
        "options": ["Keep the tables", "One wide chart", "Ask Ada first"],
    });
    // At 24 by 24 the screen cannot hold the whole head with every option row, so the card takes
    // the window; every choice leaves the rows above the answers where they stood.
    let mut state = screen(24, 24, fields.clone());
    assert!(!question_screen_open(&state), "24x24");
    assert!(question_page(&state), "24x24");
    card_drawn(&mut state);
    let (before, ..) = frame_full(&state);
    let first = before
        .iter()
        .position(|row| row.contains("1  Keep the tables"))
        .expect("the answers draw");
    for number in 1..=4 {
        assert!(state.card.as_mut().expect("a card").choose(number));
        card_drawn(&mut state);
        let (drawn, ..) = frame_full(&state);
        assert_eq!(&drawn[..first], &before[..first], "{number}: {drawn:#?}");
    }
    // Where the rows leave room the screen stands, and the words choice draws its own row and
    // the line for words.
    let mut wide = screen(80, 24, fields);
    assert!(question_screen_open(&wide), "80x24");
    assert!(!question_page(&wide), "80x24");
    card_drawn(&mut wide);
    assert!(wide.card.as_mut().expect("a card").choose(4));
    card_drawn(&mut wide);
    let (drawn, ..) = frame_full(&wide);
    let at = format!("{drawn:#?}");
    assert!(
        drawn.iter().any(|row| row.contains("4. Something else")),
        "{at}"
    );
    assert!(
        drawn.iter().any(|row| row.trim_end().ends_with('>')),
        "{at}"
    );
    assert!(
        drawn
            .iter()
            .any(|row| row.contains("Type what hello should do")),
        "{at}"
    );
}

/// The foot below the screen is the page's own footer, not the card's key bar: no key of the old
/// box offers itself there, at a short question or at a long one. Where the screen cannot hold
/// what an answer needs, the card takes the window instead.
#[test]
fn the_foot_below_the_screen_is_the_pages_own() {
    for asked in [
        "Delete last year's build folders?",
        "word ".repeat(50).as_str(),
    ] {
        // Where the screen stands, the two rows under it are the page's own footer rows.
        for (cols, rows) in [(46u16, 24u16), (80, 24)] {
            let state = screen(
                cols,
                rows,
                json!({ "asks": "answer", "asked": asked, "options": ["a", "b"] }),
            );
            assert!(question_screen_open(&state), "{cols}x{rows}");
            assert!(!question_page(&state), "{cols}x{rows}");
            let (drawn, ..) = frame_full(&state);
            let at = format!("{cols}x{rows}: {drawn:#?}");
            let foot = &drawn[drawn.len() - 2..];
            assert!(foot[0].contains("hello"), "{at}");
            assert!(!drawn.iter().any(|row| row.contains("Enter Read")), "{at}");
            assert!(!drawn.iter().any(|row| row.contains("1-3 Choose")), "{at}");
            assert!(!drawn.iter().any(|row| row.contains("ANSWER")), "{at}");
        }
        // At 24 by 14 the screen cannot hold the head with the options and the deny editor, so
        // the card takes the window there.
        let state = screen(
            24,
            14,
            json!({ "asks": "answer", "asked": asked, "options": ["a", "b"] }),
        );
        assert!(!question_screen_open(&state), "24x14");
        assert!(question_page(&state), "24x14");
    }
    // The long question also takes the window at 24 by 24.
    let state = screen(
        24,
        24,
        json!({ "asks": "answer", "asked": "word ".repeat(50), "options": ["a", "b"] }),
    );
    assert!(!question_screen_open(&state), "24x24");
    assert!(question_page(&state), "24x24");
}

/// The caret stands behind the words of a no, on the screen as it stood on the box.
#[test]
fn the_caret_stands_behind_the_words() {
    for (cols, rows) in [(46u16, 24u16), (80, 24)] {
        let mut state = screen(cols, rows, delete());
        card_drawn(&mut state);
        let card = state.card.as_mut().expect("a card");
        assert!(card.choose(3));
        card.set_words("keep".to_string(), 4);
        let (drawn, _, caret) = frame_full(&state);
        let y = drawn
            .iter()
            .position(|row| row.contains("> keep"))
            .expect("the words draw");
        let byte = drawn[y].find("> keep").expect("the words draw");
        let wanted = ((drawn[y][..byte].chars().count() + 6) as u16, y as u16);
        assert_eq!(caret, wanted, "{cols}x{rows}: {drawn:#?}");
    }
}

/// The cell of the buffer where one row's words start.
fn ink_cell<'a>(drawn: &[String], buffer: &'a Buffer, words: &str) -> &'a ratatui::buffer::Cell {
    let y = drawn
        .iter()
        .position(|row| row.contains(words))
        .expect("it is drawn");
    let byte = drawn[y].find(words).expect("it is drawn");
    &buffer[(drawn[y][..byte].chars().count() as u16, y as u16)]
}

/// The row the screen's head stands at: who asks, with the deadline beside it. The screen is
/// pinned to the foot of the page, so its rows move down when it grows shorter; comparisons
/// between two frames go from this row, not from the top of the terminal.
fn head_row(drawn: &[String]) -> usize {
    drawn
        .iter()
        .position(|row| row.contains("hello wants to delete"))
        .expect("the head draws")
}

/// The clash row carries the stale flag's ink, an answer at rest is plain, the send line of a
/// chosen answer is bold, and the fold mark of a folded change stays plain ascii.
#[test]
fn inks_and_plain_signs() {
    let fields = over(
        delete(),
        json!({ "clash": { "row": "also", "command": "deploy", "question": "delete" } }),
    );
    let mut state = screen(80, 40, fields);
    card_drawn(&mut state);
    let look = Look::new(&SHEET, Tier::Rgb, false, false);
    let (drawn, buffer, _) = frame_full(&state);
    assert_eq!(
        Some(ink_cell(&drawn, &buffer, "This is also a deploy").fg),
        look.role(|r| r.flag_stale).fg
    );
    assert!(!ink_cell(&drawn, &buffer, "1. Yes")
        .modifier
        .contains(Modifier::BOLD));
    assert!(!ink_cell(&drawn, &buffer, "3. No, and tell")
        .modifier
        .contains(Modifier::BOLD));
    // A chosen answer stands on the send line, and its ink is bold.
    assert!(state.card.as_mut().expect("a card").choose(1));
    let (drawn, buffer, _) = frame_full(&state);
    assert!(ink_cell(&drawn, &buffer, "Enter to send")
        .modifier
        .contains(Modifier::BOLD));
    assert_eq!(
        Some(ink_cell(&drawn, &buffer, "This is also a deploy").fg),
        look.role(|r| r.flag_stale).fg
    );
    // The fold mark of a folded change stays plain ascii.
    let folded = over(
        delete(),
        json!({ "change": twelve_files(), "commandKinds": ["delete"] }),
    );
    let state = screen(80, 40, folded);
    let mut terminal = Terminal::new(TestBackend::new(80, 40)).expect("the terminal opens");
    let options = Options {
        ascii: true,
        ..Options::default()
    };
    terminal
        .draw(|frame| bots_tui::screens::draw(frame, &state, &options))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer().clone();
    let row = |y: u16| (0..80).map(|x| buffer[(x, y)].symbol()).collect::<String>();
    let fold = (0..40)
        .map(row)
        .find(|row| row.contains("[+]"))
        .expect("the fold mark draws");
    assert!(fold.is_ascii(), "{fold}");
}

/// While words are typed the button that Enter presses stands out alone: its words are bold on a
/// ground of their own, while the button that lets go is quiet and stands on the page.
#[test]
fn only_the_button_that_enter_presses_stands_out() {
    let mut state = screen(80, 24, permission());
    state.mouse = true;
    card_drawn(&mut state);
    type_text(&mut state, "Move them first");
    let (drawn, buffer, _) = frame_full(&state);
    let foot = drawn
        .iter()
        .find(|row| row.contains("Use No"))
        .unwrap_or_else(|| panic!("no row of buttons: {drawn:#?}"));
    assert!(foot.contains("Change"), "{foot:?}");
    let y = drawn.iter().position(|row| row == foot).expect("the row") as u16;
    let at = |words: &str| {
        let byte = foot.find(words).expect("the words");
        &buffer[(foot[..byte].chars().count() as u16, y)]
    };
    let (send, change, page) = (at("Use No"), at("Change"), &buffer[(0, y)]);
    assert!(send.modifier.contains(Modifier::BOLD));
    assert!(!change.modifier.contains(Modifier::BOLD));
    assert_ne!(send.bg, page.bg, "the button of Enter has no ground");
    assert_eq!(change.bg, page.bg, "the other button has a ground too");
    assert_ne!(send.fg, change.fg);
}

/// The whole screen stands on the page's ground, not on the card's surface: no cell of its rows
/// carries the card surface's fill, at either size, while the look does draw that surface.
#[test]
fn the_screen_stands_on_the_ground_of_the_page() {
    let look = Look::new(&SHEET, Tier::Rgb, false, false);
    let surface = look.role(|_| on_top().on(Ink::CardSurface)).bg;
    let surface = surface.expect("the look draws a card surface at this tier");
    for (cols, rows) in SIZES {
        let state = screen(cols, rows, delete());
        assert!(question_screen_open(&state), "{cols}x{rows}");
        let (_, buffer, _) = frame_full(&state);
        let rect = question_rect(&state);
        for y in rect.y..rect.bottom() {
            for x in 0..cols {
                assert_ne!(
                    buffer[(x, y)].bg,
                    surface,
                    "{cols}x{rows}: the cell at {x},{y} carries the card surface"
                );
            }
        }
    }
}

/// Enter on the change summary opens the file names at their first row, and once every name has
/// stood on the screen there is nothing left to read.
#[test]
fn enter_on_the_change_summary_opens_the_file_names() {
    let mut state = screen(80, 60, over(delete(), json!({ "change": twelve_files() })));
    card_drawn(&mut state);
    assert_eq!(state.card.as_ref().expect("a card").enter(), Enter::ReadOn);
    // The summary stands whole on the screen: there is no page below it.
    assert!(!card_view(&state).expect("a view").scroll.view.below);
    on_overlay_action(&mut state, Action::CardEnter);
    let (drawn, ..) = frame_full(&state);
    let at = format!("{drawn:#?}");
    assert!(state.overlay_view.names_open, "{at}");
    assert!(
        drawn
            .iter()
            .any(|row| row.contains(".github/workflows/ci.yml")),
        "{at}"
    );
    assert!(
        drawn.iter().any(|row| row.contains("src/ui/labels.ts")),
        "{at}"
    );
    card_drawn(&mut state);
    assert!(
        state.card.as_ref().expect("a card").unread().is_none(),
        "{at}"
    );
}

/// A yes that waits for folded file names says so, and names the key that reads them.
#[test]
fn a_yes_that_waits_for_file_names_says_why() {
    let mut state = screen(80, 24, over(delete(), json!({ "change": twelve_files() })));
    card_drawn(&mut state);
    let (drawn, ..) = frame_full(&state);
    let has = |words: &str| drawn.iter().any(|row| row.contains(words));
    assert!(
        has("Read every file name before you can say yes."),
        "{drawn:#?}"
    );
    assert!(has("Read on"), "{drawn:#?}");
    // The number of a yes that still waits chooses nothing.
    press(&mut state, Key::Char('1'));
    assert_eq!(state.card.as_ref().expect("a card").chosen(), None);
}

/// A question too long for the screen takes the window, where its question pages and the answer
/// can be given: at 80 by 24, 46 by 24 and 24 by 14 the whole head with every option row and the
/// deny editor does not fit, so the card draws over the window and Enter pages it to the end.
#[test]
fn a_question_too_long_for_the_screen_takes_the_window_and_can_be_answered() {
    let long = "Delete the build folders of last year now that the release is out and nobody needs them? The dist folders hold every branch merged since January, the cache copies sit beside them where the CI wrote them, and the old tags still point at commits nobody checks out any more. Keep the one folder the release notes link to, and ask before anything outside dist is touched. The nightly job rebuilds them either way, so nothing here is the only copy of a result anyone still reads. When the release is finally cut, the folders are rebuilt from the tags either way, so deleting them loses nothing that a rebuild would not put back within the hour, and the one folder the release notes link to is kept and asked about before anything outside dist is touched by the nightly job that rebuilds them all over again from scratch.";
    for (cols, rows) in [(80u16, 24u16), (46, 24), (24, 14)] {
        let mut state = screen(cols, rows, over(permission(), json!({ "asked": long })));
        assert!(
            !question_screen_open(&state),
            "{cols}x{rows}: the screen stands"
        );
        assert!(
            question_page(&state),
            "{cols}x{rows}: the window is not taken"
        );
        // Page with Enter until nothing is unread.
        for _ in 0..64 {
            if state
                .card
                .as_ref()
                .is_some_and(|card| card.unread().is_none())
            {
                break;
            }
            press(&mut state, Key::Enter);
        }
        assert!(
            state
                .card
                .as_ref()
                .is_some_and(|card| card.unread().is_none()),
            "{cols}x{rows}: paging never read it all"
        );
        // Choose and send: exactly one answer is sent.
        press(&mut state, Key::Char('1'));
        assert_eq!(
            state.card.as_ref().map(|card| card.chosen()),
            Some(Some(Answer::Yes)),
            "{cols}x{rows}"
        );
        let effects = press(&mut state, Key::Enter);
        assert_eq!(
            sends(&effects),
            vec![("approve".to_string(), Some(Scope::Once))],
            "{cols}x{rows}: {effects:?}"
        );
    }
}

/// A choice never switches between the screen and the window: at ten sizes from 24 by 8 to 120 by
/// 40, each number in turn leaves the card where it stood, on the screen or on the window.
#[test]
fn a_choice_never_switches_between_screen_and_window() {
    for (cols, rows) in [
        (24u16, 8u16),
        (24, 14),
        (24, 24),
        (32, 12),
        (46, 24),
        (59, 24),
        (79, 24),
        (80, 12),
        (80, 24),
        (120, 40),
    ] {
        let mut state = screen(cols, rows, permission());
        card_drawn(&mut state);
        let open = question_screen_open(&state);
        let page = question_page(&state);
        assert_ne!(open, page, "{cols}x{rows}: neither or both stand");
        // Read to the end, so every answer can be chosen; a page never switches either.
        for _ in 0..64 {
            if state
                .card
                .as_ref()
                .is_some_and(|card| card.unread().is_none())
            {
                break;
            }
            press(&mut state, Key::Enter);
        }
        assert_eq!(
            question_screen_open(&state),
            open,
            "{cols}x{rows}: a page switched"
        );
        assert_eq!(
            question_page(&state),
            page,
            "{cols}x{rows}: a page switched"
        );
        // Each number in turn; the no always takes, so every size really chooses.
        for number in 1..=3usize {
            let took = state.card.as_mut().expect("a card").choose(number);
            if number == 3 {
                assert!(took, "{cols}x{rows}: the no can always be chosen");
            }
            card_drawn(&mut state);
            assert_eq!(
                question_screen_open(&state),
                open,
                "{cols}x{rows}: choosing {number} switched"
            );
            assert_eq!(
                question_page(&state),
                page,
                "{cols}x{rows}: choosing {number} switched"
            );
        }
    }
}

/// A command taller than its room says on one quiet row that Enter reads on, with the words the
/// card window's footer has for it, and the row goes once all was read.
#[test]
fn a_long_command_says_that_enter_reads_on() {
    let command = (1..=40)
        .map(|n| format!("rm -r dist/2025-{n:02}*"))
        .collect::<Vec<_>>()
        .join("\n");
    let mut state = screen(
        80,
        24,
        over(permission(), json!({ "args": { "command": command } })),
    );
    assert!(question_screen_open(&state), "80x24");
    card_drawn(&mut state);
    // The evidence is taller than its room and Enter reads on.
    assert!(
        matches!(
            state.card.as_ref().map(|card| card.enter()),
            Some(Enter::ReadOn)
        ),
        "80x24"
    );
    let (drawn, ..) = frame_full(&state);
    let said: Vec<_> = drawn
        .iter()
        .filter(|row| row.contains("Enter Read on"))
        .collect();
    assert_eq!(said.len(), 1, "one quiet row says so: {drawn:#?}");
    // Page with Enter until nothing is unread; the row goes once all was read.
    for _ in 0..64 {
        if state
            .card
            .as_ref()
            .is_some_and(|card| card.unread().is_none())
        {
            break;
        }
        press(&mut state, Key::Enter);
    }
    assert!(
        state
            .card
            .as_ref()
            .is_some_and(|card| card.unread().is_none()),
        "paging never read it all"
    );
    let (drawn, ..) = frame_full(&state);
    assert!(
        !drawn.iter().any(|row| row.contains("Enter Read on")),
        "the row goes once all was read: {drawn:#?}"
    );
}

/// When the two hints of the send line wrap to a row of their own and both stand on one row, a
/// click on the words Enter to send sends: Change keeps only the cells of its own words, and every
/// other cell of the send line stays Send.
#[test]
fn a_click_on_enter_to_send_sends_when_the_hints_wrap() {
    // At 40 columns the standing answer's send line wraps the hints to a row of their own, and
    // both hints stand on that one row.
    let mut state = screen(40, 24, permission());
    state.mouse = true;
    card_drawn(&mut state);
    press(&mut state, Key::Char('2'));
    assert_eq!(
        state.card.as_ref().map(|card| card.chosen()),
        Some(Some(Answer::Standing)),
        "the standing answer is chosen"
    );
    let (drawn, ..) = frame_full(&state);
    let y = drawn
        .iter()
        .position(|row| row.contains("Enter to send"))
        .expect("the send hint draws");
    assert!(
        drawn[y].contains("Esc to change"),
        "both hints stand on one row: {drawn:#?}"
    );
    assert!(
        !drawn[y].contains("21:14"),
        "the hints wrapped to a row of their own: {drawn:#?}"
    );
    // Change keeps only the cells of its own words.
    let (_, cells) = buttons(&state)
        .into_iter()
        .find(|(button, _)| matches!(button, bots_tui::state::Button::Change(_)))
        .expect("a change button");
    assert_eq!(
        cells.width, 13,
        "Change keeps only its own words: {drawn:#?}"
    );
    assert_eq!(&drawn[y][usize::from(cells.x)..], "Esc to change");
    // A click on the words Enter to send sends, once.
    let x = drawn[y].find("Enter to send").expect("the words draw");
    let effects = click(&mut state, (x as u16, y as u16));
    let sent = sends(&effects);
    assert_eq!(sent.len(), 1, "{effects:?}");
    assert_eq!(sent[0].0, "approve", "{effects:?}");
    // A click on the words Esc to change still lets go of the choice and sends nothing.
    let mut state = screen(40, 24, permission());
    state.mouse = true;
    card_drawn(&mut state);
    press(&mut state, Key::Char('2'));
    let (drawn, ..) = frame_full(&state);
    let y = drawn
        .iter()
        .position(|row| row.contains("Esc to change"))
        .expect("the change hint draws");
    let x = drawn[y].find("Esc to change").expect("the words draw");
    let effects = click(&mut state, (x as u16, y as u16));
    assert!(sends(&effects).is_empty(), "{effects:?}");
    assert_eq!(
        state.card.as_ref().map(|card| card.chosen()),
        Some(None),
        "the click let go of the choice"
    );
}

/// A batch item as the runtime sends it, two answer questions with descriptions.
fn batch_fields() -> Value {
    json!({
        "asks": "answer",
        "asked": "Which channel should hold the notes?",
        "question": "Which channel should hold the notes?",
        "options": ["email", "chat"],
        "questions": [
            {
                "id": "q1", "text": "Which channel should hold the notes?", "required": true,
                "options": [
                    {"label": "email", "description": "One message a day, easy to search later."},
                    {"label": "chat", "description": "Everyone sees it at once."}
                ],
                "asks": "answer",
                "facts": {"asks": "answer", "asked": "Which channel should hold the notes?", "yesNo": false}
            },
            {
                "id": "q2", "text": "What should the note say?", "required": true,
                "options": null,
                "asks": "answer",
                "facts": {"asks": "answer", "asked": "What should the note say?", "yesNo": false}
            }
        ]
    })
}

#[test]
fn a_batch_screen_shows_tabs_one_question_and_the_footer_at_each_size() {
    for (cols, rows) in [(120, 40), (80, 24), (60, 24)] {
        let mut state = page(cols, rows, batch_fields());
        assert!(
            question_screen_open(&state),
            "{cols}x{rows}: the batch stands as a screen"
        );
        let drawn = frame(&state).join("\n");
        assert!(
            drawn.contains("Which channel should"),
            "{cols}x{rows}: {drawn}"
        );
        // The tab row names Question 1 to Question N and Send, with nothing chosen yet.
        for tab in ["□ Question 1", "□ Question 2", "Send"] {
            assert!(
                drawn.contains(tab),
                "{cols}x{rows}: no tab {tab:?}: {drawn}"
            );
        }
        assert!(
            drawn.contains("One message a day"),
            "{cols}x{rows}: the description stands under its reply: {drawn}"
        );
        // The footer counts the answered questions and names the keys that work.
        assert!(drawn.contains("0 of 2 answered"), "{cols}x{rows}: {drawn}");
        assert!(
            drawn.contains("Tab for the next question") || drawn.contains("Tab next"),
            "{cols}x{rows}: the footer names the keys that work: {drawn}"
        );
        assert!(
            !drawn.contains("email") || drawn.contains("1. email"),
            "{drawn}"
        );
        // Choosing the first reply and pressing Enter moves to the second question.
        press(&mut state, Key::Char('1'));
        let effects = press(&mut state, Key::Enter);
        assert!(
            sends(&effects).is_empty(),
            "{cols}x{rows}: a tab Enter sends nothing"
        );
        let card = state.card.as_ref().expect("the card is open");
        assert_eq!(card.tab(), 1, "{cols}x{rows}");
        let drawn = frame(&state).join("\n");
        assert!(drawn.contains("What should the note say?"), "{drawn}");
    }
}

#[test]
fn a_batch_review_lists_answers_and_refuses_an_open_required_question() {
    let mut state = page(80, 24, batch_fields());
    press(&mut state, Key::Char('2'));
    // Tab walks q1 to q2 without sending.
    press(&mut state, Key::Tab);
    let drawn = frame(&state).join("\n");
    assert!(drawn.contains("What should the note say?"), "{drawn}");
    // While q2 is open the Send tab stays shut: the next Tab wraps back to Question 1.
    press(&mut state, Key::Tab);
    let card = state.card.as_ref().expect("the card is open");
    assert!(
        !card.on_review(),
        "Send opened with a required question open"
    );
    assert_eq!(
        card.tab(),
        0,
        "Tab wraps from the last open tab to Question 1"
    );
    // Answer q2 with words: once every required question holds an answer, Tab reaches Send.
    press(&mut state, Key::Tab);
    type_text(&mut state, "hello team");
    press(&mut state, Key::Tab);
    let card = state.card.as_ref().expect("the card is open");
    assert!(card.on_review(), "the Tab stands on the Send screen");
    let drawn = frame(&state).join("\n");
    // Every question stands in full with its chosen answer number, label and description.
    for fact in [
        "Which channel should hold the notes?",
        "2. chat",
        "Everyone sees it at once.",
        "What should the note say?",
        "“hello team”",
        "Enter to send",
        "Esc to change",
    ] {
        assert!(drawn.contains(fact), "no row draws {fact:?}: {drawn}");
    }
    // One Enter sends the whole set once, and a second sends nothing.
    let effects = press(&mut state, Key::Enter);
    assert_eq!(
        sends(&effects),
        vec![("q1: chat\nq2: hello team".to_string(), None)],
        "{effects:?}"
    );
    assert!(
        sends(&press(&mut state, Key::Enter)).is_empty(),
        "a second Enter sent again"
    );
}

#[test]
fn a_batch_review_names_the_unanswered_question_and_send_stays_refused() {
    let mut state = page(80, 24, batch_fields());
    // Tab walks to the second question and wraps back: Send stays shut while a required
    // question is open.
    press(&mut state, Key::Tab);
    press(&mut state, Key::Tab);
    let card = state.card.as_ref().expect("the card is open");
    assert!(
        !card.on_review(),
        "Send opened with required questions open"
    );
    assert_eq!(
        card.tab(),
        0,
        "Tab wraps from the last open tab to Question 1"
    );
    assert_eq!(
        card.unanswered_required(),
        ["q1", "q2"],
        "both required questions are named as unanswered"
    );
    let drawn = frame(&state).join("\n");
    assert!(drawn.contains("Send"), "{drawn}");
    assert!(
        !drawn.contains("Tab for the Send screen") && !drawn.contains("Tab to send"),
        "the footer offers the Send screen while it is shut: {drawn}"
    );
    let effects = press(&mut state, Key::Enter);
    assert!(sends(&effects).is_empty(), "{effects:?}");
}

#[test]
fn a_batch_with_eight_tabs_keeps_the_current_tab_visible_at_narrow_widths() {
    let questions: Vec<Value> = (1..=8)
        .map(|n| {
            json!({
                "id": format!("q{n}"),
                "text": format!("Question number {n} about the build folders and the old notes?"),
                "required": true,
                "options": [{"label": format!("choice {n}a"), "description": null}, {"label": format!("choice {n}b"), "description": null}],
                "asks": "answer",
                "facts": {"asks": "answer", "yesNo": false}
            })
        })
        .collect();
    let fields = json!({
        "asks": "answer",
        "asked": "Question number 1 about the build folders and the old notes?",
        "question": "Question number 1 about the build folders and the old notes?",
        "options": ["choice 1a", "choice 1b"],
        "questions": questions,
    });
    for cols in [80, 60] {
        let mut state = page(cols, 24, fields.clone());
        assert!(
            question_screen_open(&state),
            "{cols}: eight tabs fit as a screen"
        );
        // Walk to the last question tab. The row scrolls to keep it in sight.
        for _ in 0..7 {
            press(&mut state, Key::Tab);
        }
        let card = state.card.as_ref().expect("the card is open");
        assert_eq!(card.tab(), 7, "{cols}");
        let drawn = frame(&state).join("\n");
        let tab_row = drawn
            .lines()
            .find(|line| line.contains("Question 8") && line.contains("Send"))
            .expect("the current tab is drawn");
        // The shown tab stands in view, with an arrow at each cut end of the row.
        assert!(
            tab_row.contains('←') && tab_row.contains('→'),
            "{cols}: a cut end is marked: {tab_row}"
        );
        // The first tabs are cut away where the row is narrow.
        assert!(
            !tab_row.contains("Question 1 "),
            "{cols}: the first tab still stands: {tab_row}"
        );
        assert!(drawn.contains("Send"), "{cols}: {drawn}");
    }
}

#[test]
fn a_long_note_never_flips_a_batch_screen_to_the_window() {
    let mut state = page(80, 24, batch_fields());
    assert!(question_screen_open(&state));
    press(&mut state, Key::Ctrl('b'));
    type_text(
        &mut state,
        &"a very long note that keeps going and going ".repeat(6),
    );
    assert!(
        question_screen_open(&state),
        "typing a long note keeps the layout chosen from the stored questions"
    );
    let drawn = frame(&state).join("\n");
    assert!(
        drawn.contains("type your note") || drawn.contains("type note"),
        "{drawn}"
    );
}

/// The cell of `needle` in one drawn row, counted in cells from the row start.
fn cell_in(row: &str, needle: &str) -> (u16, u16) {
    let byte = row
        .find(needle)
        .unwrap_or_else(|| panic!("{needle:?} is not drawn: {row}"));
    (row[..byte].chars().count() as u16, 0)
}

/// Clicks land where the drawn words stand: a tab label, a description row, a review row
/// and the send line, each pressed at the cell its own text drew.
#[test]
fn batch_clicks_land_where_the_drawn_words_stand() {
    let mut state = screen(80, 24, batch_fields());
    assert!(question_screen_open(&state), "the batch stands as a screen");
    state.mouse = true;
    card_drawn(&mut state);
    let tab_cell = |state: &State, label: &str| {
        let (drawn, ..) = frame_full(state);
        let at = drawn
            .iter()
            .position(|row| row.contains("Question 1") && row.contains("Send"))
            .expect("the tab row draws");
        let (x, _) = cell_in(&drawn[at], label);
        (x, at as u16)
    };
    // A click on the drawn label of the second tab opens it, and on the first label back.
    let at = tab_cell(&state, "Question 2");
    click(&mut state, at);
    assert_eq!(state.card.as_ref().expect("the card is open").tab(), 1);
    let at = tab_cell(&state, "Question 1");
    click(&mut state, at);
    assert_eq!(state.card.as_ref().expect("the card is open").tab(), 0);
    // A click on the description under a reply chooses that reply.
    let (drawn, ..) = frame_full(&state);
    let row = drawn
        .iter()
        .position(|row| row.contains("One message a day"))
        .expect("the description draws");
    let (x, _) = cell_in(&drawn[row], "One message a day");
    click(&mut state, (x, row as u16));
    assert_eq!(
        state
            .card
            .as_ref()
            .expect("the card is open")
            .chosen_number(),
        Some(1)
    );
    // Answer the second question and stand on the Send screen.
    press(&mut state, Key::Tab);
    type_text(&mut state, "hello team");
    press(&mut state, Key::Tab);
    assert!(state.card.as_ref().expect("the card is open").on_review());
    // A click on a review row opens its question again.
    let (drawn, ..) = frame_full(&state);
    let row = drawn
        .iter()
        .position(|row| row.contains("Which channel should hold the notes?"))
        .expect("the review row draws");
    let (x, _) = cell_in(&drawn[row], "Which channel");
    click(&mut state, (x, row as u16));
    assert_eq!(state.card.as_ref().expect("the card is open").tab(), 0);
    press(&mut state, Key::Tab);
    press(&mut state, Key::Tab);
    assert!(state.card.as_ref().expect("the card is open").on_review());
    // A click on the drawn send line sends the whole set once.
    let (drawn, ..) = frame_full(&state);
    let row = drawn
        .iter()
        .position(|row| row.contains("Enter to send"))
        .expect("the send line draws");
    let (x, _) = cell_in(&drawn[row], "Enter to send");
    let effects = click(&mut state, (x, row as u16));
    let sent = sends(&effects);
    assert_eq!(sent.len(), 1, "{effects:?}");
    assert_eq!(sent[0].0, "q1: email\nq2: hello team", "{effects:?}");
}

/// A click on a drawn tab of a scrolled eight tab row opens that tab.
#[test]
fn a_click_on_a_drawn_tab_of_a_scrolled_eight_tab_row_opens_it() {
    let questions: Vec<Value> = (1..=8)
        .map(|n| {
            json!({
                "id": format!("q{n}"),
                "text": format!("Question number {n} about the build folders and the old notes?"),
                "required": true,
                "options": [{"label": format!("choice {n}a"), "description": null}, {"label": format!("choice {n}b"), "description": null}],
                "asks": "answer",
                "facts": {"asks": "answer", "yesNo": false}
            })
        })
        .collect();
    let fields = json!({
        "asks": "answer",
        "asked": "Question number 1 about the build folders and the old notes?",
        "question": "Question number 1 about the build folders and the old notes?",
        "options": ["choice 1a", "choice 1b"],
        "questions": questions,
    });
    let mut state = screen(60, 24, fields);
    assert!(question_screen_open(&state), "eight tabs fit as a screen");
    state.mouse = true;
    card_drawn(&mut state);
    for _ in 0..7 {
        press(&mut state, Key::Tab);
    }
    assert_eq!(state.card.as_ref().expect("the card is open").tab(), 7);
    let (drawn, ..) = frame_full(&state);
    let row = drawn
        .iter()
        .position(|line| line.contains("Question 8") && line.contains("Send"))
        .expect("the current tab draws");
    let (x, _) = cell_in(&drawn[row], "Question 7");
    click(&mut state, (x, row as u16));
    assert_eq!(
        state.card.as_ref().expect("the card is open").tab(),
        6,
        "the drawn seventh tab opens"
    );
}

/// In the window the same clicks land on the drawn words: a tab label and a description row.
#[test]
fn batch_clicks_land_where_the_drawn_words_stand_in_the_window() {
    let mut state = screen(80, 12, batch_fields());
    state.mouse = true;
    card_drawn(&mut state);
    assert!(!question_screen_open(&state), "the window draws this card");
    let tab_cell = |state: &State, label: &str| {
        let (drawn, ..) = frame_full(state);
        let at = drawn
            .iter()
            .position(|row| row.contains("Question 1") && row.contains("Send"))
            .expect("the tab row draws");
        let (x, _) = cell_in(&drawn[at], label);
        (x, at as u16)
    };
    let at = tab_cell(&state, "Question 2");
    click(&mut state, at);
    assert_eq!(state.card.as_ref().expect("the card is open").tab(), 1);
    let at = tab_cell(&state, "Question 1");
    click(&mut state, at);
    assert_eq!(state.card.as_ref().expect("the card is open").tab(), 0);
    let (drawn, ..) = frame_full(&state);
    let row = drawn
        .iter()
        .position(|line| line.contains("One message a day"))
        .expect("the description draws");
    let (x, _) = cell_in(&drawn[row], "One message a day");
    click(&mut state, (x, row as u16));
    assert_eq!(
        state
            .card
            .as_ref()
            .expect("the card is open")
            .chosen_number(),
        Some(1),
        "the description belongs to its reply"
    );
}

// ───────────────────────────────────────────────────────────────────
// The six proposal screens, box row for box row
// ───────────────────────────────────────────────────────────────────

/// The instant the six proposal screens stand at, 2026-11-25T22:44:00Z: the deadline reads
/// "Expires in 23h" and a standing end reads "tomorrow 22:44".
const PIC_NOW: i64 = 1_795_646_640_000;

/// A conversation page at one size with the question these fields make open, read at PIC_NOW
/// with the deadline 23 hours out, on the bot the proposals name. The run behind the question
/// read and changed nothing, so no change rows stand in the way of the box.
fn pic_page(cols: u16, rows: u16, fields: Value) -> State {
    let mut row = json!({
        "id": ASKED,
        "botId": "shop-helper",
        "state": "open",
        "at": "2026-11-25T22:42:04.000Z",
        "expiresAt": "2026-11-26T21:44:00.000Z",
        "masked": false,
    });
    for (key, value) in fields.as_object().expect("the fields are an object") {
        row[key] = value.clone();
    }
    let item: InboxItem = serde_json::from_value(row).expect("the question parses");
    let mut state = State {
        size: Size { cols, rows },
        now: PIC_NOW,
        zone: Zone::Pane,
        local_offset: |_| 0,
        next_poll_at: i64::MAX,
        ..State::default()
    };
    state.chat_view.bot = Some(BotId(item.bot_id.clone()));
    state.chat.last_ok_at = Some(PIC_NOW);
    state.inbox.last_ok_at = Some(PIC_NOW);
    state.inbox.generation = 1;
    state.inbox.rows = vec![item.clone()];
    state.status.rows.rows = vec![StatusRow {
        kind: "bot".to_string(),
        bot_id: "shop-helper".to_string(),
        ..StatusRow::default()
    }];
    press(&mut state, Key::Ctrl('n'));
    assert_eq!(
        state.overlay.as_ref().map(|open| open.item_id.0.as_str()),
        Some(ASKED),
        "the next-question key opens it"
    );
    let run_id = item.id.0.clone();
    let detail = Box::new(RunDetail {
        run_id: run_id.clone(),
        change: Some(RunChange {
            state: "read".to_string(),
            ..RunChange::default()
        }),
        ..RunDetail::default()
    });
    update(
        &mut state,
        Msg::RunShown {
            run_id,
            outcome: Ok(Read {
                payload: Payload::Run(detail),
                warning: None,
            }),
        },
    );
    settle(&mut state);
    state
}

/// One question with three described replies, as the ask proposals picture it. The question
/// rides in the questions list so its replies keep their descriptions.
fn pic_ask_fields() -> Value {
    let asked = "How should two codes on one cart combine?";
    json!({
        "asks": "answer",
        "asked": asked,
        "yesNo": false,
        "question": asked,
        "options": null,
        "questions": [
            {
                "id": "q1",
                "text": asked,
                "required": true,
                "options": [
                    {
                        "label": "Best code wins",
                        "description": "Only the code that saves the customer most is applied."
                    },
                    {
                        "label": "Add them up",
                        "description": "Every code counts once, on the full price."
                    },
                    {
                        "label": "Refuse the second",
                        "description": "The cart keeps the first code and says why."
                    }
                ],
                "asks": "answer",
                "facts": { "asks": "answer", "asked": asked, "yesNo": false }
            }
        ]
    })
}

/// Three questions as the ask-many proposals picture them: the first as the ask proposals,
/// then where the discount shows first, then which line the customer reads.
fn pic_many_fields() -> Value {
    let mut fields = pic_ask_fields();
    let first = fields["questions"][0].clone();
    fields["questions"] = json!([
        first,
        {
            "id": "q2",
            "text": "Where should the discount show first?",
            "required": true,
            "options": [
                { "label": "Cart page", "description": "Under the item list." },
                { "label": "Checkout", "description": "Above the total." },
                { "label": "Receipt mail", "description": "As its own line." }
            ],
            "asks": "answer",
            "facts": {
                "asks": "answer",
                "asked": "Where should the discount show first?",
                "yesNo": false
            }
        },
        {
            "id": "q3",
            "text": "Which line should the customer read?",
            "required": true,
            "options": [
                { "label": "Short", "description": "One line, no code." }
            ],
            "asks": "answer",
            "facts": {
                "asks": "answer",
                "asked": "Which line should the customer read?",
                "yesNo": false
            }
        }
    ]);
    fields
}

/// The delete permission of the approve proposals, run in its own copy on branch main.
fn pic_approve_fields() -> Value {
    json!({
        "asks": "approval",
        "asked": "Delete the old build folders?",
        "question": "Delete the old build folders?",
        "args": { "command": "rm -r dist/2025-*" },
        "masked": false,
        "commandKinds": ["delete"],
        "kindShown": "delete",
        "where": { "kind": "copy", "path": "~/code/shop", "branch": "main" },
        "standing": {
            "offer": true, "kind": "delete", "covers": "action", "target": null, "maxHours": 24
        }
    })
}

/// The box rows a frame draws of the open screen: from the rule on top to the rule at the
/// foot, each with its trailing cells cut, as the proposal texts write them.
fn box_rows(state: &State) -> Vec<String> {
    assert!(question_screen_open(state), "the screen stands open");
    let drawn = frame(state);
    let rect = question_rect(state);
    let rows = &drawn[usize::from(rect.y)..usize::from(rect.bottom())];
    let rule = |row: &String| !row.is_empty() && row.chars().all(|c| c == '─');
    let first = rows.iter().position(&rule).expect("the top rule");
    let last = rows.iter().rposition(rule).expect("the lower rule");
    rows[first..=last].to_vec()
}

/// The rows of one proposal at this width: the 120-column text or the 80-column one.
fn at_width(
    cols: u16,
    wide: &'static [&'static str],
    narrow: &'static [&'static str],
) -> &'static [&'static str] {
    if cols == 120 {
        wide
    } else {
        narrow
    }
}

/// The rows of one proposal box with its two rules at this width.
fn box_with_rules(cols: u16, rows: &[&str]) -> Vec<String> {
    let rule = "─".repeat(usize::from(cols));
    std::iter::once(rule.clone())
        .chain(rows.iter().map(|row| row.to_string()))
        .chain(std::iter::once(rule))
        .collect()
}

/// The box rows of the ask-120 proposal, rules excepted, as its text writes them.
const ASK_120: &[&str] = &[
    " shop-helper asks                                                                                        Expires in 23h",
    " How should two codes on one cart combine?",
    "   1. Best code wins",
    "      Only the code that saves the customer most is applied.",
    "   2. Add them up",
    "      Every code counts once, on the full price.",
    "   3. Refuse the second",
    "      The cart keeps the first code and says why.",
    "   4. Something else",
];

/// The box rows of the ask-80 proposal, rules excepted, as its text writes them.
const ASK_80: &[&str] = &[
    " shop-helper asks                                                Expires in 23h",
    " How should two codes on one cart combine?",
    "   1. Best code wins     Only the code that saves the customer most is applied.",
    "   2. Add them up        Every code counts once, on the full price.",
    "   3. Refuse the second  The cart keeps the first code and says why.",
    "   4. Something else",
];

/// The box rows of the ask-send-120 proposal, rules excepted, as its text writes them.
const ASK_SEND_120: &[&str] = &[
    " shop-helper asks                                                                                        Expires in 23h",
    " How should two codes on one cart combine?",
    " ❯ 1. Best code wins",
    "      Only the code that saves the customer most is applied.",
    "      Enter to send   Esc to change",
];

/// The box rows of the ask-send-80 proposal, rules excepted, as its text writes them.
const ASK_SEND_80: &[&str] = &[
    " shop-helper asks                                                Expires in 23h",
    " How should two codes on one cart combine?",
    " ❯ 1. Best code wins",
    "      Only the code that saves the customer most is applied.",
    "      Enter to send   Esc to change",
];

/// The box rows of the ask-many-120 proposal, rules excepted, as its text writes them.
const ASK_MANY_120: &[&str] = &[
    " shop-helper asks 3 questions                                                                            Expires in 23h",
    " ←   ■ Question 1   □ Question 2   □ Question 3   Send  →",
    "",
    " Where should the discount show first?",
    "   1. Cart page",
    "      Under the item list.",
    "   2. Checkout",
    "      Above the total.",
    "   3. Receipt mail",
    "      As its own line.",
    "   4. Something else",
];

/// The box rows of the ask-many-80 proposal, rules excepted, as its text writes them.
const ASK_MANY_80: &[&str] = &[
    " shop-helper asks 3 questions                                    Expires in 23h",
    " ←   ■ Question 1   □ Question 2   □ Question 3   Send  →",
    "",
    " Where should the discount show first?",
    "   1. Cart page          Under the item list.",
    "   2. Checkout           Above the total.",
    "   3. Receipt mail       As its own line.",
    "   4. Something else",
];

/// The box rows of the ask-many-send-120 proposal, rules excepted, as its text writes them.
const ASK_MANY_SEND_120: &[&str] = &[
    " shop-helper asks 3 questions                                                                            Expires in 23h",
    " ←   ■ Question 1   ■ Question 2   ■ Question 3   ✓ Send  →",
    "",
    " How should two codes on one cart combine?",
    "   1. Best code wins",
    "      Only the code that saves the customer most is applied.",
    "",
    " Where should the discount show first?",
    "   2. Checkout",
    "      Above the total.",
    "",
    " Which line should the customer read?",
    "   1. Short",
    "      One line, no code.",
    "",
    "   Enter to send   Esc to change",
];

/// The box rows of the ask-many-send-80 proposal, rules excepted, as its text writes them.
const ASK_MANY_SEND_80: &[&str] = &[
    " shop-helper asks 3 questions                                    Expires in 23h",
    " ←   ■ Question 1   ■ Question 2   ■ Question 3   ✓ Send  →",
    "",
    " How should two codes on one cart combine?",
    "   1. Best code wins     Only the code that saves the customer most is applied.",
    " Where should the discount show first?",
    "   2. Checkout           Above the total.",
    " Which line should the customer read?",
    "   1. Short              One line, no code.",
    "",
    "   Enter to send   Esc to change",
];

/// The box rows of the approve-120 proposal, rules excepted, as its text writes them.
const APPROVE_120: &[&str] = &[
    " shop-helper wants to delete                                                                             Expires in 23h",
    " Delete the old build folders?",
    "",
    " rm -r dist/2025-*",
    " in its own copy, branch main",
    "",
    "   1. Yes",
    "   2. Yes, and don't ask again for this exact command until tomorrow 22:44",
    "   3. No, and tell shop-helper what to do instead",
];

/// The box rows of the approve-80 proposal, rules excepted, as its text writes them.
const APPROVE_80: &[&str] = &[
    " shop-helper wants to delete                                     Expires in 23h",
    " Delete the old build folders?",
    "",
    " rm -r dist/2025-*",
    " in its own copy, branch main",
    "",
    "   1. Yes",
    "   2. Yes, and don't ask again for this exact command until tomorrow 22:44",
    "   3. No, and tell shop-helper what to do instead",
];

/// The box rows of the approve-send-120 proposal, rules excepted, as its text writes them.
const APPROVE_SEND_120: &[&str] = &[
    " shop-helper wants to delete                                                                             Expires in 23h",
    " Delete the old build folders?",
    "",
    " rm -r dist/2025-*",
    " in its own copy, branch main",
    "",
    " ❯ 2. Yes, and don't ask again for this exact command until ‹ tomorrow 22:44 ›",
    "      Enter to send   ←/→ to change the end   Esc to change",
];

/// The box rows of the approve-send-80 proposal, rules excepted, as its text writes them.
const APPROVE_SEND_80: &[&str] = &[
    " shop-helper wants to delete                                     Expires in 23h",
    " Delete the old build folders?",
    "",
    " rm -r dist/2025-*",
    " in its own copy, branch main",
    "",
    " ❯ 2. Yes, and don't ask again for this exact command until ‹ tomorrow 22:44 ›",
    "      Enter to send   ←/→ to change the end   Esc to change",
];

/// The six proposal screens drawn by the app at 120 by 40 and 80 by 24, their box rows
/// compared row for row with the rows the proposal texts write.
#[test]
fn the_box_rows_match_the_six_proposal_screens() {
    for (cols, rows) in SIZES {
        let at = format!("{cols}x{rows}");
        // ask: one question with described replies, nothing chosen.
        let state = pic_page(cols, rows, pic_ask_fields());
        assert_eq!(
            box_rows(&state),
            box_with_rules(cols, at_width(cols, ASK_120, ASK_80)),
            "ask {at}"
        );
        // ask-send: the first reply chosen, the send line in place of the replies.
        let mut state = pic_page(cols, rows, pic_ask_fields());
        press(&mut state, Key::Char('1'));
        assert_eq!(
            box_rows(&state),
            box_with_rules(cols, at_width(cols, ASK_SEND_120, ASK_SEND_80)),
            "ask-send {at}"
        );
        // ask-many: the first question answered, the second tab shown, nothing chosen there.
        let mut state = pic_page(cols, rows, pic_many_fields());
        press(&mut state, Key::Char('1'));
        press(&mut state, Key::Tab);
        assert_eq!(
            box_rows(&state),
            box_with_rules(cols, at_width(cols, ASK_MANY_120, ASK_MANY_80)),
            "ask-many {at}"
        );
        // ask-many-send: every question answered, the Send screen standing over its list.
        let mut state = pic_page(cols, rows, pic_many_fields());
        press(&mut state, Key::Char('1'));
        press(&mut state, Key::Tab);
        press(&mut state, Key::Char('2'));
        press(&mut state, Key::Tab);
        press(&mut state, Key::Char('1'));
        press(&mut state, Key::Tab);
        assert!(
            state.card.as_ref().is_some_and(|card| card.on_review()),
            "ask-many-send {at}: the Send screen stands"
        );
        assert_eq!(
            box_rows(&state),
            box_with_rules(cols, at_width(cols, ASK_MANY_SEND_120, ASK_MANY_SEND_80)),
            "ask-many-send {at}"
        );
        // approve: the permission with nothing chosen.
        let state = pic_page(cols, rows, pic_approve_fields());
        assert_eq!(
            box_rows(&state),
            box_with_rules(cols, at_width(cols, APPROVE_120, APPROVE_80)),
            "approve {at}"
        );
        // approve-send: the standing yes chosen, its end in marks on the send line.
        let mut state = pic_page(cols, rows, pic_approve_fields());
        press(&mut state, Key::Char('2'));
        assert_eq!(
            box_rows(&state),
            box_with_rules(cols, at_width(cols, APPROVE_SEND_120, APPROVE_SEND_80)),
            "approve-send {at}"
        );
    }
}

// The screens above the box, the tabs at 80, the Send gate, a long command and the ask rows.

/// The six screens at 120 by 40 and 80 by 24: what stands above the box, the tool row of the
/// ask and the waiting line while the answer is waited on, and nothing chosen on a screen that
/// opens fresh. The box rows themselves are compared with the proposals in the test above.
#[test]
fn the_six_question_and_permission_screens_draw_at_both_sizes() {
    for (cols, rows) in SIZES {
        let at = format!("{cols}x{rows}");
        // The rows above the box: the tool row of the ask and the waiting line under it.
        let above = |state: &State, tool: &str| {
            let drawn = frame(state);
            let top = usize::from(question_rect(state).y);
            let text = drawn[..top].join("\n");
            assert!(
                text.contains(tool),
                "{at}: no tool row {tool:?} above the box: {text}"
            );
            assert!(
                text.contains("Waiting for your answer (asked 22:42)"),
                "{at}: no waiting line above the box: {text}"
            );
        };
        // Nothing is chosen on a screen that opens fresh: no mark on any row, no send line.
        let nothing_chosen = |state: &State| {
            let drawn = box_rows(state);
            assert!(
                drawn.iter().all(|row| !row.contains('❯')),
                "{at}: a row carries the chosen mark: {drawn:?}"
            );
            assert!(
                drawn.iter().all(|row| !row.contains("Enter to send")),
                "{at}: a send line stands on a fresh screen: {drawn:?}"
            );
        };
        // ask: one question, nothing chosen.
        let state = pic_page(cols, rows, pic_ask_fields());
        above(&state, "Ask 1 question");
        nothing_chosen(&state);
        // ask-send: the first reply chosen.
        let mut state = pic_page(cols, rows, pic_ask_fields());
        press(&mut state, Key::Char('1'));
        above(&state, "Ask 1 question");
        // ask-many: the first question answered, the second tab shown, nothing chosen there.
        let mut state = pic_page(cols, rows, pic_many_fields());
        press(&mut state, Key::Char('1'));
        press(&mut state, Key::Tab);
        above(&state, "Ask 3 questions");
        nothing_chosen(&state);
        // The tab row marks the answered question and the footer counts it.
        let drawn = frame(&state).join("\n");
        assert!(drawn.contains("■ Question 1"), "{at}: {drawn}");
        assert!(drawn.contains("□ Question 2"), "{at}: {drawn}");
        assert!(drawn.contains("1 of 3 answered"), "{at}: {drawn}");
        // ask-many-send: every question answered, the Send screen standing over its list.
        let mut state = pic_page(cols, rows, pic_many_fields());
        press(&mut state, Key::Char('1'));
        press(&mut state, Key::Tab);
        press(&mut state, Key::Char('2'));
        press(&mut state, Key::Tab);
        press(&mut state, Key::Char('1'));
        press(&mut state, Key::Tab);
        above(&state, "Ask 3 questions");
        // approve: the permission with nothing chosen.
        let state = pic_page(cols, rows, pic_approve_fields());
        above(&state, "Ask permission to delete");
        nothing_chosen(&state);
        // approve-send: the standing yes chosen.
        let mut state = pic_page(cols, rows, pic_approve_fields());
        press(&mut state, Key::Char('2'));
        above(&state, "Ask permission to delete");
    }
}

/// Five to eight questions at 80 columns: the tab row names Question 1 to Question N and Send
/// rather than the questions' words, the shown tab stays in view as the row scrolls around it,
/// and Send opens once every required question holds an answer.
#[test]
fn the_question_tabs_name_questions_and_send_and_scroll_at_80() {
    for count in 5..=8usize {
        let questions: Vec<Value> = (1..=count)
            .map(|n| {
                json!({
                    "id": format!("q{n}"),
                    "text": format!("Question number {n} about the build folders and the old notes?"),
                    "required": true,
                    "options": [
                        {"label": format!("choice {n}a"), "description": null},
                        {"label": format!("choice {n}b"), "description": null}
                    ],
                    "asks": "answer",
                    "facts": {"asks": "answer", "yesNo": false}
                })
            })
            .collect();
        let fields = json!({
            "asks": "answer",
            "asked": "Question number 1 about the build folders and the old notes?",
            "question": "Question number 1 about the build folders and the old notes?",
            "options": ["choice 1a", "choice 1b"],
            "questions": questions,
        });
        let at = format!("{count} questions at 80x24");
        let mut state = page(80, 24, fields);
        assert!(
            question_screen_open(&state),
            "{at}: the batch stands as a screen"
        );
        // The tab row names the questions by their number, not by their words.
        let drawn = frame(&state).join("\n");
        let tab_row = drawn
            .lines()
            .find(|line| line.contains("Question 1"))
            .expect("the tab row draws");
        assert!(
            !tab_row.contains("Question number"),
            "{at}: a tab carries question words: {tab_row}"
        );
        // Walk to the last question, answering each on the way.
        for _ in 1..count {
            press(&mut state, Key::Char('1'));
            press(&mut state, Key::Tab);
        }
        let card = state.card.as_ref().expect("the card is open");
        assert_eq!(card.tab(), count - 1, "{at}");
        // The shown tab stays in view, with an arrow at each cut end and the first tab cut away.
        let drawn = frame(&state).join("\n");
        let tab_row = drawn
            .lines()
            .find(|line| line.contains(&format!("Question {count}")) && line.contains("Send"))
            .expect("the shown tab draws");
        assert!(
            tab_row.contains('←') && tab_row.contains('→'),
            "{at}: no cut mark: {tab_row}"
        );
        assert!(
            !tab_row.contains("Question 1 "),
            "{at}: the first tab still stands: {tab_row}"
        );
        // The last answer opens Send, and the footer says so before Tab goes there.
        press(&mut state, Key::Char('1'));
        let drawn = frame(&state).join("\n");
        assert!(
            drawn.contains("Tab for the Send screen") || drawn.contains("Tab to send"),
            "{at}: the footer does not offer Send: {drawn}"
        );
        press(&mut state, Key::Tab);
        assert!(
            state.card.as_ref().is_some_and(|card| card.on_review()),
            "{at}: Tab did not reach the Send screen"
        );
        let drawn = frame(&state).join("\n");
        assert!(
            drawn.contains("✓ Send"),
            "{at}: no done mark on Send: {drawn}"
        );
    }
}

/// A batch of one required and one optional question: Send stays shut while the required one is
/// open, and opens once it has an answer, sending an empty entry for the optional one left open.
#[test]
fn the_send_tab_waits_for_every_required_answer() {
    for (cols, rows) in SIZES {
        let at = format!("{cols}x{rows}");
        let mut state = page(cols, rows, required_and_optional_fields());
        // Nothing answered: Tab walks to the optional question and wraps back, Send stays shut.
        press(&mut state, Key::Tab);
        press(&mut state, Key::Tab);
        let card = state.card.as_ref().expect("the card is open");
        assert!(
            !card.on_review(),
            "{at}: Send opened with the required question open"
        );
        assert_eq!(card.tab(), 0, "{at}: Tab did not wrap to Question 1");
        assert_eq!(
            card.unanswered_required(),
            ["q1"],
            "{at}: the optional question is counted as required"
        );
        // Answer the required question only: Send opens with the optional one left open.
        press(&mut state, Key::Char('1'));
        press(&mut state, Key::Tab);
        press(&mut state, Key::Tab);
        let card = state.card.as_ref().expect("the card is open");
        assert!(
            card.on_review(),
            "{at}: Send stayed shut with every required question answered"
        );
        let drawn = frame(&state).join("\n");
        // The optional question left open is listed as such.
        for fact in [
            "Which channel should hold the notes?",
            "1. email",
            "Which day should the note go out?",
            "Not answered yet",
            "Enter to send",
        ] {
            assert!(drawn.contains(fact), "{at}: no row draws {fact:?}: {drawn}");
        }
        // One Enter sends the whole set once, with an empty entry for the optional question.
        let effects = press(&mut state, Key::Enter);
        assert_eq!(
            sends(&effects),
            vec![("q1: email\nq2: ".to_string(), None)],
            "{at}: {effects:?}"
        );
        assert!(
            sends(&press(&mut state, Key::Enter)).is_empty(),
            "{at}: a second Enter sent again"
        );
    }
}

/// The fields of a batch with one required question and one optional one.
fn required_and_optional_fields() -> Value {
    json!({
        "asks": "answer",
        "asked": "Which channel should hold the notes?",
        "question": "Which channel should hold the notes?",
        "options": ["email", "chat"],
        "questions": [
            {
                "id": "q1", "text": "Which channel should hold the notes?", "required": true,
                "options": [
                    {"label": "email", "description": "One message a day, easy to search later."},
                    {"label": "chat", "description": "Everyone sees it at once."}
                ],
                "asks": "answer",
                "facts": {"asks": "answer", "asked": "Which channel should hold the notes?", "yesNo": false}
            },
            {
                "id": "q2", "text": "Which day should the note go out?", "required": false,
                "options": [
                    {"label": "Friday", "description": null},
                    {"label": "Monday", "description": null}
                ],
                "asks": "answer",
                "facts": {"asks": "answer", "asked": "Which day should the note go out?", "yesNo": false}
            }
        ]
    })
}

/// A delete permission whose command is far taller than its room: the whole command pages with
/// Enter, and the place and the expiry stand on every frame while it pages. A yes goes only
/// once the last row has stood.
#[test]
fn a_permission_keeps_its_command_place_and_expiry_at_80() {
    for (cols, rows) in SIZES {
        let at = format!("{cols}x{rows}");
        let command = (1..=80)
            .map(|n| format!("rm -r dist/2025-{n:02}*"))
            .collect::<Vec<_>>()
            .join("\n");
        let mut state = screen(
            cols,
            rows,
            over(permission(), json!({ "args": { "command": command } })),
        );
        assert!(
            question_screen_open(&state),
            "{at}: the permission stands as a screen"
        );
        card_drawn(&mut state);
        // Nothing is chosen on the open screen, and a yes waits for the whole command.
        press(&mut state, Key::Char('1'));
        assert_eq!(
            state.card.as_ref().map(|card| card.chosen()),
            Some(None),
            "{at}: a yes was chosen before the command was read"
        );
        // The waiting line stands above the screen while it waits. At 80 by 24 the kept
        // transcript rows also hold the tool row; at 120 by 40 a command taller than the
        // screen leaves two rows above it and cuts the tool row, which is reported.
        let drawn = frame(&state);
        let text = drawn[..usize::from(question_rect(&state).y)].join("\n");
        assert!(
            text.contains("Waiting for your answer (asked 21:12)"),
            "{at}: {text}"
        );
        if cols == 80 {
            assert!(text.contains("Ask permission to delete"), "{at}: {text}");
        }
        // Page through the command: every line stands on some frame, the place and the expiry
        // stand on every frame, and Enter reads on.
        let mut seen = [false; 80];
        for _ in 0..128 {
            let drawn = frame(&state);
            for (n, seen) in seen.iter_mut().enumerate() {
                *seen |= drawn
                    .iter()
                    .any(|row| row.contains(&format!("2025-{:02}*", n + 1)));
            }
            for fact in ["~/code/shop", "Expires in 4h"] {
                assert!(
                    drawn.iter().any(|row| row.contains(fact)),
                    "{at}: no row draws {fact:?} while the command pages: {drawn:#?}"
                );
            }
            if state
                .card
                .as_ref()
                .is_some_and(|card| card.unread().is_none())
            {
                break;
            }
            assert!(
                drawn.iter().any(|row| row.contains("Enter Read on")),
                "{at}: no row names the key that reads on: {drawn:#?}"
            );
            assert!(
                sends(&press(&mut state, Key::Enter)).is_empty(),
                "{at}: reading sent"
            );
        }
        assert_eq!(
            seen, [true; 80],
            "{at}: a line of the command never stood on a frame"
        );
        assert!(
            state
                .card
                .as_ref()
                .is_some_and(|card| card.unread().is_none()),
            "{at}: paging never read it all"
        );
        // Read to its end, the yes can be chosen and sent once.
        press(&mut state, Key::Char('1'));
        assert_eq!(
            state.card.as_ref().map(|card| card.chosen()),
            Some(Some(Answer::Yes)),
            "{at}: the read command took no yes"
        );
        let effects = press(&mut state, Key::Enter);
        assert_eq!(
            sends(&effects),
            vec![("approve".to_string(), Some(Scope::Once))],
            "{at}: {effects:?}"
        );
    }
}

/// A conversation page of `hello` at 80 by 24 with these inbox rows and no card open, so the
/// transcript draws alone.
fn talk_page(rows: Vec<Value>) -> State {
    let mut state = State {
        size: Size { cols: 80, rows: 24 },
        now: NOW,
        zone: Zone::Pane,
        local_offset: |_| 0,
        next_poll_at: i64::MAX,
        ..State::default()
    };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state.chat.last_ok_at = Some(NOW);
    state.inbox.last_ok_at = Some(NOW);
    state.inbox.generation = 1;
    state.inbox.rows = rows
        .into_iter()
        .map(|row| serde_json::from_value(row).expect("the question parses"))
        .collect();
    state.status.rows.rows = vec![StatusRow {
        kind: "bot".to_string(),
        bot_id: "hello".to_string(),
        ..StatusRow::default()
    }];
    state
}

/// One question of `hello` in the inbox, in the state named.
fn talk_row(state: &str) -> Value {
    json!({
        "id": ASKED,
        "botId": "hello",
        "state": state,
        "at": "2026-11-25T21:12:04.000Z",
        "expiresAt": "2026-11-26T01:14:04.000Z",
        "masked": false,
        "question": "Delete last year's build folders?",
        "asks": "answer",
        "asked": "Delete last year's build folders?",
        "options": ["keep them", "delete them"]
    })
}

/// The tool row of an ask and its waiting line follow the answer and the expiry: while the
/// question waits, the tool row and the yellow waiting line stand; once it is answered or
/// withdrawn, only the plain tool row and the outcome rows stand.
#[test]
fn the_tool_row_and_waiting_line_follow_the_answer_and_expiry() {
    let look = Look::new(&SHEET, Tier::Rgb, false, false);
    let needs = look
        .role(|roles| roles.mark_needs_you)
        .fg
        .expect("the needs-you ink has a colour");
    // While the question waits: the tool row, and the waiting line in the needs-you ink.
    let state = talk_page(vec![talk_row("open")]);
    let (drawn, buffer, _) = frame_full(&state);
    let text = drawn.join("\n");
    assert!(text.contains("Ask 1 question"), "{text}");
    assert!(
        text.contains("Waiting for your answer (asked 21:12)"),
        "{text}"
    );
    assert_eq!(
        ink_cell(&drawn, &buffer, "Waiting for your answer").fg,
        needs,
        "the waiting line does not carry the needs-you ink"
    );
    let y = drawn
        .iter()
        .position(|row| row.contains("Ask 1 question"))
        .expect("the tool row draws");
    assert!(
        (0..80).any(|x| buffer[(x, y as u16)].fg == needs),
        "the waiting tool row carries no needs-you mark: {drawn:#?}"
    );
    // Answered: the waiting line goes, the plain tool row and the answer rows stay.
    let mut row = talk_row("answered");
    row["answer"] = json!({
        "text": "delete them",
        "answeredAt": "2026-11-25T21:13:30.000Z",
        "by": "you"
    });
    let state = talk_page(vec![row]);
    let (drawn, buffer, _) = frame_full(&state);
    let text = drawn.join("\n");
    assert!(text.contains("Ask 1 question"), "{text}");
    assert!(
        !text.contains("Waiting for your answer"),
        "the waiting line still stands after the answer: {text}"
    );
    assert!(
        text.contains("Delete last year's build folders?"),
        "the outcome rows are gone: {text}"
    );
    let y = drawn
        .iter()
        .position(|row| row.contains("Ask 1 question"))
        .expect("the tool row draws");
    assert!(
        (0..80).all(|x| buffer[(x, y as u16)].fg != needs),
        "the settled tool row still carries the needs-you ink: {drawn:#?}"
    );
    // Withdrawn: the waiting line goes, the plain tool row and the group line stay.
    let mut state = talk_page(Vec::new());
    state.timelines.generation += 1;
    let generation = state.timelines.generation;
    let payload: bots_tui::model::TimelinePayload = serde_json::from_value(json!({
        "version": 1,
        "botId": "hello",
        "transcript": "ok",
        "runs": "ok",
        "items": "ok",
        "truncated": false,
        "entries": [{
            "kind": "item",
            "id": ASKED,
            "at": "2026-11-25T21:12:04.000Z",
            "itemKind": null,
            "question": "Delete last year's build folders?",
            "state": "withdrawn",
            "options": null,
            "expiresAt": "2026-11-26T01:14:04.000Z",
            "answer": null,
            "grants": null
        }]
    }))
    .expect("the payload parses");
    update(
        &mut state,
        Msg::Shown {
            bot: BotId("hello".to_string()),
            generation,
            outcome: Ok(Read {
                payload: Payload::Timeline(payload),
                warning: None,
            }),
        },
    );
    let (drawn, buffer, _) = frame_full(&state);
    let text = drawn.join("\n");
    assert!(text.contains("Ask 1 question"), "{text}");
    assert!(
        !text.contains("Waiting for your answer"),
        "the waiting line still stands after the withdrawal: {text}"
    );
    assert!(
        text.contains("1 withdrawn question"),
        "the outcome line is gone: {text}"
    );
    let y = drawn
        .iter()
        .position(|row| row.contains("Ask 1 question"))
        .expect("the tool row draws");
    assert!(
        (0..80).all(|x| buffer[(x, y as u16)].fg != needs),
        "the settled tool row still carries the needs-you ink: {drawn:#?}"
    );
}
