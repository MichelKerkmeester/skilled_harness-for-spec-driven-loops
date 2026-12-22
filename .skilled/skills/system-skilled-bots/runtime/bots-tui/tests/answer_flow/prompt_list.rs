// ───────────────────────────────────────────────────────────────────
// MODULE: Answer Flow Prompt List Tests
// ───────────────────────────────────────────────────────────────────

//! The prompt's numbered list, its typed-answer row and its wrap and scroll, checked from the drawn frame and the argv log.

use ratatui::backend::TestBackend;

use super::support::*;
use bots_tui::app::App;
use bots_tui::ids::ItemId;
use bots_tui::keys::Key;
use bots_tui::model::InboxItem;
use bots_tui::state::Phase;

/// The id the long-question item carries, so a test can open it by name.
const LONG: &str = "20261125T211404Z-0400aaaa";

/// The 58 words the long question asks, 405 characters in all.
fn long_question() -> String {
    (0..58)
        .map(|index| format!("word{index:02}"))
        .collect::<Vec<String>>()
        .join(" ")
}

/// A review item carrying the long question and the given options.
fn long_item(options: Vec<String>) -> InboxItem {
    InboxItem {
        id: ItemId(LONG.to_string()),
        bot_id: "longq".to_string(),
        kind: None,
        question: long_question(),
        options,
        ..review_item()
    }
}

/// Lands one item in the inbox beside the fixture's own rows.
fn land(app: &mut App<'_, TestBackend>, item: InboxItem) {
    let mut rows = app.state.inbox.rows.clone();
    rows.push(item);
    inject_inbox(app, rows);
}

/// The long reply whose twenty tails wrap over several rows.
fn long_option() -> String {
    format!(
        "the long option {}",
        (0..20)
            .map(|index| format!("tail{index:02}"))
            .collect::<Vec<String>>()
            .join(" ")
    )
}

/// The row whose words, blanks and the cursor mark trimmed off, are this line.
fn trimmed_row(drawn: &[String], line: &str) -> usize {
    drawn
        .iter()
        .position(|row| {
            pane_part(row)
                .trim()
                .trim_matches('│')
                .trim()
                .trim_start_matches('\u{276f}')
                .trim()
                == line
        })
        .unwrap_or_else(|| panic!("no row draws {line:?}: {drawn:#?}"))
}

/// The drawn page rows as one text, the sidebar and wrapped rows joined with one space, so a word
/// can be looked for across a wrap.
fn frame_text(drawn: &[String]) -> String {
    let joined: String = drawn
        .iter()
        .map(|row| pane_part(row).to_string())
        .collect::<Vec<_>>()
        .join(" ");
    joined.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// On the card an arrow rests the cursor on `Approve once`, the first `Enter` arms it and writes
/// nothing, `Esc` takes it back, and a digit arms the reply the card shows at that position for
/// the `Enter` that sends it.
#[test]
fn ui_05_enter_twice_sends_nothing_and_a_digit_picks_the_shown_row() {
    flow("ui-05-enter-twice", "ok", |app, fx| {
        open(app, HELLO);
        press(app, Key::Down);
        assert_eq!(
            press(app, Key::Enter),
            None,
            "the arming Enter sends no quit"
        );
        assert_eq!(phase(app), Some(Phase::Idle));
        assert_eq!(app.state.overlay_view.cursor, Some(0));
        assert!(app.state.overlay_view.armed.is_some());
        assert!(app.settle(SETTLE), "the arming Enter sends nothing");
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
        assert_eq!(press(app, Key::Esc), None);
        assert!(
            app.state.overlay_view.armed.is_none(),
            "Esc takes the arm back"
        );

        let drawn = draw(app);
        let approve = trimmed_row(&drawn, "1  Approve once");
        assert_eq!(trimmed_row(&drawn, "2  Deny"), approve + 1, "{drawn:#?}");
        assert_eq!(
            pane_part(&drawn[approve + 2])
                .trim()
                .trim_matches('│')
                .trim(),
            "3  Type an answer",
            "the typed row does not end the decision list: {drawn:#?}"
        );
        for label in [
            "Enter arm",
            "\u{2191}\u{2193} move",
            "Esc close",
            "Tab bots",
            "Type to answer",
        ] {
            assert!(drawn[23].contains(label), "{label}: {}", drawn[23]);
        }

        assert_eq!(press(app, Key::Char('2')), None, "the digit sends no quit");
        assert!(app.settle(SETTLE), "the digit arms and writes nothing");
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
        assert_eq!(press(app, Key::Enter), None, "the send sends no quit");
        assert!(app.settle(SETTLE), "the deny lands");
        assert_eq!(answers(fx), vec![answer_line(fx, "deny", HELLO, "deny")]);
    });

    flow("ui-05-digit-in-choice", "ok", |app, fx| {
        open(app, DIGEST);
        press(app, Key::Down);
        press(app, Key::Down);
        assert_eq!(app.state.overlay_view.cursor, Some(1));
        let drawn = draw(app);
        assert!(
            drawn.iter().any(|row| row.contains("\u{276f} 2  chat")),
            "the cursor mark does not stand on the chosen reply: {drawn:#?}"
        );

        press(app, Key::Esc);
        assert_eq!(phase(app), None);
        open(app, DIGEST);
        press(app, Key::Up);
        assert_eq!(app.state.overlay_view.cursor, Some(3));

        assert_eq!(press(app, Key::Char('1')), None, "the digit sends no quit");
        assert_eq!(press(app, Key::Enter), None, "the send sends no quit");
        assert!(app.settle(SETTLE), "the pick lands");
        assert_eq!(answers(fx), vec![answer_line(fx, "once", DIGEST, "email")]);
    });
}
/// A digit on a reply the card folds out of view moves the cursor there and arms it, and the
/// `Enter` after it sends nothing while the reply stays unseen.
#[test]
fn ui_05_a_digit_on_a_hidden_row_moves_the_cursor_and_sends_nothing() {
    flow("ui-05-digit-hidden", "ok", |app, fx| {
        let options: Vec<String> = (1..=12).map(|n| format!("option {n}")).collect();
        land(app, long_item(options));
        // A body of eighteen rows folds the card after the question, so the ninth reply waits
        // below the fold and the digit that names it may not send.
        resize(app, 80, 18);
        open(app, LONG);
        let drawn = draw_at(app, 80, 18);
        assert!(!frame_text(&drawn).contains("9 option 9"), "{drawn:#?}");

        assert_eq!(press(app, Key::Char('9')), None, "the digit sends no quit");
        assert!(app.settle(SETTLE), "the digit sends nothing");
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
        assert_eq!(app.state.overlay_view.cursor, Some(8));
        assert_eq!(phase(app), Some(Phase::Idle));

        assert_eq!(press(app, Key::Enter), None, "the Enter sends no quit");
        assert!(app.settle(SETTLE), "the Enter sends nothing unseen");
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
    });
}
/// A choice list ends with the typed-answer row, and typing a word opens it too.
#[test]
fn ui_03_a_choice_list_ends_with_type_an_answer_and_typing_sends_a_typed_line_once() {
    flow("ui-03-type-row", "ok", |app, fx| {
        open(app, DIGEST);
        let drawn = draw(app);
        let typed = trimmed_row(&drawn, "4  Type an answer");
        assert_eq!(
            typed,
            trimmed_row(&drawn, "3  Deny") + 1,
            "the typed row does not end the choice list: {drawn:#?}"
        );
        assert!(drawn[23].contains("Type to answer"), "{}", drawn[23]);
        assert!(!drawn[23].contains("y approve once"), "{}", drawn[23]);

        type_text(app, "both please");
        assert_eq!(phase(app), Some(Phase::Typing));
        arm_and_send(app);
        assert!(app.settle(SETTLE), "the typed line lands");
        assert_eq!(
            answers(fx),
            vec![answer_line(fx, "once", DIGEST, "both please")]
        );
    });

    flow("ui-03-type-row-by-cursor", "ok", |app, fx| {
        open(app, DIGEST);
        press(app, Key::Up);
        press(app, Key::Enter);
        assert_eq!(phase(app), Some(Phase::Typing));
        assert!(app.settle(SETTLE), "opening the typed line sends nothing");
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
    });
}
/// A long question with twelve options scrolls on a short card, which counts the lines it holds
/// back and names no key that does nothing there, and on
/// a screen tall enough for every reply the last one is picked from the list.
#[test]
fn ui_04_a_long_question_with_twelve_options_pages_and_picks_the_last_option() {
    flow("ui-04-long-twelve", "ok", |app, fx| {
        let options: Vec<String> = (1..=12).map(|n| format!("option {n}")).collect();
        land(app, long_item(options));
        resize(app, 80, 15);
        open(app, LONG);
        let short = draw_at(app, 80, 15);
        assert!(
            short.iter().any(|row| {
                let words = pane_part(row).trim().trim_matches('│').trim();
                words.starts_with('\u{2193}') && words.ends_with("more lines")
            }),
            "the folded card names no hidden line: {short:#?}"
        );

        assert!(!frame_text(&short).contains("Ctrl+O"), "{short:#?}");

        resize(app, 120, 50);
        let tall = draw_at(app, 120, 50);
        let text = frame_text(&tall);
        for word in long_question().split(' ') {
            assert!(text.contains(word), "{word} is not drawn");
        }
        assert!(text.contains("12 option 12"), "{tall:#?}");

        press(app, Key::Up);
        press(app, Key::Up);
        press(app, Key::Up);
        assert_eq!(app.state.overlay_view.cursor, Some(11));
        let drawn = draw_at(app, 120, 50);
        assert!(
            drawn
                .iter()
                .any(|row| row.contains("\u{276f} 12  option 12")),
            "{drawn:?}"
        );

        arm_and_send(app);
        assert!(app.settle(SETTLE), "the pick lands");
        assert_eq!(
            answers(fx),
            vec![answer_line(fx, "once", LONG, "option 12")]
        );
    });
}
/// The arrow that lands on a wrapped reply the window cuts brings the whole reply into view, and
/// once the page is moved off it again, `Enter` brings it back and sends nothing, so no answer
/// goes out whose words the operator could not read.
#[test]
fn ui_04_enter_on_a_partly_shown_row_pages_and_sends_nothing() {
    flow("ui-04-partly-shown", "ok", |app, fx| {
        let mut options: Vec<String> = (1..=12).map(|n| format!("option {n}")).collect();
        options[11] = long_option();
        land(app, long_item(options));
        // The card holds only a part of its list at 80 by 24, so the list moves to draw the whole
        // reply the cursor lands on.
        open(app, LONG);
        press(app, Key::Up);
        press(app, Key::Up);
        press(app, Key::Up);
        assert_eq!(app.state.overlay_view.cursor, Some(11));
        let drawn = draw(app);
        assert!(frame_text(&drawn).contains("tail00"), "{drawn:#?}");
        assert!(frame_text(&drawn).contains("tail19"), "{drawn:#?}");
        // Paged up, the window cuts the reply again.
        for _ in 0..10 {
            if bots_tui::layout::chat::card_shows(&app.state, Some(11), false) {
                press(app, Key::PageUp);
            }
        }
        assert!(
            !bots_tui::layout::chat::card_shows(&app.state, Some(11), false),
            "{:#?}",
            draw(app)
        );

        assert_eq!(
            press(app, Key::Enter),
            None,
            "the arming Enter sends no quit"
        );
        assert_eq!(
            press(app, Key::Enter),
            None,
            "the second Enter sends no quit"
        );
        assert!(app.settle(SETTLE), "the Enter sends nothing");
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));

        // With the question read and the reply armed, a page moved off the reply still sends
        // nothing: the Enter brings the reply back, and only the one after it sends.
        for _ in 0..20 {
            if app.state.overlay_view.armed.is_none() {
                press(app, Key::Enter);
            }
        }
        assert!(app.state.overlay_view.armed.is_some(), "{:#?}", draw(app));
        for _ in 0..10 {
            if bots_tui::layout::chat::card_shows(&app.state, Some(11), false) {
                press(app, Key::PageUp);
            }
        }
        // The question pages first and then the transcript, so the reply can leave the window.
        assert!(!bots_tui::layout::chat::card_shows(
            &app.state,
            Some(11),
            false
        ));
        press(app, Key::Enter);
        assert!(app.settle(SETTLE), "the Enter sends nothing unseen");
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
        assert!(frame_text(&draw(app)).contains("tail19"));
        press(app, Key::Enter);
        assert!(app.settle(SETTLE), "the pick lands");
        assert_eq!(
            answers(fx),
            vec![answer_line(fx, "once", LONG, &long_option())]
        );
    });
}
/// Paging the page away from an armed reply sends nothing, so the `Enter` after the page moved
/// writes no answer the operator no longer sees.
#[test]
fn ui_04_paging_a_cursor_row_out_of_view_drops_the_cursor() {
    flow("ui-04-page-drops-cursor", "ok", |app, fx| {
        let options: Vec<String> = (1..=13).map(|n| format!("option {n}")).collect();
        land(app, long_item(options));
        resize(app, 80, 18);
        open(app, LONG);

        press(app, Key::Down);
        assert_eq!(app.state.overlay_view.cursor, Some(0));
        for _ in 0..3 {
            press(app, Key::PageUp);
        }
        assert_eq!(press(app, Key::Enter), None, "the Enter sends no quit");
        assert_eq!(press(app, Key::Enter), None, "the Enter sends no quit");
        assert!(app.settle(SETTLE), "the Enter sends nothing");
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));
    });
}
/// A 400 character question on the card at 80 by 24 leaves its answers in place and draws every
/// word as `Enter` reads on, a long option wraps over several rows, and on a screen that holds the
/// whole card the last option is picked.
#[test]
fn io_01_a_400_character_question_draws_every_word_at_80_by_24_and_long_options_wrap() {
    flow("io-01-long-wrap", "ok", |app, fx| {
        let long_option = long_option();
        let last = "the last option".to_string();
        land(
            app,
            long_item(vec!["short".to_string(), long_option.clone(), last]),
        );
        open(app, LONG);

        let mut text = String::new();
        for _ in 0..3 {
            let drawn = draw(app);
            let page = frame_text(&drawn);
            assert!(
                page.contains("1 short") && page.contains("5 Type an answer"),
                "the answers stay while the question scrolls: {drawn:#?}"
            );
            text.push_str(&page);
            press(app, Key::Enter);
        }
        for word in long_question().split(' ') {
            assert!(text.contains(word), "{word} is not drawn");
        }
        assert!(answers(fx).is_empty(), "{:?}", answers(fx));

        resize(app, 80, 30);
        let whole = draw_at(app, 80, 30);
        let text = frame_text(&whole);
        for word in long_option.split(' ') {
            assert!(text.contains(word), "{word} is not drawn");
        }
        let first_tail = whole
            .iter()
            .position(|row| row.contains("tail00"))
            .expect("the first tail is drawn");
        let next_tail = whole
            .iter()
            .position(|row| row.contains("tail07"))
            .expect("the wrapped tail is drawn");
        assert_ne!(first_tail, next_tail, "the long option takes one row");
        for row in &whole {
            let page = pane_part(row);
            if page.contains("Type an answer") {
                continue;
            }
            assert!(!page.contains('\u{2026}'), "{row}");
        }

        press(app, Key::Char('3'));
        press(app, Key::Enter);
        assert!(app.settle(SETTLE), "the pick lands");
        assert_eq!(
            answers(fx),
            vec![answer_line(fx, "once", LONG, "the last option")]
        );
    });
}
