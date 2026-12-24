// ───────────────────────────────────────────────────────────────────
// MODULE: Sent Line Tests
// ───────────────────────────────────────────────────────────────────

//! The line a send carries stands on the page at once, as the operator's own turn, until the
//! read brings the message and the turn takes its place without a jump.

use bots_tui::ids::Surface;
use bots_tui::layout::chat::{chat_lines, chat_width, ChatLine};
use bots_tui::layout::frame::body_rect;
use bots_tui::model::{Message, Role, Transcript};
use bots_tui::screens::bot_page::chat_pane;
use bots_tui::state::{ChatFailed, ChatSending, Payload, State};
use bots_tui::style::look::{Look, Tier};
use bots_tui::style::sheet::SHEET;
use ratatui::text::Line;

use super::support::{
    base, draw_frame, hello, inner, land, land_chat, no_question, now, transcript,
};

/// A page at one size with the transcript landed, no question waiting and a send out carrying
/// the given text since the given instant.
fn sent_page(cols: u16, rows: u16, text: &str, started_at: i64) -> State {
    let mut state = base(cols, rows);
    no_question(&mut state);
    land_chat(&mut state, "chat-transcript.json");
    state.chat_view.sending = Some(ChatSending {
        bot: hello(),
        text: text.to_string(),
        removed: 0,
        started_at,
    });
    state
}

/// One message of the operator, written at the given instant.
fn human(text: &str, at: &str) -> Message {
    Message {
        id: format!("m-{at}"),
        bot_id: hello().0,
        role: Role::Human,
        text: text.to_string(),
        at: at.to_string(),
        run_id: None,
        by: "ada".to_string(),
    }
}

/// The transcript fixture with one more message of the operator appended.
fn transcript_with(message: Message) -> Transcript {
    let mut landed = transcript("chat-transcript.json");
    landed.messages.push(message);
    landed
}

/// The words of one drawn line, so a case reads the row the pane drew.
fn words(line: &Line<'static>) -> String {
    line.spans
        .iter()
        .map(|span| span.content.as_ref())
        .collect()
}

/// The rows of a frame that hold the given text.
fn rows_with<'a>(frame: &'a [String], text: &str) -> Vec<&'a str> {
    frame
        .iter()
        .filter(|row| row.contains(text))
        .map(String::as_str)
        .collect()
}

/// A line the operator just sent stands on the page at once, while no read message carries the
/// words yet: once, under a blank row at the foot of the talk, opening on the same prompt mark
/// the operator's read turns open on.
#[test]
fn a_sent_line_stands_on_the_page_at_once() {
    let text = "is the release ready?";
    let state = sent_page(80, 24, text, now());
    let drawn = draw_frame(&state, 80, 24);
    let rows = rows_with(&drawn, text);
    assert_eq!(rows.len(), 1, "the sent line stands once: {drawn:#?}");
    assert!(
        rows[0].contains('\u{276f}'),
        "the sent line opens on the operator's prompt mark: {:?}",
        rows[0]
    );
    // It stands under a blank row.
    let at = drawn
        .iter()
        .position(|row| row.contains(text))
        .expect("the sent line is drawn");
    assert!(
        inner(&drawn[at - 1]).is_empty(),
        "no blank row stands over the sent line: {:?}",
        drawn[at - 1]
    );
    // The read turns stand above it, so the line stands at the foot of the talk.
    let read = drawn
        .iter()
        .position(|row| row.contains("what changed on main since yesterday?"))
        .expect("the read turn is drawn");
    assert!(read < at, "the sent line stands under the read turns");
    // At the foot of the talk itself: under a blank row, with no turn under it, only the steps
    // of the run the send started where one works.
    let lines = chat_lines(&state, chat_width(&state));
    let sent_at = lines
        .iter()
        .rposition(|line| matches!(line, ChatLine::SentText(..)))
        .expect("the sent line stands in the talk's lines");
    assert!(
        matches!(lines[sent_at - 1], ChatLine::Blank),
        "the sent line stands under a blank row: {lines:#?}"
    );
    assert!(
        lines[sent_at + 1..]
            .iter()
            .all(|line| matches!(line, ChatLine::Blank | ChatLine::Step(_))),
        "a turn stands under the sent line: {lines:#?}"
    );
}

/// Once the read brings the operator's message, the turn stands once, never twice, and the rows
/// on the screen do not jump: the whole frame is the one the sent line drew, row for row.
#[test]
fn the_read_message_takes_its_place_without_a_jump() {
    let text = "is the release ready?";
    let mut state = sent_page(80, 24, text, now() - 60_000);
    let before = draw_frame(&state, 80, 24);
    assert_eq!(
        rows_with(&before, text).len(),
        1,
        "the sent line stands before the read: {before:#?}"
    );

    // The read brings the message the send appended, written after the send started.
    land(
        &mut state,
        Surface::Chat,
        Payload::Chat(transcript_with(human(text, "2026-11-25T21:13:34.000Z"))),
    );
    let after = draw_frame(&state, 80, 24);
    assert_eq!(
        rows_with(&after, text).len(),
        1,
        "the message stands once after the read: {after:#?}"
    );
    assert_eq!(
        before,
        after,
        "the read moved the rows:\nbefore:\n{}\nafter:\n{}",
        before.join("\n"),
        after.join("\n")
    );
}

/// The same words sent again stand again: an earlier send's message stands in the talk, and the
/// line going out now stands under it, drawn exactly as the read message draws, on the same mark,
/// band and wrap.
#[test]
fn the_same_words_sent_again_stand_again() {
    let text = "is the release ready?";
    let mut state = base(80, 24);
    no_question(&mut state);
    // The same words stand in the talk from an earlier send, appended well before this one, so
    // no read message carries the send that is out now.
    land(
        &mut state,
        Surface::Chat,
        Payload::Chat(transcript_with(human(text, "2026-11-25T21:12:04.000Z"))),
    );
    state.chat_view.sending = Some(ChatSending {
        bot: hello(),
        text: text.to_string(),
        removed: 0,
        started_at: now(),
    });

    let drawn = draw_frame(&state, 80, 24);
    let rows = rows_with(&drawn, text);
    assert_eq!(
        rows.len(),
        2,
        "the earlier message and the line sent again both stand: {drawn:#?}"
    );
    assert_eq!(
        inner(rows[0]),
        inner(rows[1]),
        "the line sent again draws in the same words as the read message"
    );

    // The same mark, band and wrap: the two turns draw span for span in the same ink.
    let look = Look::new(&SHEET, Tier::Rgb, false, false);
    let lines = chat_pane(&state, &look, body_rect(&state)).0.lines;
    let holding: Vec<&Line<'static>> = lines
        .iter()
        .filter(|line| words(line).contains(text))
        .collect();
    assert_eq!(
        holding.len(),
        2,
        "the pane draws the read turn and the sent line: {lines:#?}"
    );
    assert_eq!(words(holding[0]), words(holding[1]), "the same words");
    assert_eq!(
        holding[0].spans.len(),
        holding[1].spans.len(),
        "the same shape of spans"
    );
    for (read, sent) in holding[0].spans.iter().zip(&holding[1].spans) {
        assert_eq!(read.style, sent.style, "the same mark and band");
    }
}

/// A send that fails draws as it does today, once: while the send is out its line stands, and
/// once the CLI refuses it the failed turn stands in its place, with the reason under it and no
/// second drawing of the words.
#[test]
fn a_failed_send_stands_once() {
    let text = "is the release ready?";
    let reason = "Not sent: the bots listener is not running";
    let mut state = sent_page(80, 24, text, now());
    assert_eq!(
        rows_with(&draw_frame(&state, 80, 24), text).len(),
        1,
        "the line stands while the send is out"
    );

    // The CLI refuses the send: nothing is out any more and the refusal keeps its failed turn.
    state.chat_view.sending = None;
    state.chat_view.failed = Some(ChatFailed {
        bot: hello(),
        conversation: None,
        text: text.to_string(),
        reason: reason.to_string(),
    });
    let drawn = draw_frame(&state, 80, 24);
    let rows = rows_with(&drawn, text);
    assert_eq!(rows.len(), 1, "the failed send stands once: {drawn:#?}");
    assert!(
        rows[0].contains('\u{276f}'),
        "the failed turn draws as the operator's own line: {:?}",
        rows[0]
    );
    let at = drawn
        .iter()
        .position(|row| row.contains(text))
        .expect("the failed turn is drawn");
    let under = inner(&drawn[at + 1]);
    assert!(
        under.contains(reason) && under.contains("Enter sends it again"),
        "the reason and the key stand under the failed turn: {under:?}"
    );

    // The same line goes out again: it stands once, as the line on its way, and the reason of
    // the refusal it left behind is gone until that send is refused too.
    state.chat_view.sending = Some(ChatSending {
        bot: hello(),
        text: text.to_string(),
        removed: 0,
        started_at: state.now,
    });
    let again = draw_frame(&state, 80, 24);
    assert_eq!(
        rows_with(&again, text).len(),
        1,
        "the line sent again stands once: {again:#?}"
    );
    assert!(rows_with(&again, reason).is_empty(), "{again:#?}");
}
