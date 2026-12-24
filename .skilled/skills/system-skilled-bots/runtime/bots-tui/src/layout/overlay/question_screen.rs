// ───────────────────────────────────────────────────────────────────
// MODULE: Question Screen
// ───────────────────────────────────────────────────────────────────

//! The question and the permission as a screen in place of the input: one rule on top, then the
//! rows, no box. Who asks stands with the deadline beside it, then the question, the command, and
//! the options with their numbers, a chosen row marked. An answer that is chosen stands as one
//! short send line in place of the options, with the key that sends and the key that changes.
//!
//! Every text comes from the methods of `Card` and from the measured `Parts`, never put together
//! anew, and a row a yes opens on is reported as drawn only when this frame really drew it whole,
//! exactly as the card's own painter reports it. Nothing calls this screen yet: the page wiring is
//! a later change, and what is drawn today does not move.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::borrow::Cow;

use unicode_width::UnicodeWidthStr;

use super::card::{
    names_drawn, value_marks, window, CardAct, CardButton, CardView, Content, Line, Parts, Row,
    Tone, ANSWER_MARK,
};
use crate::state::card::{Answer, Asks, Card, Clock, Drawn, Enter, Frame, Gate, Part, Sort};
use crate::text::draft::{draft_caret, wrap_draft};
use crate::text::shown::{self, Role};
use crate::text::wrap_words;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The rows the line for the operator's words always has, and the most it takes.
const WORDS_ROWS: usize = 2;
const WORDS_ROWS_MAX: usize = 6;

/// The cells in front of the operator's words: five blanks, the sign and a blank.
const WORDS_LEAD: usize = 7;

/// The blank rows between the parts of the screen, which give way first.
const BLANKS: usize = 2;

/// The words of the send line: the key that sends and the key that changes.
const SEND_KEY: &str = "Enter to send";
const CHANGE_KEY: &str = "Esc to change";

/// The quiet row under the deny editor of a permission.
const DENY_HINT: &str = "Enter denies and asks for instructions";

// ───────────────────────────────────────────────────────────────────
// 3. THE ROOM
// ───────────────────────────────────────────────────────────────────

/// The room the screen may take at the foot of the page.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct ScreenRoom {
    /// The full width of the chat, in cells.
    pub cols: usize,
    /// The rows of the bottom region the screen stands in.
    pub rows: usize,
    /// Whether the mouse can press the screen's buttons.
    pub buttons: bool,
}

// ───────────────────────────────────────────────────────────────────
// 4. THE SCREEN
// ───────────────────────────────────────────────────────────────────

/// The question or the permission as the rows a frame draws, with what the frame showed of the
/// text. `top` is the first row of the evidence text, which scrolls when it is taller than the
/// room it is given. Called for a card that asks (`Sort::Ask`); every other sort keeps the card's
/// own path.
pub fn question_screen(
    card: &Card,
    content: &Content,
    room: ScreenRoom,
    top: usize,
    clock: Clock,
) -> CardView {
    let text_width = room.cols.saturating_sub(2).max(1);
    let outer = text_width + 2;
    let parts = Parts::measure(card, content, text_width, clock);

    // The head: who asks, the deadline beside it, and the question. It never gives way.
    let mut head = parts.who.clone();
    if let Some(deadline) = card.deadline(clock.now) {
        let ink = if deadline.last_hour {
            Tone::Stale
        } else {
            Tone::Faint
        };
        if parts.beside(&deadline.text, text_width) {
            let pad = text_width.saturating_sub(head[0].width() + deadline.text.width());
            head[0].push(" ".repeat(pad), Tone::Text);
            head[0].push(deadline.text.clone(), ink);
        } else {
            head.insert(0, Line::one(deadline.text.clone(), ink));
        }
    }
    head.extend(parts.question.iter().cloned());

    // The one text that scrolls: the action rows, then the rows of the change. A folded change
    // stands as its one row and reports nothing, since no name was drawn.
    let mut text: Vec<Cow<'_, Row>> = parts.action.iter().map(Cow::Borrowed).collect();
    let mut change_marks_names = false;
    if parts.change_label.is_some() {
        if parts.no_names {
            // The row that says why there are no names counts as the change itself.
            text.extend(parts.fold.iter().map(|line| {
                Cow::Owned(Row {
                    line: line.clone(),
                    unit: None,
                    name: Some(0),
                })
            }));
            change_marks_names = true;
        } else if card.is_opened() {
            text.extend(parts.change.patches.iter().map(Cow::Borrowed));
            change_marks_names = true;
        } else if card.is_change_folded() {
            text.extend(parts.fold.iter().map(|line| {
                Cow::Owned(Row {
                    line: line.clone(),
                    unit: None,
                    name: None,
                })
            }));
        } else {
            text.extend(parts.change.names.iter().map(Cow::Borrowed));
            change_marks_names = true;
        }
    }
    let action_declared = parts.action_label.is_some() || !parts.action.is_empty();

    // The answers with their numbers, or the one short send line in their place. A reply is drawn
    // with each of its characters named, as the card's own painter draws it.
    let chosen = card.chosen_number();
    let words_open = card.words_open();
    let over = card.is_over();
    let send_line = chosen.is_some() && !words_open && !over;
    let rows = card.rows(clock);
    let mut options: Vec<Line> = Vec::new();
    let mut places: Vec<(usize, usize, usize)> = Vec::new();
    let mut answer_buttons: Vec<CardButton> = Vec::new();
    let mut send: Vec<Line> = Vec::new();
    let mut send_button: Option<CardButton> = None;
    if send_line {
        if let Some(row) = rows.iter().find(|row| Some(row.number) == chosen) {
            let hang = 2;
            let width = text_width.saturating_sub(hang).max(1);
            let mut texts: Vec<Line> = match row.answer {
                Answer::Reply(at) => shown::rows(
                    content.replies.get(at).map_or("", String::as_str),
                    Role::Prose,
                    width,
                )
                .iter()
                .map(|row| Line::default().pieces(&row.pieces, Tone::Strong))
                .collect(),
                _ => row
                    .label
                    .rows(width, None)
                    .into_iter()
                    .map(|text| Line::one(text, Tone::Strong))
                    .collect(),
            };
            if texts.is_empty() {
                texts.push(Line::default());
            }
            // The keys stand behind the answer, on its last row when they fit there.
            let hints = [
                (format!("  {SEND_KEY}"), Tone::Strong),
                (format!("   {CHANGE_KEY}"), Tone::Quiet),
            ];
            let hints_width: usize = hints.iter().map(|(words, _)| words.width()).sum();
            let fits = texts
                .last()
                .is_some_and(|last| last.width() + hints_width <= width);
            if fits {
                for (words, ink) in hints {
                    texts.last_mut().expect("one row at least").push(words, ink);
                }
            } else {
                for words in wrap_words(&format!("{SEND_KEY}   {CHANGE_KEY}"), width) {
                    texts.push(Line::one(words, Tone::Quiet));
                }
            }
            for (at, text) in texts.iter().enumerate() {
                let lead = match at {
                    0 => "❯ ".to_string(),
                    _ => " ".repeat(hang),
                };
                let mut line = Line::one(lead, Tone::Strong);
                line.runs.extend(text.runs.iter().cloned());
                send.push(line);
            }
            if room.buttons {
                send_button = Some(CardButton {
                    act: CardAct::Send,
                    rows: (0, send.len()),
                    cells: (1, 1 + text_width),
                    live: matches!(card.enter(), Enter::Send(_)),
                    chosen: false,
                    over: false,
                    pressed: false,
                });
            }
        }
    } else {
        let numbers = card.numbers();
        for row in &rows {
            let is_chosen = chosen == Some(row.number);
            let tone = match (is_chosen, row.gate) {
                (true, _) => Tone::Strong,
                (false, Gate::Open) if !card.is_closed() => Tone::Quiet,
                (false, _) => Tone::Faint,
            };
            let indent = ANSWER_MARK + row.number.to_string().len() + 2;
            let width = text_width.saturating_sub(indent).max(1);
            let marks = (is_chosen && row.answer == Answer::Standing && !card.is_closed())
                .then_some(('‹', '›'));
            let texts: Vec<Line> = match row.answer {
                Answer::Reply(at) => shown::rows(
                    content.replies.get(at).map_or("", String::as_str),
                    Role::Prose,
                    width,
                )
                .iter()
                .map(|row| Line::default().pieces(&row.pieces, tone))
                .collect(),
                _ => row
                    .label
                    .rows(width, marks)
                    .into_iter()
                    .map(|text| match marks {
                        Some(marks) => value_marks(&text, marks, tone),
                        None => Line::one(text, tone),
                    })
                    .collect(),
            };
            let start = options.len();
            for (at, text) in texts.iter().enumerate() {
                let lead = match at {
                    0 => format!("{} {}  ", if is_chosen { "❯" } else { " " }, row.number),
                    _ => " ".repeat(indent),
                };
                let mut line = Line::one(lead, tone);
                line.runs.extend(text.runs.iter().cloned());
                options.push(line);
            }
            let end = options.len();
            places.push((row.number, start, end));
            if room.buttons {
                answer_buttons.push(CardButton {
                    act: CardAct::Answer(row.number),
                    rows: (start, end),
                    cells: (1, 1 + text_width),
                    live: numbers.contains(&row.number),
                    chosen: is_chosen,
                    over: false,
                    pressed: false,
                });
            }
        }
    }
    let tail = if send_line { &send } else { &options };

    // The line for the operator's words, open while the chosen answer takes words.
    let mut words: Vec<Line> = Vec::new();
    let mut caret: Option<(usize, usize)> = None;
    if words_open && !(over && card.words().is_empty()) {
        let width = Card::words_width(text_width);
        let wrapped = wrap_draft(card.words(), width);
        let (at, column) = draft_caret(card.words(), width, card.caret());
        let take = (at + 1).clamp(WORDS_ROWS, WORDS_ROWS_MAX);
        let first = (at + 1)
            .saturating_sub(take)
            .min(wrapped.len().saturating_sub(take));
        for index in 0..take {
            let mut line = Line::one(" ".repeat(5), Tone::Text);
            match first + index {
                0 => {
                    line.push(">", Tone::WordsMark);
                    line.push(" ", Tone::Text);
                }
                _ => line.push("  ", Tone::Text),
            }
            line.push(
                wrapped.get(first + index).map_or("", String::as_str),
                Tone::Text,
            );
            words.push(line);
        }
        if !card.is_closed() {
            caret = Some((
                at - first,
                1 + WORDS_LEAD + column.min(width.saturating_sub(1)),
            ));
        }
    }

    // The quiet row under the deny editor: Enter denies and asks for instructions.
    let permission = matches!(&card.facts().sort, Sort::Ask(ask) if ask.asks != Some(Asks::Answer));
    let deny_hint = words_open && card.chosen() == Some(Answer::No) && permission && !over;
    let hint: Vec<Line> = if deny_hint {
        vec![Line::one(DENY_HINT, Tone::Quiet)]
    } else {
        Vec::new()
    };

    // The rows each part gets. What a yes opens on never gives way: the rule, the head, the
    // answers or the send line, the words and the hint come first, in their order on the screen.
    // Then the evidence, which scrolls in what is left, then the notes and the place, dropped
    // from their tail, and last the blank rows.
    let mut left = room.rows;
    let rule_rows = left.min(1);
    left -= rule_rows;
    let head_rows = left.min(head.len());
    left -= head_rows;
    let tail_rows = left.min(tail.len());
    left -= tail_rows;
    let words_rows = left.min(words.len());
    left -= words_rows;
    let hint_rows = left.min(hint.len());
    left -= hint_rows;
    let evidence_room = left.min(text.len());
    left -= evidence_room;
    let under_wanted = parts.notes.len() + parts.place.len();
    let under_kept = left.min(under_wanted);
    left -= under_kept;
    let blanks_kept = left.min(BLANKS);

    // The evidence window, and what it drew of each part, reported exactly as the card's own
    // painter reports it: a part counts only for the rows this frame really drew.
    let ev = window(&text, evidence_room, top, false);
    let mut drawn: Vec<Drawn> = Vec::new();
    drawn.push(Drawn {
        part: Part::Question,
        width: text_width,
        of: head.len(),
        start: 0,
        end: head_rows,
    });
    if action_declared {
        let of = parts.action.len();
        drawn.push(Drawn {
            part: Part::Action,
            width: text_width,
            of,
            start: ev.view.start.min(of),
            end: ev.view.end.min(of),
        });
    }
    if parts.change_label.is_some() {
        let of = if parts.no_names {
            1
        } else {
            parts.file_count()
        };
        if let Some((start, end)) = names_drawn(&text, &ev.view) {
            drawn.push(Drawn {
                part: Part::Change,
                width: 0,
                of,
                start,
                end,
            });
        }
    }
    let kept_notes = parts.notes.len().min(under_kept);
    let kept_place = under_kept - kept_notes;
    if parts.warns && kept_notes > 0 {
        drawn.push(Drawn {
            part: Part::Warning,
            width: text_width,
            of: parts.notes.len(),
            start: 0,
            end: kept_notes,
        });
    }

    // The rows, top to bottom.
    let mut raw: Vec<Line> = Vec::new();
    if rule_rows > 0 {
        raw.push(Line::one("─".repeat(outer), Tone::Border));
    }
    raw.extend(head.iter().take(head_rows).cloned());
    let blank_a = blanks_kept.min(1);
    raw.extend(std::iter::repeat_n(Line::default(), blank_a));
    raw.extend(ev.lines.iter().cloned());
    raw.extend(parts.notes.iter().take(kept_notes).cloned());
    raw.extend(parts.place.iter().take(kept_place).cloned());
    let blank_b = blanks_kept - blank_a;
    raw.extend(std::iter::repeat_n(Line::default(), blank_b));
    let tail_start = raw.len();
    raw.extend(tail.iter().take(tail_rows).cloned());
    let words_start = raw.len();
    raw.extend(words.iter().take(words_rows).cloned());
    raw.extend(hint.iter().take(hint_rows).cloned());

    // Each row takes the width of the screen, one blank cell at each side, the rule excepted,
    // which spans the whole width.
    let mut lines: Vec<Line> = Vec::with_capacity(raw.len());
    for (at, line) in raw.into_iter().enumerate() {
        if at == 0 && rule_rows > 0 {
            lines.push(line);
            continue;
        }
        let fitted = line.fit(text_width);
        let mut whole = Line::one(" ", Tone::Text);
        whole.runs.extend(fitted.runs);
        whole.push(" ", Tone::Text);
        lines.push(whole);
    }

    // The places of the answers and of the buttons move to their rows on the screen, and a button
    // whose rows were cut is not among them.
    // A place or a button stands only while its rows were drawn: rows past the tail belong to
    // the words or the hint, so the bound is the end of the tail, not the end of the screen.
    let tail_end = tail_start + tail_rows;
    for place in &mut places {
        place.1 += tail_start;
        place.2 += tail_start;
    }
    places.retain(|(_, _, end)| *end <= tail_end);
    let mut buttons = answer_buttons;
    for button in &mut buttons {
        button.rows.0 += tail_start;
        button.rows.1 += tail_start;
    }
    if let Some(button) = &mut send_button {
        button.rows.0 += tail_start;
        button.rows.1 += tail_start;
        buttons.push(*button);
    }
    buttons.retain(|button| button.rows.1 <= tail_end);
    caret = caret
        .map(|(row, column)| (words_start + row, column))
        .filter(|(row, column)| *row < lines.len() && *column < outer);

    // The chosen answer and the send line stood whole, so a key counts for what was seen.
    let choice = rule_rows == 1
        && head_rows == head.len()
        && tail_rows == tail.len()
        && words_rows == words.len()
        && hint_rows == hint.len();
    // The answer with the permission stands whole, so it can be chosen. While the send line
    // stands in place of the options, the tail standing whole is the only evidence there is,
    // and it must not say no: a no here would lock the answer after the operator changes it.
    let standing_fits = match rows.iter().find(|row| row.answer == Answer::Standing) {
        None => true,
        Some(_) if send_line => tail_rows == tail.len(),
        Some(row) => places
            .iter()
            .any(|(number, start, end)| *number == row.number && start < end),
    };
    let command_at = (action_declared && ev.view.start >= parts.command).then_some(0);
    let names_at = (change_marks_names && action_declared).then_some(parts.action.len());

    CardView {
        boxed: false,
        // The header of the window stands over the bottom region the screen stands in.
        header: true,
        lines,
        width: outer,
        text: text_width,
        answers: places,
        buttons,
        scroll: ev.scroll,
        command_at,
        names_at,
        caret,
        frame: Frame {
            turn: card.turn(),
            parts: drawn,
            scrolls: ev.scroll.moves,
            choice,
        },
        standing_fits,
    }
}

// ───────────────────────────────────────────────────────────────────
// 5. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::super::card::{saw, Shown};
    use super::*;
    use crate::ids::{EpochMs, ItemId};
    use crate::model::{ChangedFile, RunChange};
    use crate::state::card::{
        Ask, Change, Covers, Facts, Kind, Opening, Shows, Standing, Whereabouts,
    };
    use crate::text::shown::Args;

    /// 21:14 on some day.
    const NOW: EpochMs = 20_000 * 24 * HOUR_MS + 21 * HOUR_MS + 14 * 60_000;
    const HOUR_MS: i64 = 3_600_000;

    fn clock() -> Clock {
        Clock {
            now: NOW,
            offset: |_| 0,
        }
    }

    fn facts(sort: Sort) -> Facts {
        Facts {
            item: ItemId("item".into()),
            bot: "hello".into(),
            text: "Delete last year's build folders?".into(),
            place: None,
            expires_at: Some(NOW + 4 * HOUR_MS),
            sort,
        }
    }

    /// The permission that wants to run one command and can get a standing offer.
    fn command() -> Ask {
        Ask {
            asks: Some(Asks::Approval),
            shows: Shows::Command { lines: 1 },
            masked: Some(false),
            kind: Some(Kind::Delete),
            command_kinds: Some(vec![Kind::Delete]),
            runs_in: Some(Whereabouts {
                copy: true,
                path: "~/code/shop".into(),
                branch: Some("main".into()),
            }),
            standing: Some(Standing::Offer {
                covers: Covers::Action,
                max_hours: 24,
            }),
            ..Ask::default()
        }
    }

    fn asked(ask: Ask) -> Card {
        Card::open(facts(Sort::Ask(Box::new(ask))), Opening::Asked)
    }

    /// The content of a permission that shows one command.
    fn command_content(command: &str) -> Content<'static> {
        Content {
            question: "Delete last year's build folders?".into(),
            replies: Vec::new(),
            shown: Shown::Action(Args::Command {
                command: command.into(),
                rest: Vec::new(),
            }),
            change: None,
            cut: false,
            unwritten: None,
        }
    }

    /// The content of a plain question with the replies the bot offers.
    fn question_content(question: &str, replies: &[&str]) -> Content<'static> {
        Content {
            question: question.into(),
            replies: replies.iter().map(|reply| reply.to_string()).collect(),
            shown: Shown::Nothing,
            change: None,
            cut: false,
            unwritten: None,
        }
    }

    fn room(cols: usize, rows: usize) -> ScreenRoom {
        ScreenRoom {
            cols,
            rows,
            buttons: false,
        }
    }

    /// The screen as one text, row by row.
    fn text(view: &CardView) -> String {
        view.lines
            .iter()
            .map(Line::text)
            .collect::<Vec<_>>()
            .join("\n")
    }

    /// The part a frame reports, if it reports it.
    fn part(view: &CardView, part: Part) -> Option<Drawn> {
        view.frame
            .parts
            .iter()
            .find(|drawn| drawn.part == part)
            .copied()
    }

    /// The three sizes the screen is checked at: a wide window, 80 by 24, and 60 columns.
    const SIZES: [(usize, usize); 3] = [(120, 40), (80, 24), (60, 24)];

    #[test]
    fn who_question_command_and_deadline_stand_at_each_size() {
        for (cols, rows) in SIZES {
            let card = asked(command());
            let content = command_content("rm -r dist/2025-*");
            let view = question_screen(&card, &content, room(cols, rows), 0, clock());
            let drawn = text(&view);
            assert!(
                drawn.contains("hello wants to delete"),
                "{cols}x{rows}: {drawn}"
            );
            assert!(
                drawn.contains("Delete last year's build folders?"),
                "{cols}x{rows}: {drawn}"
            );
            assert!(
                drawn.contains("rm -r dist/2025-*"),
                "{cols}x{rows}: {drawn}"
            );
            assert!(drawn.contains("Expires in 4h"), "{cols}x{rows}: {drawn}");
            // One rule on top, and no box around the rows.
            assert!(view.lines[0].text().starts_with('─'), "{cols}x{rows}");
            assert!(
                !drawn.contains('┌') && !drawn.contains('│'),
                "{cols}x{rows}"
            );
            assert!(!view.boxed);
        }
    }

    #[test]
    fn a_permission_that_opens_has_no_mark_on_any_row() {
        for (cols, rows) in SIZES {
            let card = asked(command());
            let content = command_content("rm -r dist/2025-*");
            let view = question_screen(&card, &content, room(cols, rows), 0, clock());
            let drawn = text(&view);
            assert!(!drawn.contains('❯'), "{cols}x{rows}: {drawn}");
            assert_eq!(card.chosen(), None);
            // The options stand with their numbers.
            assert!(drawn.contains("  1  Yes"), "{cols}x{rows}: {drawn}");
            assert!(drawn.contains("  3  No"), "{cols}x{rows}: {drawn}");
        }
    }

    #[test]
    fn the_deny_editor_at_80_by_24_keeps_the_four_facts_and_the_hint() {
        // The region the screen gets at 80 by 24, and the three sizes themselves.
        for (cols, rows) in [(80, 16), (120, 40), (80, 24), (60, 24)] {
            let mut card = asked(command());
            let content = command_content("rm -r dist/2025-*");
            let room = room(cols, rows);
            let view = question_screen(&card, &content, room, 0, clock());
            saw(&mut card, view);
            assert!(card.choose(3), "the deny row can always be chosen");
            assert!(card.words_open());
            let view = question_screen(&card, &content, room, 0, clock());
            let drawn = text(&view);
            assert!(
                drawn.contains("hello wants to delete"),
                "{cols}x{rows}: {drawn}"
            );
            assert!(
                drawn.contains("Delete last year's build folders?"),
                "{cols}x{rows}: {drawn}"
            );
            assert!(
                drawn.contains("rm -r dist/2025-*"),
                "{cols}x{rows}: {drawn}"
            );
            assert!(drawn.contains("Expires in 4h"), "{cols}x{rows}: {drawn}");
            assert!(
                drawn.contains("Enter denies and asks for instructions"),
                "{cols}x{rows}: {drawn}"
            );
            // The deny row carries the mark, and the line for words stands open under it.
            assert!(drawn.contains("❯ 3  No"), "{cols}x{rows}: {drawn}");
            assert!(drawn.contains('>'), "{cols}x{rows}: {drawn}");
            assert!(
                view.caret.is_some(),
                "{cols}x{rows}: the caret stands in the words"
            );
        }
    }

    #[test]
    fn a_command_taller_than_the_room_scrolls_as_today() {
        let long = (1..=40)
            .map(|at| format!("rm -r dist/2025-{at:02}*"))
            .collect::<Vec<_>>()
            .join("\n");
        let card = asked(command());
        let content = command_content(&long);
        let room = room(80, 12);
        let view = question_screen(&card, &content, room, 0, clock());
        let drawn = text(&view);
        assert!(drawn.contains("↓"), "the rows below are counted: {drawn}");
        assert!(view.scroll.moves);
        let action = part(&view, Part::Action).expect("the command is reported");
        assert!(
            action.end < action.of,
            "not drawn to its last row: {action:?}"
        );
        // Paging draws each row, and the last page reaches the end.
        let mut top = 0;
        let mut reached = false;
        for _ in 0..64 {
            let view = question_screen(&card, &content, room, top, clock());
            let action = part(&view, Part::Action).expect("the command is reported");
            if action.end >= action.of {
                reached = true;
                break;
            }
            let next = view.scroll.next;
            assert!(next > top, "paging moves on");
            top = next;
        }
        assert!(reached, "the last row is drawn on some page");
    }

    #[test]
    fn a_command_not_drawn_to_its_last_row_refuses_the_yes_through_saw() {
        let long = (1..=40)
            .map(|at| format!("rm -r dist/2025-{at:02}*"))
            .collect::<Vec<_>>()
            .join("\n");
        let mut card = asked(command());
        let content = command_content(&long);
        let room = room(80, 12);
        let view = question_screen(&card, &content, room, 0, clock());
        saw(&mut card, view);
        assert!(
            !card.choose(1),
            "a yes needs the whole command on the screen"
        );
        assert!(!card.click(1, false));
        // Page through the command; once every row was drawn, the yes opens.
        let mut top = 0;
        for _ in 0..64 {
            let view = question_screen(&card, &content, room, top, clock());
            let done = part(&view, Part::Action).is_some_and(|action| action.end >= action.of);
            let next = view.scroll.next;
            saw(&mut card, view);
            if done {
                break;
            }
            assert!(next > top, "paging moves on");
            top = next;
        }
        assert!(
            card.choose(1),
            "the whole command was drawn across the pages"
        );
    }

    #[test]
    fn the_send_line_stands_in_place_of_the_options_with_both_keys() {
        for (cols, rows) in SIZES {
            let mut card = asked(command());
            let content = command_content("rm -r dist/2025-*");
            let room = ScreenRoom {
                cols,
                rows,
                buttons: true,
            };
            let view = question_screen(&card, &content, room, 0, clock());
            saw(&mut card, view);
            assert!(card.choose(1));
            let view = question_screen(&card, &content, room, 0, clock());
            let drawn = text(&view);
            assert!(drawn.contains("❯ Yes"), "{cols}x{rows}: {drawn}");
            assert!(drawn.contains("Enter to send"), "{cols}x{rows}: {drawn}");
            assert!(drawn.contains("Esc to change"), "{cols}x{rows}: {drawn}");
            // The options are gone: no numbered row stands any more.
            assert!(!drawn.contains("  2  "), "{cols}x{rows}: {drawn}");
            assert!(view.answers.is_empty(), "no answer row to click");
            let sends: Vec<_> = view
                .buttons
                .iter()
                .filter(|button| button.act == CardAct::Send)
                .collect();
            assert_eq!(sends.len(), 1, "one button sends: {cols}x{rows}");
            assert!(sends[0].live, "the yes was read, so the button is live");
            assert!(
                view.buttons
                    .iter()
                    .all(|button| !matches!(button.act, CardAct::Answer(_))),
                "no answer button stands in place of the options"
            );
        }
    }

    #[test]
    fn the_send_line_keeps_its_cells_between_two_frames() {
        let mut card = asked(command());
        let content = command_content("rm -r dist/2025-*");
        let room = ScreenRoom {
            cols: 80,
            rows: 24,
            buttons: true,
        };
        let view = question_screen(&card, &content, room, 0, clock());
        saw(&mut card, view);
        assert!(card.choose(1));
        let first = question_screen(&card, &content, room, 0, clock());
        // The frame is seen, as the page sees it, and the next frame is drawn from that card.
        let mut seen = card.clone();
        saw(&mut seen, first.clone());
        assert_eq!(
            seen.turn(),
            card.turn(),
            "seeing the frame touches no state, so the next frame keeps its cells"
        );
        let second = question_screen(&seen, &content, room, 0, clock());
        let send = |view: &CardView| {
            view.buttons
                .iter()
                .find(|button| button.act == CardAct::Send)
                .copied()
        };
        assert_eq!(
            send(&first),
            send(&second),
            "the send line keeps its rows and its cells between frames"
        );
        assert_eq!(first.lines, second.lines, "the whole screen stands still");
    }

    #[test]
    fn a_long_option_wraps_under_its_own_text_at_60_columns() {
        let reply = "Only the code that saves the buyers most is applied to the cart page now";
        assert_eq!(reply.width(), 72);
        let ask = Ask {
            asks: Some(Asks::Answer),
            replies: vec![reply.to_string()],
            ..Ask::default()
        };
        let card = asked(ask);
        let content = question_content("How should two codes on one cart combine?", &[reply]);
        let view = question_screen(&card, &content, room(60, 24), 0, clock());
        let drawn = text(&view);
        // Every word of the option stands, none was cut.
        for word in reply.split(' ') {
            assert!(drawn.contains(word), "the word {word:?} stands: {drawn}");
        }
        // The option takes two rows, and the second hangs under its own text.
        let (_, start, end) = view.answers[0];
        assert_eq!(end - start, 2, "the option wraps to two rows: {drawn}");
        let indent = ANSWER_MARK + 1 + 2;
        let second = view.lines[start + 1].text();
        assert!(
            second.starts_with(&" ".repeat(1 + indent)),
            "the wrapped row hangs under the option's text: {second:?}"
        );
    }

    #[test]
    fn a_standing_offer_names_its_end_only_when_it_is_offered() {
        // At 60 columns the label wraps and the end stands on its own row, so the sizes that
        // keep the label on one row are the ones checked here.
        for (cols, rows) in [(120, 40), (80, 24)] {
            let card = asked(command());
            let content = command_content("rm -r dist/2025-*");
            let view = question_screen(&card, &content, room(cols, rows), 0, clock());
            let drawn = text(&view);
            assert!(
                drawn.contains("until tomorrow 21:14"),
                "{cols}x{rows}: {drawn}"
            );

            let mut ask = command();
            ask.standing = Some(Standing::None {
                because: "not-listed".into(),
            });
            let card = asked(ask);
            let view = question_screen(&card, &content, room(cols, rows), 0, clock());
            let drawn = text(&view);
            assert!(drawn.contains("Asks every time"), "{cols}x{rows}: {drawn}");
            assert!(
                !drawn.contains("until"),
                "no end is named: {cols}x{rows}: {drawn}"
            );
        }
    }

    #[test]
    fn a_masked_command_draws_masked_and_gets_no_yes() {
        for (cols, rows) in SIZES {
            let mut ask = command();
            ask.masked = Some(true);
            let mut card = asked(ask);
            let content = command_content("rm -r dist/\u{200b}2025-*");
            let room = room(cols, rows);
            let view = question_screen(&card, &content, room, 0, clock());
            let drawn = text(&view);
            assert!(
                drawn.contains("<U+200B>"),
                "{cols}x{rows}: the hidden character is named: {drawn}"
            );
            assert!(
                !drawn.contains('\u{200b}'),
                "{cols}x{rows}: the raw character never draws"
            );
            assert!(
                view.lines.iter().any(|line| line
                    .runs
                    .iter()
                    .any(|run| run.tone == Tone::Stale && run.text.contains("<U+200B>"))),
                "{cols}x{rows}: the stand-in draws in the hidden ink"
            );
            saw(&mut card, view);
            assert!(
                !card.choose(1),
                "{cols}x{rows}: a masked command gets no yes"
            );
        }
    }

    #[test]
    fn every_part_is_reported_exactly_as_it_was_drawn() {
        let change = RunChange {
            state: "read".into(),
            files: vec![
                ChangedFile {
                    path: "src/app.rs".into(),
                    status: "changed".into(),
                    added: Some(5),
                    removed: Some(1),
                    ..ChangedFile::default()
                },
                ChangedFile {
                    path: "src/lib.rs".into(),
                    status: "new".into(),
                    added: Some(3),
                    ..ChangedFile::default()
                },
            ],
            folders: Vec::new(),
            added: Some(8),
            removed: Some(1),
        };
        let mut ask = command();
        ask.change = Change::Read {
            files: 2,
            added: Some(8),
            removed: Some(1),
        };
        ask.odd_letters = true;
        let mut card = asked(ask);
        card.toggle_evidence();
        let content = Content {
            change: Some(&change),
            ..command_content("rm -r dist/2025-*")
        };

        // A roomy frame draws every part whole and reports each one whole.
        let view = question_screen(&card, &content, room(120, 40), 0, clock());
        let question = part(&view, Part::Question).expect("the question is reported");
        assert_eq!((question.start, question.end), (0, question.of));
        let action = part(&view, Part::Action).expect("the command is reported");
        assert_eq!((action.start, action.end), (0, action.of));
        let warning = part(&view, Part::Warning).expect("the warning is reported");
        assert_eq!((warning.start, warning.end), (0, warning.of));
        let reported = part(&view, Part::Change).expect("the names are reported");
        assert_eq!((reported.start, reported.end), (0, reported.of));
        assert_eq!(reported.of, 2, "the names count in files, not rows");

        // A frame too short for the notes draws none of them and reports none.
        let mut card = asked({
            let mut ask = command();
            ask.change = Change::Read {
                files: 2,
                added: Some(8),
                removed: Some(1),
            };
            ask.odd_letters = true;
            ask
        });
        card.toggle_evidence();
        let view = question_screen(&card, &content, room(80, 8), 0, clock());
        let drawn = text(&view);
        assert!(
            !drawn.contains("Some letters here only look like a to z."),
            "the note gave way: {drawn}"
        );
        assert!(
            part(&view, Part::Warning).is_none()
                || part(&view, Part::Warning).is_some_and(|warning| warning.end < warning.of),
            "a warning row that was not drawn is not reported as drawn"
        );
        // The head and the command still stand, and the yes stays locked while the warning is
        // not drawn.
        assert!(drawn.contains("hello wants to delete"), "{drawn}");
        assert!(drawn.contains("rm -r dist/2025-*"), "{drawn}");
        saw(&mut card, view);
        assert!(!card.choose(1), "the warning was not drawn, so no yes");
    }
}
