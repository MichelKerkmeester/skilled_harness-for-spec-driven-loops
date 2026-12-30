// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Size Tests
// ───────────────────────────────────────────────────────────────────

//! A long question answered in every window it must fit, and an `Enter` that comes before the
//! frame of a new window size.

mod common;

use std::time::{Duration, Instant};

use ratatui::backend::TestBackend;
use ratatui::Terminal;
use serde_json::{json, Value};

use bots_tui::app::App;
use bots_tui::ids::Surface;
use bots_tui::keys::Key;
use bots_tui::layout::chat::card_drawn;
use bots_tui::model::{parse_utc, InboxItem};
use bots_tui::screens::buttons::buttons;
use bots_tui::state::card::{Answer, Card};
use bots_tui::state::{AnswerCall, Button, Effect, Msg, Payload, Read, Scope, State};
use bots_tui::update::update;
use bots_tui::Options;

use common::fixture::{fixture, Fixture};
use common::live::{press, rows_of};

/// The windows a long question must be answerable in: a phone, half a screen and a low strip.
const SIZES: [(u16, u16); 8] = [
    (24, 24),
    (32, 24),
    (40, 24),
    (50, 24),
    (59, 24),
    (60, 24),
    (40, 12),
    (80, 12),
];

/// Window changes that turn the card from a box into the whole window, wrap it anew and take rows.
const RESIZES: [((u16, u16), (u16, u16)); 4] = [
    ((80, 24), (24, 24)),
    ((24, 24), (80, 12)),
    ((40, 24), (40, 12)),
    ((40, 12), (80, 24)),
];

/// The question every case answers.
const ASKED: &str = "20261125T211204Z-7c1e9a40";

/// A question of 260 characters.
const QUESTION: &str = "The live view plan covers one screen, but the review found that small \
    windows and narrow boards break the same way. Should this run widen the scope of the plan to \
    fix both, or keep the plan as written and hand the small windows to a new plan that starts \
    later?";

const OPTIONS: [&str; 3] = [
    "Widen the scope of the plan and keep building",
    "Split it into a new plan",
    "Stop the run",
];

const WORDS: &str = "widen it, but keep the phone sizes";

/// The end of the words. The narrowest window keeps two rows for them, the ones at the caret.
const WORDS_END: &str = "keep the phone sizes";

/// How many files the long command names, more than any window here holds.
const FILES: usize = 26;

/// How long a call of the fake CLI may take.
const SETTLE: Duration = Duration::from_secs(10);

// ───────────────────────────────────────────────────────────────────
// 1. HELPERS
// ───────────────────────────────────────────────────────────────────

/// One open question of `hello` as the runtime sends it, with these fields put over it.
fn item(fields: Value) -> InboxItem {
    let mut row = json!({
        "id": ASKED,
        "botId": "hello",
        "kind": null,
        "state": "open",
        "at": "2026-11-25T21:12:04.000Z",
        "options": null,
        "expiresAt": "2026-11-26T01:14:04.000Z",
        "answer": null,
    });
    for (key, value) in fields.as_object().expect("the fields are an object") {
        row[key] = value.clone();
    }
    serde_json::from_value(row).expect("the question parses")
}

/// The long question with its three answers.
fn question() -> InboxItem {
    assert_eq!(QUESTION.chars().count(), 260);
    item(json!({
        "asks": "answer", "question": QUESTION, "asked": QUESTION, "options": OPTIONS,
    }))
}

/// A command that is longer than every window, so a yes has text to wait for.
fn command() -> InboxItem {
    let lines: Vec<String> = (1..=FILES).map(|n| format!("rm part-{n:02}")).collect();
    item(json!({
        "asks": "approval",
        "question": "Delete the old parts?",
        "asked": "Delete the old parts?",
        "args": { "command": lines.join("\n") },
        "masked": false,
        "commandKinds": ["delete"],
        "kindShown": "delete",
        "where": { "kind": "checkout", "path": "~/code/shop", "branch": null },
    }))
}

/// Opens one question in a window of this size, drawn, with the read of its run landed.
fn open(app: &mut App<'_, TestBackend>, (cols, rows): (u16, u16), item: InboxItem) {
    // The title would go into the report of the test run.
    app.set_out(Box::new(std::io::sink()));
    app.state.start_on_chat = false;
    app.state.local_offset = |_| 0;
    app.handle(Msg::Resize { cols, rows });
    let now = parse_utc("2026-11-25T21:14:04.000Z").expect("the fixed clock parses");
    app.handle(Msg::Tick { now });
    assert!(app.settle(SETTLE), "the first reads land");
    let generation = app.state.inbox.generation;
    app.handle(Msg::Fetched {
        surface: Surface::Inbox,
        generation,
        outcome: Ok(Read {
            payload: Payload::Inbox(vec![item]),
            warning: None,
        }),
    });
    app.handle(Msg::Key(Key::Ctrl('n')));
    // A yes waits for what the run changed, and settling does not wait for that read.
    while (card(&app.state).change_row()).is_some_and(|row| row.starts_with("Reading")) {
        assert!(app.pump(SETTLE), "the change lands");
    }
    app.draw();
}

/// The state of one open question without the loop around it, so a test sees each effect and
/// decides itself when a frame is drawn.
fn open_state(name: &str, size: (u16, u16), item: InboxItem) -> State {
    let fx = fixture(name, "ok");
    let mut terminal = terminal(size);
    let mut app = App::new(&mut terminal, fx.program.clone(), Options::default());
    open(&mut app, size, item);
    std::mem::take(&mut app.state)
}

fn terminal((cols, rows): (u16, u16)) -> Terminal<TestBackend> {
    Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens")
}

fn card(state: &State) -> &Card {
    state.card.as_ref().expect("a card is open")
}

/// Presses one key and draws the frame after it, as the loop does for a key typed by hand.
fn tap(app: &mut App<'_, TestBackend>, key: Key) {
    assert_eq!(app.handle(Msg::Key(key)), None);
    app.draw();
}

/// Draws a frame, counts it as seen and returns its rows.
fn show(state: &mut State) -> Vec<String> {
    let rows = rows_of(state);
    card_drawn(state);
    rows
}

/// The screen as one text without the space and the edges a wrap puts between two words.
fn joined(rows: &[String]) -> String {
    rows.iter()
        .flat_map(|row| row.chars())
        .filter(|c| !c.is_whitespace() && *c != '│')
        .collect()
}

/// Asserts that the screen holds the whole of `text`, wrapped or not.
fn assert_holds(rows: &[String], text: &str, at: &str) {
    let whole = joined(rows).contains(&joined(&[text.to_string()]));
    assert!(whole, "{at}: {text:?} is off the screen: {rows:#?}");
}

fn resize(state: &mut State, (cols, rows): (u16, u16)) {
    let effects = bots_tui::update::update(state, Msg::Resize { cols, rows });
    assert_eq!(sent(&effects), None, "a resize sends nothing");
}

/// The answer among the effects.
fn sent(effects: &[Effect]) -> Option<&AnswerCall> {
    effects.iter().find_map(|effect| match effect {
        Effect::SendAnswer(call) => Some(call),
        _ => None,
    })
}

/// The answers the fake CLI was called with.
fn answers(fx: &Fixture) -> Vec<String> {
    let mut calls = fx.logged();
    calls.retain(|line| line.starts_with("answer"));
    calls
}

/// The one call an answer makes, with its options and its text.
fn call(fx: &Fixture, options: &str, text: &str) -> Vec<String> {
    let repo = fx.dir.display();
    vec![format!("answer {options} --repo {repo} -- {ASKED} {text}")]
}

/// Notes which files of the long command stand on this screen.
fn note_files(seen: &mut [bool; FILES], rows: &[String]) {
    let text = joined(rows);
    for (at, seen) in seen.iter_mut().enumerate() {
        *seen |= text.contains(&format!("part-{:02}", at + 1));
    }
}

/// Reads on until nothing is unread, a frame after each key, and asserts that every file stood on
/// some screen before that. It scrolls with the arrow and presses `Enter` where the arrow finds no
/// more rows, because the file names under a command open with that key.
fn read_to_the_last_row(state: &mut State, seen: &mut [bool; FILES], at: &str) {
    let mut before = Vec::new();
    for _ in 0..200 {
        let rows = show(state);
        note_files(seen, &rows);
        if card(state).unread().is_none() {
            assert_eq!(*seen, [true; FILES], "{at}: a file was never on the screen");
            return;
        }
        let key = if rows == before {
            Key::Enter
        } else {
            Key::Down
        };
        before = rows;
        assert_eq!(sent(&press(state, key)), None, "{at}: reading sent");
    }
    panic!("{at}: the command never came to its end: {before:#?}");
}

// ───────────────────────────────────────────────────────────────────
// 2. EVERY SIZE
// ───────────────────────────────────────────────────────────────────

/// In each window a picked answer, typed words and a yes each reach the CLI once and unchanged.
#[test]
fn every_size_sends_the_answer_that_was_given() {
    for size in SIZES {
        let at = format!("{}x{}", size.0, size.1);

        let fx = fixture(&format!("sizes-picked-{at}"), "ok");
        let mut window = terminal(size);
        let mut app = App::new(&mut window, fx.program.clone(), Options::default());
        open(&mut app, size, question());
        tap(&mut app, Key::Char('2'));
        assert_holds(&rows_of(&app.state), OPTIONS[1], &at);
        assert_eq!(answers(&fx), Vec::<String>::new(), "{at}: a pick sent");
        tap(&mut app, Key::Enter);
        assert!(app.settle(SETTLE), "{at}: the answer lands");
        assert_eq!(
            answers(&fx),
            call(&fx, "--hold 10", OPTIONS[1]),
            "{at}: picked"
        );
        drop(app);

        let fx = fixture(&format!("sizes-typed-{at}"), "ok");
        let mut app = App::new(&mut window, fx.program.clone(), Options::default());
        open(&mut app, size, question());
        for c in WORDS.chars() {
            tap(&mut app, Key::Char(c));
        }
        assert_holds(&rows_of(&app.state), WORDS_END, &at);
        tap(&mut app, Key::Enter);
        assert!(
            answers(&fx).is_empty(),
            "{at}: the first Enter on own words sent"
        );
        tap(&mut app, Key::Enter);
        assert!(app.settle(SETTLE), "{at}: the answer lands");
        assert_eq!(answers(&fx), call(&fx, "--hold 10", WORDS), "{at}: typed");
        drop(app);

        let fx = fixture(&format!("sizes-yes-{at}"), "ok");
        let mut app = App::new(&mut window, fx.program.clone(), Options::default());
        open(&mut app, size, command());
        tap(&mut app, Key::Char('1'));
        assert_eq!(card(&app.state).chosen(), None, "{at}: an unread yes");
        read_to_the_last_row(&mut app.state, &mut [false; FILES], &at);
        app.draw();
        tap(&mut app, Key::Char('1'));
        assert_eq!(card(&app.state).chosen(), Some(Answer::Yes), "{at}");
        tap(&mut app, Key::Enter);
        assert!(app.settle(SETTLE), "{at}: the answer lands");
        assert_eq!(
            answers(&fx),
            call(&fx, "--scope once --hold 10", "approve"),
            "{at}: yes"
        );
    }
}

/// Where the card has no row for a `Send` of its own, the words of the footer send as a button, so
/// two clicks answer in every window. Half a screen has the row and a low strip has not.
#[test]
fn every_size_sends_with_two_clicks() {
    let mut rows_of_their_own = 0;
    for size in SIZES.into_iter().chain([(46, 24), (46, 12), (46, 60)]) {
        let at = format!("{}x{}", size.0, size.1);
        let mut state = open_state(&format!("sizes-click-{at}"), size, question());
        state.mouse = true;
        show(&mut state);
        let mut click = |is: &dyn Fn(&Button) -> bool| {
            let all = buttons(&state);
            let (_, cells) = all.iter().find(|(button, _)| is(button))?;
            let (column, row) = (cells.x, cells.y);
            let mut effects = update(&mut state, Msg::Press { column, row });
            effects.extend(update(&mut state, Msg::Release { column, row }));
            show(&mut state);
            Some(effects)
        };
        let first = click(&|button| matches!(button, Button::Answer(_, 2)));
        let first = first.unwrap_or_else(|| panic!("{at}: no button for the answer"));
        assert_eq!(sent(&first), None, "{at}: one click sent");
        let second = match click(&|button| matches!(button, Button::Send(_))) {
            Some(effects) => {
                rows_of_their_own += 1;
                effects
            }
            None => click(&|button| matches!(button, Button::Footer(Key::Enter, _)))
                .unwrap_or_else(|| panic!("{at}: nothing sends")),
        };
        let text = sent(&second).map(|call| call.text.as_str());
        assert_eq!(text, Some(OPTIONS[1]), "{at}");
    }
    assert!(
        (1..11).contains(&rows_of_their_own),
        "both ways to send are seen: {rows_of_their_own}"
    );
}

/// The footer names `Enter` as the key that reads on, so that key alone has to reach the end, also
/// where one row is left for the command and no row for the mark that more follows.
#[test]
fn enter_alone_reads_a_long_command_to_its_end() {
    for size in SIZES {
        let at = format!("{}x{}", size.0, size.1);
        let mut state = open_state(&format!("sizes-enter-{at}"), size, command());
        for _ in 0..100 {
            show(&mut state);
            if card(&state).unread().is_none() {
                break;
            }
            assert_eq!(sent(&press(&mut state, Key::Enter)), None, "{at}: sent");
        }
        assert_eq!(card(&state).unread(), None, "{at}: Enter never got there");
    }
}

/// A held Enter on a highlight chooses the highlighted answer and sends nothing; the send waits
/// until an Enter comes after the send line has stood.
#[test]
fn a_held_enter_on_a_highlight_sends_nothing() {
    let fx = fixture("held-enter-highlight", "ok");
    let mut window = terminal((80, 24));
    let mut app = App::new(&mut window, fx.program.clone(), Options::default());
    open(&mut app, (80, 24), question());
    app.handle(Msg::Key(Key::Down));
    app.draw();
    assert_eq!(card(&app.state).chosen_number(), None);
    assert_eq!(card(&app.state).highlighted_number(), Some(1));
    app.feed(Msg::Key(Key::Enter), Instant::now());
    app.draw();
    assert_eq!(card(&app.state).chosen_number(), Some(1));
    for _ in 0..4 {
        app.feed(Msg::Key(Key::Enter), Instant::now());
        app.draw();
    }
    assert!(app.settle(SETTLE), "the screen settles");
    assert_eq!(answers(&fx), Vec::<String>::new(), "a held Enter sent");
    assert!(
        !card(&app.state).is_closed(),
        "the card still takes an answer"
    );
}

/// A reply with an address wider than its row breaks inside the address, and a reply that stands
/// whole on the screen can be sent.
#[test]
fn a_reply_with_a_long_address_is_sent_in_a_narrow_window() {
    let reply = "Use https://github.com/acme/shop/blob/main/docs/\
        v4.2_release_checklist_for_operators.md";
    for size in SIZES {
        let at = format!("{}x{}", size.0, size.1);
        let asked = item(json!({
            "asks": "answer", "question": "Which list?", "asked": "Which list?",
            "options": [reply, "Stop the run"],
        }));
        let mut state = open_state(&format!("sizes-address-{at}"), size, asked);
        press(&mut state, Key::Char('1'));
        assert_holds(&show(&mut state), reply, &at);
        let effects = press(&mut state, Key::Enter);
        let text = sent(&effects).map(|call| call.text.as_str());
        assert_eq!(text, Some(reply), "{at}");
    }
}

// ───────────────────────────────────────────────────────────────────
// 3. ENTER BEFORE THE NEXT FRAME
// ───────────────────────────────────────────────────────────────────

/// An `Enter` between a resize and its frame sends nothing that no frame showed. What is held back
/// goes out whole once it was drawn.
#[test]
fn enter_between_a_resize_and_its_frame_sends_nothing_unseen() {
    for (from, to) in RESIZES {
        let at = format!("{from:?} to {to:?}");
        let name = |case: &str| format!("resize-{case}-{}x{}-{}x{}", from.0, from.1, to.0, to.1);

        // The choice came after the last frame, so nobody saw it chosen.
        let mut state = open_state(&name("picked"), from, question());
        press(&mut state, Key::Char('2'));
        resize(&mut state, to);
        assert_eq!(sent(&press(&mut state, Key::Enter)), None, "{at}: picked");
        assert_holds(&show(&mut state), OPTIONS[1], &at);
        let effects = press(&mut state, Key::Enter);
        let text = sent(&effects).map(|call| call.text.as_str());
        assert_eq!(text, Some(OPTIONS[1]), "{at}: picked and drawn");

        // All words but the last letter were drawn. Neither they nor the whole may leave.
        let mut state = open_state(&name("typed"), from, question());
        let (drawn, last) = WORDS.split_at(WORDS.len() - 1);
        for c in drawn.chars() {
            press(&mut state, Key::Char(c));
            show(&mut state);
        }
        last.chars().for_each(|c| {
            press(&mut state, Key::Char(c));
        });
        resize(&mut state, to);
        assert_eq!(sent(&press(&mut state, Key::Enter)), None, "{at}: typed");
        assert_holds(&show(&mut state), WORDS_END, &at);
        assert_eq!(
            sent(&press(&mut state, Key::Enter)),
            None,
            "{at}: typed confirmed"
        );
        show(&mut state);
        let effects = press(&mut state, Key::Enter);
        let text = sent(&effects).map(|call| call.text.as_str());
        assert_eq!(text, Some(WORDS), "{at}: typed and drawn");

        // A choice that was on the screen leaves once the new size was drawn, and only that one.
        let mut state = open_state(&name("seen"), from, question());
        press(&mut state, Key::Char('2'));
        assert_holds(&show(&mut state), OPTIONS[1], &at);
        resize(&mut state, to);
        assert_eq!(sent(&press(&mut state, Key::Enter)), None, "{at}: undrawn");
        show(&mut state);
        let effects = press(&mut state, Key::Enter);
        let text = sent(&effects).map(|call| call.text.as_str());
        assert_eq!(text, Some(OPTIONS[1]), "{at}: seen before the resize");

        // Half a command was read. No key before the frame counts its other half as read, and the
        // yes opens only after every file stood on some screen.
        let mut state = open_state(&name("yes"), from, command());
        let mut seen = [false; FILES];
        note_files(&mut seen, &show(&mut state));
        press(&mut state, Key::Enter);
        note_files(&mut seen, &show(&mut state));
        assert!(seen.contains(&false), "{at}: the command must be half read");
        resize(&mut state, to);
        for key in [Key::Enter, Key::Char('1'), Key::Enter, Key::Enter] {
            assert_eq!(sent(&press(&mut state, key)), None, "{at}: half read");
        }
        assert_eq!(card(&state).chosen(), None, "{at}: an unread yes");
        read_to_the_last_row(&mut state, &mut seen, &at);
        press(&mut state, Key::Char('1'));
        show(&mut state);
        let effects = press(&mut state, Key::Enter);
        let call = sent(&effects).expect("the read command takes a yes");
        assert_eq!(
            (call.text.as_str(), call.scope),
            ("approve", Some(Scope::Once)),
            "{at}: read and drawn"
        );
    }
}

/// A long permission at 80 by 24 keeps its command, its place and its expiry on every frame
/// while the command pages, and a yes goes only once the last row has stood.
#[test]
fn a_long_permission_keeps_command_place_and_expiry_at_eighty() {
    let mut state = open_state("sizes-long-permission-eighty", (80, 24), command());
    // Nothing is chosen on the open screen, and a yes waits for the whole command.
    press(&mut state, Key::Char('1'));
    assert_eq!(card(&state).chosen(), None, "an unread yes");
    // Page through the command: every file stands on some frame, and the place and the expiry
    // stand on every frame.
    let mut seen = [false; FILES];
    for _ in 0..200 {
        let rows = show(&mut state);
        note_files(&mut seen, &rows);
        assert_holds(&rows, "~/code/shop", "80x24");
        assert_holds(&rows, "Expires in 4h", "80x24");
        if card(&state).unread().is_none() {
            break;
        }
        assert_eq!(sent(&press(&mut state, Key::Enter)), None, "reading sent");
    }
    assert_eq!(seen, [true; FILES], "a file was never on the screen");
    assert_eq!(card(&state).unread(), None, "Enter never got there");
    // Read to its end and drawn, the yes can be chosen and sent once.
    press(&mut state, Key::Char('1'));
    show(&mut state);
    assert_eq!(
        card(&state).chosen(),
        Some(Answer::Yes),
        "the read command took no yes"
    );
    let effects = press(&mut state, Key::Enter);
    let call = sent(&effects).expect("the read command takes a yes");
    assert_eq!(
        (call.text.as_str(), call.scope),
        ("approve", Some(Scope::Once)),
        "the yes sends once"
    );
}
