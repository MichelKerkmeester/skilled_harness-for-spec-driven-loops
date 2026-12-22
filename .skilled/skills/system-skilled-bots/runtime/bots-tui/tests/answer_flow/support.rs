// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Flow Test Support
// ───────────────────────────────────────────────────────────────────

//! The shared flow every answer-flow test runs, and the helpers that read its argv log and draw its frame.

// Not every test group calls every helper, so the unused ones are allowed.
#![allow(dead_code)]

use std::time::Duration;

use ratatui::backend::TestBackend;
use ratatui::Terminal;

use super::common::fixture::{fixture, Fixture};
use super::common::frames;
use bots_tui::app::App;
use bots_tui::ids::{ItemId, Surface};
use bots_tui::keys::Key;
use bots_tui::model::{InboxItem, ItemState, Message, Role, Transcript};
use bots_tui::screens;
use bots_tui::state::{Msg, Payload, Phase, Read};
use bots_tui::Options;

/// The instant every fixture payload is written against, 2026-11-25T21:14:04Z.
pub const NOW_MS: i64 = 1_795_641_244_000;

/// The open item with no options.
pub const HELLO: &str = "20261125T211204Z-7c1e9a40";

/// The open item with the options email and chat.
pub const DIGEST: &str = "20261125T210504Z-3f9d2b11";

/// The expired item.
pub const ARCHIVE: &str = "20261124T201404Z-c8f3a6e2";

/// A review item no fixture payload carries.
pub const REVIEW: &str = "20261125T211304Z-5eed0001";

/// How long one settle may wait for the reads and the write to land.
pub const SETTLE: Duration = Duration::from_secs(10);

/// Runs the shared flow on one fixture and hands the loop to the test body.
///
/// The flow lands the first reads, which hold the three items, so every test starts from the
/// page at rest with no card open. The composer the screen opens on is left alone, so the keys
/// reach the card rather than a draft.
pub fn flow(name: &str, scenario: &str, body: impl FnOnce(&mut App<'_, TestBackend>, &Fixture)) {
    flow_at(name, scenario, (80, 24), body);
}

/// Runs the shared flow in a terminal of one size, so the loop's own draw fills the frame a case
/// reads and the app records what that frame showed.
pub fn flow_at(
    name: &str,
    scenario: &str,
    (cols, rows): (u16, u16),
    body: impl FnOnce(&mut App<'_, TestBackend>, &Fixture),
) {
    let fx = fixture(name, scenario);
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
    let mut app = App::new(&mut terminal, fx.program.clone(), Options::default());
    app.state.start_on_chat = false;
    // A turn draws its clock in the host's zone, so the frames are read in one fixed zone.
    app.state.local_offset = |_| 0;

    app.handle(Msg::Resize { cols, rows });
    app.handle(Msg::Tick { now: NOW_MS });
    assert!(app.settle(SETTLE), "the first reads land");

    assert_eq!(app.state.inbox.rows.len(), 3);
    assert!(app.state.overlay.is_none(), "no card holds the keys yet");

    body(&mut app, &fx);
}

/// Presses one key, draws the frame after it as the loop does for a key typed at a person's pace,
/// and reports the exit code the loop returned, if any.
pub fn press(app: &mut App<'_, TestBackend>, key: Key) -> Option<i32> {
    let code = app.handle(Msg::Key(key));
    show(app);
    code
}

/// Draws the frame the loop draws after a message and records what it showed of the open question.
///
/// A real terminal takes the size a resize names before the loop draws in it. The one a case opened
/// keeps its first size, so after a resize the record is made from the state, as the loop makes it.
pub fn show(app: &mut App<'_, TestBackend>) {
    let before = app.state.question_seen.clone();
    app.draw();
    if app.state.question_seen.is_none() {
        app.state.question_seen = before;
        app.state.question_seen = bots_tui::layout::chat::question_seen_after(&app.state);
    }
}

/// Tells the app its terminal's new size and draws the frame after it, as the loop does.
pub fn resize(app: &mut App<'_, TestBackend>, cols: u16, rows: u16) {
    app.handle(Msg::Resize { cols, rows });
    show(app);
}

/// Types one line a character at a time, none of which may send anything.
pub fn type_text(app: &mut App<'_, TestBackend>, text: &str) {
    for c in text.chars() {
        assert_eq!(press(app, Key::Char(c)), None, "typing {c} sends nothing");
    }
}

/// Walks the next-waiting key until the cursor stands on one item's card, the way an operator
/// reaches a question: the key goes to each waiting question's bot in turn.
pub fn select(app: &mut App<'_, TestBackend>, id: &str) {
    let rows = app.state.inbox.rows.len();
    for _ in 0..=rows {
        if app
            .state
            .overlay
            .as_ref()
            .is_some_and(|open| open.item_id == ItemId(id.to_string()))
        {
            return;
        }
        press(app, Key::Alt('n'));
    }
    panic!("the next-waiting key never reaches {id}");
}

/// Puts the cursor on one item's card on its bot's page; the card holds the prompt, so the
/// answer keys reach it there and no docked panel opens.
pub fn open(app: &mut App<'_, TestBackend>, id: &str) {
    select(app, id);
    let overlay = app
        .state
        .overlay
        .as_ref()
        .expect("the card holds the prompt");
    assert_eq!(overlay.item_id, ItemId(id.to_string()));
    assert!(
        app.state.overlay_view.on_card,
        "the prompt opened off the card"
    );
}

/// Presses the card's two `Enter`s: the first arms the answer and writes nothing, the second
/// sends it.
pub fn arm_and_send(app: &mut App<'_, TestBackend>) {
    assert_eq!(
        press(app, Key::Enter),
        None,
        "the arming Enter sends no quit"
    );
    assert!(
        app.state.overlay_view.armed.is_some(),
        "the first Enter armed nothing"
    );
    assert_eq!(
        press(app, Key::Enter),
        None,
        "the sending Enter sends no quit"
    );
}

/// The open overlay's `Phase`, absent while no overlay is open.
pub fn phase(app: &App<'_, TestBackend>) -> Option<Phase> {
    app.state.overlay.as_ref().map(|open| open.phase.clone())
}

/// The lines the fake CLI logged for a write, empty when it wrote nothing.
pub fn answers(fx: &Fixture) -> Vec<String> {
    fx.logged()
        .into_iter()
        .filter(|line| line.starts_with("answer"))
        .collect()
}

/// Asserts the fixture logged both reads, so an empty log cannot pass for a quiet one.
pub fn assert_reads_logged(fx: &Fixture) {
    let logged = fx.logged();
    assert!(
        logged.iter().any(|line| line.starts_with("inbox --json")),
        "{logged:?}"
    );
    assert!(
        logged.iter().any(|line| line.starts_with("status --json")),
        "{logged:?}"
    );
}

/// The exact line the fake CLI logs for one answer.
pub fn answer_line(fx: &Fixture, scope: &str, id: &str, text: &str) -> String {
    format!(
        "answer --scope {scope} --repo {} -- {id} {text}",
        fx.dir.display()
    )
}

/// Lands a fresh inbox payload at the current generation, as a refresh would.
pub fn inject_inbox(app: &mut App<'_, TestBackend>, items: Vec<InboxItem>) {
    let generation = app.state.inbox.generation;
    app.handle(Msg::Fetched {
        surface: Surface::Inbox,
        generation,
        outcome: Ok(Read {
            payload: Payload::Inbox(items),
            warning: None,
        }),
    });
}

/// The current inbox rows without the one that carries this id.
pub fn rows_without(app: &App<'_, TestBackend>, id: &str) -> Vec<InboxItem> {
    app.state
        .inbox
        .rows
        .iter()
        .filter(|item| item.id != ItemId(id.to_string()))
        .cloned()
        .collect()
}

/// A review item no fixture payload carries, so a test can land one of its own.
pub fn review_item() -> InboxItem {
    InboxItem {
        id: ItemId(REVIEW.to_string()),
        bot_id: "memory".to_string(),
        kind: Some("memory-proposal".to_string()),
        question: "Remember this fact?".to_string(),
        state: ItemState::Open,
        at: "2026-11-25T21:13:04.000Z".to_string(),
        options: vec!["confirm".to_string(), "reject".to_string()],
        expires_at: "2026-11-26T21:13:04.000Z".to_string(),
        ..InboxItem::default()
    }
}

/// The id of the question no small window holds whole.
pub const LONG: &str = "20261125T211304Z-10a9b8c7";

/// The answers the long question offers: one that wraps in a narrow window and two shorter ones.
pub const LONG_ANSWERS: [&str; 3] = [
    "Widen the scope of 014 and keep building",
    "Split it into a new spec",
    "Stop the run",
];

/// The words of the long question, each one told from the others, so a case can tell which of them
/// a frame drew. Joined they take 260 characters.
pub fn long_words() -> Vec<String> {
    let mut words: Vec<String> = (1..=37).map(|n| format!("word{n:02}")).collect();
    words[36].push_str("ok");
    words
}

/// A question of 260 characters with three answers.
pub fn long_item() -> InboxItem {
    let question = long_words().join(" ");
    assert_eq!(question.len(), 260);
    InboxItem {
        id: ItemId(LONG.to_string()),
        bot_id: "hello".to_string(),
        question,
        state: ItemState::Open,
        at: "2026-11-25T21:13:04.000Z".to_string(),
        options: LONG_ANSWERS.map(str::to_string).to_vec(),
        expires_at: "2026-11-26T01:14:04.000Z".to_string(),
        ..InboxItem::default()
    }
}

/// Opens the long question alone in the list, lets the page's reads land and returns the words of
/// the question the first frame did not draw.
pub fn open_long(app: &mut App<'_, TestBackend>) -> Vec<String> {
    inject_inbox(app, vec![long_item()]);
    select(app, LONG);
    assert!(app.settle(SETTLE), "the page reads land");
    show(app);
    let words = page_words(app);
    long_words()
        .into_iter()
        .filter(|word| !words.contains(word.as_str()))
        .collect()
}

/// The words the page draws at the app's own size, the card's side rules and the wraps taken out.
pub fn page_words(app: &App<'_, TestBackend>) -> String {
    let size = app.state.size;
    let drawn = draw_at(app, size.cols, size.rows);
    let rows: Vec<&str> = drawn
        .iter()
        .map(|row| pane_part(row).trim().trim_matches('\u{2502}').trim())
        .collect();
    rows.join(" ")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

/// Presses `Enter` until the long question's answer is out, with the question's words no frame drew
/// so far in `unseen`. It checks on the way that no answer leaves before every word of the question
/// was drawn, nor while the whole answer, drawn as `shown`, is off the screen.
pub fn enter_until_sent(
    app: &mut App<'_, TestBackend>,
    fx: &Fixture,
    mut unseen: Vec<String>,
    answer: &str,
    shown: &str,
) {
    let (cols, rows) = (app.state.size.cols, app.state.size.rows);
    for _ in 0..40 {
        let words = page_words(app);
        unseen.retain(|word| !words.contains(word.as_str()));
        press(app, Key::Enter);
        if phase(app) == Some(Phase::Sending) || !app.state.pending_answers.is_empty() {
            assert!(unseen.is_empty(), "{cols}x{rows} never drew {unseen:?}");
            assert!(
                words.contains(shown),
                "{cols}x{rows} sent {answer:?} off the screen: {words}"
            );
            assert!(app.settle(SETTLE), "the answer lands");
            assert_eq!(answers(fx), vec![answer_line(fx, "once", LONG, answer)]);
            return;
        }
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
    }
    panic!(
        "{cols}x{rows} never sent {answer:?}: {:#?}",
        draw_at(app, cols, rows)
    );
}

/// The window sizes a long question is answered at.
pub const SMALL_SIZES: [(u16, u16); 8] = [
    (24, 24),
    (32, 24),
    (40, 24),
    (50, 24),
    (59, 24),
    (60, 24),
    (40, 12),
    (80, 12),
];

/// Forty turns of hello's conversation, all of them after its question was asked, so the card
/// stands above the newest turns as it does once the operator keeps chatting after a bot asks.
fn conversation_past_the_question() -> Transcript {
    Transcript {
        version: 1,
        conversation_id: "hello".to_string(),
        messages: (0..40)
            .map(|turn| {
                let human = turn % 2 == 0;
                Message {
                    id: format!("m{turn}"),
                    bot_id: "hello".to_string(),
                    role: if human { Role::Human } else { Role::Bot },
                    text: format!("turn {turn} after the question"),
                    at: format!("2026-11-25T21:12:{:02}.000Z", 10 + turn),
                    run_id: None,
                    by: if human { "ada" } else { "bot" }.to_string(),
                }
            })
            .collect(),
    }
}

/// Lands hello's conversation that runs on past its question at the current transcript generation,
/// as the shown page's own read would, so the card stands above the forty newer turns.
pub fn land_conversation_past_the_question(app: &mut App<'_, TestBackend>) {
    let generation = app.state.chat.generation;
    app.handle(Msg::Fetched {
        surface: Surface::Chat,
        generation,
        outcome: Ok(Read {
            payload: Payload::Chat(conversation_past_the_question()),
            warning: None,
        }),
    });
    assert_eq!(
        app.state.chat.rows.messages.len(),
        40,
        "the conversation landed"
    );
}

/// Draws the whole shell at one size and returns each row's cells, so a case reads the frame the
/// state's own size draws.
pub fn draw_at(app: &App<'_, TestBackend>, cols: u16, rows: u16) -> Vec<String> {
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
    terminal
        .draw(|frame| screens::draw(frame, &app.state, &Options::default()))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer();
    (0..rows)
        .map(|y| (0..cols).map(|x| buffer[(x, y)].symbol()).collect())
        .collect()
}

/// Draws the whole shell at 80x24 and returns each row's cells.
pub fn draw(app: &App<'_, TestBackend>) -> Vec<String> {
    draw_at(app, 80, 24)
}

/// Draws the whole shell at 120x40 and puts the app back to 80x24, so a case reads the wide frame
/// and goes on drawing the narrow one.
///
/// The shell lays itself out from the size the app was told about, so the resize comes before the
/// draw and the restore after it. The detail column a wide frame draws names clock times, so the
/// zone is set to UTC first: a row read off the host's own zone would only compare on the machine
/// that wrote it.
pub fn draw_wide(app: &mut App<'_, TestBackend>) -> Vec<String> {
    app.state.local_offset = super::utc;
    app.handle(Msg::Resize {
        cols: 120,
        rows: 40,
    });
    let drawn = draw_at(app, 120, 40);
    app.handle(Msg::Resize { cols: 80, rows: 24 });
    drawn
}

/// The page pane's part of one drawn row, past the bots column's divider when one stands.
pub fn pane_part(row: &str) -> &str {
    row.split_once('\u{2502}').map_or(row, |(_, page)| page)
}

/// The row that draws this line whole, its trailing cells aside.
pub fn line_row(drawn: &[String], line: &str) -> usize {
    drawn
        .iter()
        .position(|row| row.trim_end() == line)
        .unwrap_or_else(|| panic!("no row draws {line:?}: {drawn:#?}"))
}

/// The glyph and count a paging marker row names: `↓N` for the rows below the view, `↑N` above it.
pub fn marker_count(drawn: &[String], glyph: char) -> Option<usize> {
    drawn.iter().find_map(|row| {
        let text = row.trim();
        let mut chars = text.chars();
        (chars.next() == Some(glyph)).then(|| chars.as_str().parse().ok())?
    })
}

/// The refusal has more history above the same closed card. Compare the card from
/// its own title and the composer from the fixed bottom of the pane.
pub fn assert_gone_card(drawn: &[String]) {
    fn card(rows: &[String]) -> Vec<&str> {
        let start = rows
            .iter()
            .position(|row| row.contains("─ DECISION "))
            .expect("the closed card title");
        let end = rows[start..]
            .iter()
            .position(|row| pane_part(row).contains('└'))
            .expect("the closed card bottom");
        rows[start..=start + end]
            .iter()
            .map(|row| pane_part(row))
            .collect()
    }

    let expected = frames::load_frame("Decision overlay, gone", "80x24");
    assert_eq!(card(drawn), card(&expected));
    for row in 20..23 {
        assert_eq!(pane_part(&drawn[row]), pane_part(&expected[row]));
    }
}

/// Compares the drawn rows against one 80x24 frame, leaving the skipped rows alone.
pub fn assert_frame(heading: &str, drawn: &[String], skip: &[usize]) {
    assert_frame_at(heading, 80, 24, drawn, skip);
}

/// Compares the drawn rows against one frame at one size, leaving the skipped rows alone.
///
/// The size label is read off the two numbers, so a case cannot hand the writer one size and read
/// the frame of another. Every row the case does not skip goes to the writer, so a write pass
/// regenerates the frame from what the screen drew there.
pub fn assert_frame_at(heading: &str, cols: u16, rows: u16, drawn: &[String], skip: &[usize]) {
    let size = format!("{cols}x{rows}");
    assert_eq!(
        drawn.len(),
        usize::from(rows),
        "{heading} at {size}: the case drew {} rows",
        drawn.len()
    );
    // The writer runs first, so a write pass compares against the rows it just wrote.
    frames::write_rows(
        "mockups.md",
        heading,
        &size,
        drawn,
        &(0..usize::from(rows))
            .filter(|row| !skip.contains(row))
            .collect::<Vec<usize>>(),
    );
    let expected = frames::load_frame(heading, &size);
    for row in 0..usize::from(rows) {
        if skip.contains(&row) {
            continue;
        }
        assert_eq!(drawn[row], expected[row], "{heading} at {size} row {row}");
    }
}

#[test]
fn flow_lands_the_reads() {
    flow("flow-lands-the-reads", "ok", |app, fx| {
        assert_reads_logged(fx);
        let written = answers(fx);
        assert!(written.is_empty(), "{written:?}");
        assert_eq!(phase(app), None);
    });
}
