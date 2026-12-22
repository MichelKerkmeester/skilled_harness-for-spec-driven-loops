// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Flow Typing Tests
// ───────────────────────────────────────────────────────────────────

//! The typed line's caret: where a character lands and where the panel draws the cursor.

use super::support::*;
use bots_tui::app::App;
use bots_tui::keys::Key;
use ratatui::backend::TestBackend;

/// The typed line the open prompt holds.
fn buffer(app: &App<'_, TestBackend>) -> String {
    app.state
        .overlay
        .as_ref()
        .expect("the prompt stays open")
        .buffer
        .clone()
}

/// The caret the typed line holds.
fn caret(app: &App<'_, TestBackend>) -> usize {
    app.state
        .overlay
        .as_ref()
        .expect("the prompt stays open")
        .caret
}

/// A character lands at the caret while a start of line Backspace deletes nothing and End reaches the length.
#[test]
fn ui_20_a_typed_answer_inserts_at_the_caret() {
    flow(
        "ui_20-a-typed-answer-inserts-at-the-caret",
        "ok",
        |app, fx| {
            open(app, DIGEST);
            type_text(app, "ac");
            assert_eq!(press(app, Key::Left), None, "the move key quits not");
            type_text(app, "b");
            assert_eq!(buffer(app), "abc");
            assert_eq!(caret(app), 2, "the caret follows the inserted character");

            press(app, Key::Home);
            press(app, Key::Backspace);
            assert_eq!(
                buffer(app),
                "abc",
                "a start of line Backspace keeps the line"
            );
            assert_eq!(caret(app), 0, "a start of line Backspace keeps the caret");

            press(app, Key::End);
            assert_eq!(caret(app), 3, "End reaches the length of the line");

            assert!(app.settle(SETTLE));
            assert_reads_logged(fx);
            let written = answers(fx);
            assert!(written.is_empty(), "{written:?}");
        },
    );
}

/// The caret moves inside the typed answer on the card, and the card's answer line keeps every
/// character the operator typed wherever the caret stands.
#[test]
fn ui_20_the_answer_cursor_follows_the_caret() {
    flow(
        "ui_20-the-answer-cursor-follows-the-caret",
        "ok",
        |app, _fx| {
            open(app, HELLO);
            type_text(app, "abc");

            press(app, Key::Home);
            press(app, Key::Right);
            assert_eq!(caret(app), 1);
            let near = draw(app);

            press(app, Key::End);
            assert_eq!(caret(app), 3);
            let far = draw(app);

            for drawn in [&near, &far] {
                assert!(
                    drawn
                        .iter()
                        .any(|row| pane_part(row).trim().trim_matches('│').trim() == "> abc"),
                    "the card's answer line: {drawn:#?}"
                );
            }
        },
    );
}

/// On a short screen, over a conversation that runs on past the question, the card keeps the row
/// the operator types on and, above it, the question being answered, so a typed answer is never
/// written blind or without what it answers.
fn a_short_screen_keeps_the_question_above_the_typed_line(cols: u16, rows: u16) {
    flow(
        &format!("ui_20-short-screen-typed-line-{cols}x{rows}"),
        "ok",
        |app, _fx| {
            resize(app, cols, rows);
            open(app, HELLO);
            assert!(app.settle(SETTLE), "the page's reads land");
            land_conversation_past_the_question(app);
            type_text(app, "hold");
            let drawn = draw_at(app, cols, rows);
            let typed = drawn
                .iter()
                .position(|row| pane_part(row).contains("> hold"));
            // The panel's own line names the question too, so only a card row counts.
            let question = drawn.iter().position(|row| {
                pane_part(row).contains("Ship the release?")
                    && !pane_part(row).contains("Needs you")
            });
            assert!(
                matches!((question, typed), (Some(question), Some(typed)) if question < typed),
                "the question draws above the typed line at {cols}x{rows}: {drawn:#?}"
            );
            // With the question in view the arming Enter takes the typed answer.
            assert_eq!(press(app, Key::Enter), None);
            assert!(
                app.state.overlay_view.armed.is_some(),
                "Enter armed nothing at {cols}x{rows}"
            );
        },
    );
}

#[test]
fn a_short_screen_keeps_the_typed_answer_in_view() {
    for (cols, rows) in [(60, 14), (60, 12), (70, 16)] {
        a_short_screen_keeps_the_question_above_the_typed_line(cols, rows);
    }
}

/// A word typed at an open question is typed whole, its first letter too.
#[test]
fn a_word_that_starts_with_t_is_typed_whole() {
    flow("af-typed-t-word", "ok", |app, fx| {
        open(app, HELLO);
        type_text(app, "try again");
        assert_eq!(buffer(app), "try again");
        assert!(app.settle(SETTLE));
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
    });
}

/// A typed answer to a question no small window holds whole is sent from every small size, once
/// the question was read to its end.
#[test]
fn a_typed_answer_to_a_long_question_is_sent() {
    for size in SMALL_SIZES {
        let name = format!("af-long-typed-{}x{}", size.0, size.1);
        flow_at(&name, "ok", size, |app, fx| {
            let unseen = open_long(app);
            type_text(app, "ok");
            enter_until_sent(app, fx, unseen, "ok", "> ok");
        });
    }
}
