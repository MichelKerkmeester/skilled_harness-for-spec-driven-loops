// ───────────────────────────────────────────────────────────────────
// MODULE: Question Screen
// ───────────────────────────────────────────────────────────────────

//! The question and the permission as a screen in place of the input: one rule on top, then the
//! rows, no box, and a second rule at the foot with the quiet row of keys under it while nothing
//! is chosen. Who asks stands in the accent ink with the deadline beside it, then the question in
//! bold, the command, and the options with their numbers and a point after each, a chosen row
//! marked. An answer that is chosen stands as one short send line in place of the options, with
//! the key that sends and the key that changes. The whole screen stands on the page's ground.
//!
//! Every text comes from the methods of `Card` and from the measured `Parts`, never put together
//! anew, and a row a yes opens on is reported as drawn only when this frame really drew it whole,
//! exactly as the card's own painter reports it. On a conversation page a card that asks draws
//! through this screen; every other sort and every other page keeps the card's own path.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::borrow::Cow;

use unicode_width::UnicodeWidthStr;

use super::card::{
    foot_tone, names_drawn, tab_line, value_marks, window, CardAct, CardButton, CardView, Content,
    Line, Parts, Row, Tone, ANSWER_MARK,
};
use crate::state::card::{
    Answer, Card, Clock, Drawn, Enter, Esc, Frame, Gate, Kind, LastLine, Opening, Part, Sort,
};
use crate::text::draft::{draft_caret, wrap_draft};
use crate::text::shown::{self, Role};
use crate::text::{clip, wrap_words};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The rows the line for the operator's words always has, and the most it takes.
const WORDS_ROWS: usize = 2;
const WORDS_ROWS_MAX: usize = 6;

/// The cells in front of the operator's words: five blanks, the sign and a blank.
const WORDS_LEAD: usize = 7;

/// The most blank rows the screen keeps between its parts where the spare rows are not spent.
const BLANKS: usize = 2;

/// The words of the send line: the key that sends and the key that changes.
const SEND_KEY: &str = "Enter to send";
const CHANGE_KEY: &str = "Esc to change";

/// The words of the send line of a standing yes: the arrows that change the end it names.
const UNTIL_KEY: &str = "←/→ to change the end";

/// The words of the quiet row that says Enter reads on: the words the card's own key line has
/// for it, which the screen carries as one row since it draws no key line of its own.
const READ_ON_KEY: &str = "Enter Read on";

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
    question_screen_spare(card, content, room, top, clock, true)
}

/// The screen as it draws with the spare rows spent (`spare`) or without them, which is the
/// layout the funded parts are held against: the head, the answers, the evidence and the reports
/// keep the same rows either way, and only the rows left over differ.
fn question_screen_spare(
    card: &Card,
    content: &Content,
    room: ScreenRoom,
    top: usize,
    clock: Clock,
    spare: bool,
) -> CardView {
    let text_width = room.cols.saturating_sub(2).max(1);
    let outer = text_width + 2;
    let parts = Parts::measure(card, content, text_width, clock, true);

    // The head: who asks, the deadline beside it, and the question. It never gives way.
    let head = screen_head(card, &parts, text_width, clock);

    // The one text that scrolls: the action rows, then the rows of the change. A folded change
    // stands as its one row and reports nothing, since no name was drawn. The rows of a command
    // a permission would delete with stand in the error ink and bold.
    let delete = matches!(&card.facts().sort, Sort::Ask(ask) if ask.kind == Some(Kind::Delete));
    let mut text: Vec<Cow<'_, Row>> = parts
        .action
        .iter()
        .enumerate()
        .map(|(at, row)| {
            if delete && at < parts.command {
                Cow::Owned(Row {
                    line: danger(&row.line),
                    unit: row.unit,
                    name: row.name,
                })
            } else {
                Cow::Borrowed(row)
            }
        })
        .collect();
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
    let words_confirmed = card.words_confirmed();
    let over = card.is_over();
    // A batch question tab keeps its options on show with the chosen one marked, since a
    // choice there sends nothing yet. The review draws its own tail below.
    let send_line =
        chosen.is_some() && (!words_open || words_confirmed) && !over && !card.is_batch();
    let rows = card.rows(clock);
    let mut options: Vec<Line> = Vec::new();
    let mut places: Vec<(usize, usize, usize)> = Vec::new();
    let mut answer_buttons: Vec<CardButton> = Vec::new();
    let mut send: Vec<Line> = Vec::new();
    let mut send_button: Option<CardButton> = None;
    let mut change_buttons: Vec<CardButton> = Vec::new();
    // The rows and cells of the words that name the key that changes, where the keys wrapped.
    let mut change_spans: Vec<(usize, usize, usize)> = Vec::new();
    if card.on_review() {
        // One truncated row per question, then the submit line. A row click opens its
        // question again, and only the submit line sends.
        for (at, (row_text, answered)) in card.review_rows(text_width).iter().enumerate() {
            let tone = if *answered { Tone::Text } else { Tone::Stale };
            let start = options.len();
            options.push(Line::one("  ", tone).and(row_text.clone(), tone));
            if room.buttons {
                answer_buttons.push(CardButton {
                    act: CardAct::Tab(at),
                    rows: (start, start + 1),
                    cells: (1, 1 + text_width),
                    live: true,
                    chosen: false,
                    over: false,
                    pressed: false,
                });
            }
        }
        let start = options.len();
        let label = if card.submit_chosen() {
            "❯ Submit answers"
        } else {
            "  Submit answers"
        };
        // An ended card takes no answers, so its submit never looks live.
        let complete = card.batch_complete() && card.takes_answers();
        let tone = if complete { Tone::Strong } else { Tone::Faint };
        options.push(Line::one(label, tone));
        if room.buttons {
            answer_buttons.push(CardButton {
                act: CardAct::Send,
                rows: (start, start + 1),
                cells: (1, 1 + text_width),
                live: complete,
                chosen: false,
                over: false,
                pressed: false,
            });
        }
    } else if send_line {
        // The content of the send line: the words in quotes while they are confirmed, else the
        // label of the chosen answer.
        let hang = 2;
        let width = text_width.saturating_sub(hang).max(1);
        let mut texts: Vec<Line> = if words_confirmed {
            // Words that go with a no name it, so a refusal never reads as a plain reply.
            let lead = match card.chosen() {
                Some(Answer::No) => "No, ",
                _ => "",
            };
            let quoted = format!("{lead}“{}”", card.words().trim().replace('\n', " "));
            let cut = clip(&quoted, width, "…");
            vec![Line::one(cut, Tone::Strong)]
        } else if let Some(row) = rows.iter().find(|row| Some(row.number) == chosen) {
            // The end a chosen standing offer names stands in its marks, as the options draw it.
            let marks = (row.answer == Answer::Standing && !card.is_closed()).then_some(('‹', '›'));
            match row.answer {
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
                    .rows(width, marks)
                    .into_iter()
                    .map(|text| match marks {
                        Some(marks) => value_marks(&text, marks, Tone::Strong),
                        None => Line::one(text, Tone::Strong),
                    })
                    .collect(),
            }
        } else {
            Vec::new()
        };
        if texts.is_empty() {
            texts.push(Line::default());
        }
        // The keys stand behind the answer, on its last row when they fit there.
        let standing = card.chosen() == Some(Answer::Standing) && !card.is_closed();
        let between = match standing {
            true => format!("   {UNTIL_KEY}"),
            false => String::new(),
        };
        let hints = [
            (format!("  {SEND_KEY}"), Tone::Strong),
            (between.clone(), Tone::Quiet),
            (format!("   {CHANGE_KEY}"), Tone::Quiet),
        ];
        let hints_width: usize = hints.iter().map(|(words, _)| words.width()).sum();
        let fits = texts
            .last()
            .is_some_and(|last| last.width() + hints_width <= width);
        // The cells of the words that name the key that changes, in the drawn row: the row
        // opens on a blank and the two cells of the lead, so they stand three cells past
        // their place in the text.
        let mut change_cells: Option<(usize, usize)> = None;
        if fits {
            for (at, (words, ink)) in hints.iter().enumerate() {
                let before = texts.last().expect("one row at least").width();
                texts
                    .last_mut()
                    .expect("one row at least")
                    .push(words.clone(), *ink);
                if at == 2 {
                    let after = texts.last().expect("one row at least").width();
                    change_cells = Some((before + 3, after + 3));
                }
            }
        } else {
            // The keys wrap to rows of their own. The words that name the key that changes
            // carry its button cell for cell, and every other cell of the send line stays
            // the button that sends.
            // The arrows take a row of their own where the three do not stand on one.
            let all = format!("{SEND_KEY}{between}   {CHANGE_KEY}");
            let wrapped = if standing && all.width() > width {
                let mut rows = wrap_words(UNTIL_KEY, width);
                rows.extend(wrap_words(&format!("{SEND_KEY}   {CHANGE_KEY}"), width));
                rows
            } else {
                wrap_words(&all, width)
            };
            let first = texts.len();
            for words in &wrapped {
                texts.push(Line::one(words.clone(), Tone::Quiet));
            }
            change_spans = change_word_spans(&wrapped, first);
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
        if room.buttons && card.esc() == Esc::Change {
            // The words that name the key that changes carry its button, listed in front of
            // the button that sends, so a click on those words lets go of the choice and a
            // click anywhere else on the line sends. Where the keys wrapped to rows of their
            // own, the button takes only the cells of those words.
            let last = send.len().saturating_sub(1);
            let spans = match change_cells {
                Some(cells) => vec![(last, cells.0, cells.1)],
                None if change_spans.is_empty() => {
                    vec![(last, 1, send.last().map_or(1, |line| 1 + line.width()))]
                }
                None => change_spans.clone(),
            };
            for (row, from, to) in spans {
                change_buttons.push(CardButton {
                    act: CardAct::Change,
                    rows: (row, row + 1),
                    cells: (from, to),
                    live: true,
                    chosen: false,
                    over: false,
                    pressed: false,
                });
            }
        }
    } else {
        let numbers = card.numbers();
        let highlighted = card.highlighted_number();
        for row in &rows {
            let is_chosen = chosen == Some(row.number);
            let is_highlighted = highlighted == Some(row.number);
            // An option that can be chosen stands in the full ink, the chosen or highlighted one
            // in bold, and one that cannot be chosen stays faint.
            let tone = match (is_chosen, is_highlighted, row.gate) {
                (true, _, _) => Tone::Strong,
                (false, true, _) => Tone::Strong,
                (false, false, Gate::Open) if !card.is_closed() => Tone::Text,
                (false, false, _) => Tone::Faint,
            };
            let indent = ANSWER_MARK + row.number.to_string().len() + 2;
            let width = text_width.saturating_sub(indent).max(1);
            // The marks name the keys that change the end, which act on a chosen offer only.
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
            // A description stands under its reply, indented and muted, and its rows belong to
            // the reply button, so a click on it picks that reply.
            let mut texts = texts;
            if let Answer::Reply(at) = row.answer {
                if let Some(Some(description)) = content.descriptions.get(at) {
                    let room_desc = width.saturating_sub(2).max(1);
                    for row_text in wrap_words(description, room_desc) {
                        texts.push(Line::one(format!("  {row_text}"), Tone::Quiet));
                    }
                }
            }
            let start = options.len();
            for (at, text) in texts.iter().enumerate() {
                // The point takes the number's first blank, so no cell of the row moves.
                let lead = match at {
                    0 => format!(
                        "{} {}. ",
                        if is_chosen || is_highlighted {
                            "❯"
                        } else {
                            " "
                        },
                        row.number
                    ),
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

    // The line for the operator's words, open while the chosen answer takes words. Hidden while
    // the words stand confirmed on the send line.
    let mut words: Vec<Line> = Vec::new();
    let mut caret: Option<(usize, usize)> = None;
    // In the note editor the same line holds the note of this tab.
    let editing_note = card.editing_note();
    let active_text = if editing_note {
        card.note()
    } else {
        card.words()
    };
    if (words_open || editing_note)
        && (!words_confirmed || card.is_batch())
        && !(over && active_text.is_empty() && !editing_note)
    {
        let width = Card::words_width(text_width);
        let wrapped = wrap_draft(active_text, width);
        let (at, column) = draft_caret(active_text, width, card.active_caret());
        // A batch screen is measured with this line at its smallest rows, so on a batch the
        // line never grows past what the measure counted for it.
        let most = if card.is_batch() {
            WORDS_ROWS
        } else {
            WORDS_ROWS_MAX
        };
        let take = (at + 1).clamp(WORDS_ROWS, most);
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

    // The keys row. While the words are open it says what Enter does with them, which no other row
    // does, so it is funded with the words and not from the spare rows.
    let keys = keys_row(card, chosen, words_open, words_confirmed, over, text_width);
    let words_keys_wanted = usize::from(words_open && keys.is_some());

    // The line on what happens next, drawn once it carries news the rows above do not: an answer
    // out, refused or not sent, a question ended, or the words open, where it warns that they are
    // too long. In the open state without words the options and the send line already say what
    // the keys do, so the line stands back and no offer's end is named that was not offered.
    let line = card.last_line(clock);
    // A yes that is held back for a reason no other row gives names it here.
    let news = card.is_closed() || line.not_sent || card.words_too_long();
    let status: Vec<Line> = if news || (words_open && !words_confirmed) || card.holds_yes_unsaid() {
        status_rows(line, text_width)
    } else {
        Vec::new()
    };

    // The row under the words with the buttons that send the answer or let go of it, drawn as
    // the card's own painter draws that row: the mouse alone gets it, and each button stands
    // for what its key would do, so a click sends only what Enter would send. Hidden while the
    // words stand confirmed on the send line, which carries its own buttons.
    let mut foot: Vec<Line> = Vec::new();
    let mut foot_buttons: Vec<CardButton> = Vec::new();
    if room.buttons && words_open && !words_confirmed && !over && !card.is_opened() {
        let live = matches!(card.enter(), Enter::Send(_) | Enter::ConfirmWords);
        let mut line = Line::one(" ", Tone::Text);
        let mut put = |line: &mut Line, words: &str, act: CardAct, live: bool| {
            let from = 1 + line.width();
            line.push(format!("  {words}  "), foot_tone(act, live));
            foot_buttons.push(CardButton {
                act,
                rows: (0, 1),
                cells: (from, 1 + line.width()),
                live,
                chosen: false,
                over: false,
                pressed: false,
            });
        };
        put(&mut line, &card.send_words(), CardAct::Send, live);
        if card.esc() == Esc::Change {
            line.push("  ", Tone::Text);
            put(&mut line, "Change", CardAct::Change, true);
        }
        foot.push(line);
    }

    // The rows each part gets. What a yes opens on never gives way: the rule, the head, the
    // answers or the send line come first, then the line on what happens next, then the words,
    // the keys of the words and the buttons row, in their order on the screen. Then the evidence, which
    // scrolls in what is left, then the notes and the place, dropped from their tail, and last
    // the blank rows.
    let mut left = room.rows;
    let rule_rows = left.min(1);
    left -= rule_rows;
    // One fixed row for the tab row of a batch, funded before the head.
    let tab_wanted = usize::from(card.is_batch());
    let tab_rows = left.min(tab_wanted);
    left -= tab_rows;
    let head_rows = left.min(head.len());
    left -= head_rows;
    let tail_rows = left.min(tail.len());
    left -= tail_rows;
    // The words at the caret stand before a line that only says what happens next, which goes as a
    // whole where it does not fit. News keeps its rows, cut where the room ends.
    let words_kept = words.len() + words_keys_wanted + usize::from(!foot.is_empty());
    let status_kept = match left.min(status.len()) {
        _ if words_open && !news && left < status.len() + words_kept => 0,
        kept => kept,
    };
    left -= status_kept;
    let words_rows = left.min(words.len());
    left -= words_rows;
    let words_keys = left.min(words_keys_wanted);
    left -= words_keys;
    let foot_rows = left.min(foot.len());
    left -= foot_rows;
    // While the evidence is taller than the room it gets, or its file names are folded, and Enter
    // reads on, one quiet row says so. It is counted before the evidence, so the row stands
    // whenever the evidence overflows, and it goes once all was read.
    let folded = card.unread() == Some(Part::Change) && card.is_change_folded();
    let more = text.len() > left || folded;
    let read_on_rows = if matches!(card.enter(), Enter::ReadOn) && more {
        left.min(1)
    } else {
        0
    };
    left -= read_on_rows;
    let evidence_room = left.min(text.len());
    left -= evidence_room;
    let under_wanted = parts.notes.len() + parts.place.len();
    let under_kept = left.min(under_wanted);
    left -= under_kept;
    // The rows left once every part is funded, spent in the order the look wants them, each only
    // while a row is left: the keys row, the lower rule, the blank between who asks and the
    // question, the blank over the answers and the blank under the question. No spend takes a row
    // of a funded part, and where the spare rows are not spent the two blanks share what is left
    // as they did before.
    // The blank between who asks and the question stands only where the question has rows of its
    // own; the head is funded before any spend, so it stood whole whenever this blank is funded.
    let who_blank_wanted = !parts.question.is_empty();
    let (keys_rows, lower_rows, who_blank, blank_b, blank_a) = if spare {
        let spare_keys = left.min(usize::from(keys.is_some() && !words_open));
        left -= spare_keys;
        let keys_rows = words_keys + spare_keys;
        let lower_rows = left.min(1);
        left -= lower_rows;
        let who_blank = left.min(usize::from(who_blank_wanted));
        left -= who_blank;
        let blank_b = left.min(1);
        left -= blank_b;
        // With nothing between the question and the answers the two blanks would stand together.
        let between = evidence_room + read_on_rows + under_kept;
        let blank_a = left.min(1).min(between);
        (keys_rows, lower_rows, who_blank, blank_b, blank_a)
    } else {
        let blanks = left.min(BLANKS);
        (words_keys, 0, 0, blanks - blanks.min(1), blanks.min(1))
    };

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
    // The first row under the rule is the tab row.
    let mut tab_spans: Vec<(usize, usize, usize)> = Vec::new();
    if tab_rows > 0 {
        let (tabline, spans) = tab_line(card, text_width);
        tab_spans = spans;
        raw.push(tabline);
    }
    if who_blank > 0 {
        // The head stood whole, so the blank stands between who asks and the question, and the
        // head's own report counts only its own rows.
        let at = head.len() - parts.question.len();
        raw.extend(head[..at].iter().cloned());
        raw.push(Line::default());
        raw.extend(head[at..].iter().cloned());
    } else {
        raw.extend(head.iter().take(head_rows).cloned());
    }
    raw.extend(std::iter::repeat_n(Line::default(), blank_a));
    raw.extend(ev.lines.iter().cloned());
    if read_on_rows > 0 {
        raw.push(Line::one(READ_ON_KEY, Tone::Quiet));
    }
    raw.extend(parts.notes.iter().take(kept_notes).cloned());
    raw.extend(parts.place.iter().take(kept_place).cloned());
    raw.extend(std::iter::repeat_n(Line::default(), blank_b));
    let tail_start = raw.len();
    raw.extend(tail.iter().take(tail_rows).cloned());
    let words_start = raw.len();
    raw.extend(words.iter().take(words_rows).cloned());
    raw.extend(status.iter().take(status_kept).cloned());
    let foot_start = raw.len();
    raw.extend(foot.iter().take(foot_rows).cloned());
    // The lower rule closes the screen under everything but the keys row, which stands under it.
    let mut lower_at = None;
    if lower_rows > 0 {
        lower_at = Some(raw.len());
        raw.push(Line::one("─".repeat(outer), Tone::Border));
    }
    if keys_rows > 0 {
        if let Some(line) = &keys {
            raw.push(line.clone());
        }
    }

    // Each row takes the width of the screen, one blank cell at each side, the rules excepted,
    // which span the whole width.
    let mut lines: Vec<Line> = Vec::with_capacity(raw.len());
    for (at, line) in raw.into_iter().enumerate() {
        if (at == 0 && rule_rows > 0) || lower_at == Some(at) {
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
    // the words or the keys, so the bound is the end of the tail, not the end of the screen.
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
    for button in &mut change_buttons {
        button.rows.0 += tail_start;
        button.rows.1 += tail_start;
        buttons.push(*button);
    }
    if let Some(button) = &mut send_button {
        button.rows.0 += tail_start;
        button.rows.1 += tail_start;
        buttons.push(*button);
    }
    buttons.retain(|button| button.rows.1 <= tail_end);
    // The tab row stands under the rule, so its buttons take that row and the cells of each
    // tab name inside the side blanks the screen adds to every row.
    if room.buttons && tab_rows == tab_wanted {
        let stops = card.tabs();
        for (at, from, to) in tab_spans {
            buttons.push(CardButton {
                act: CardAct::Tab(at),
                rows: (rule_rows, rule_rows + 1),
                cells: (1 + from, 1 + to),
                live: true,
                chosen: stops.get(at).is_some_and(|stop| stop.current),
                over: false,
                pressed: false,
            });
        }
    }
    // The row under the words stands past the tail at the foot of the screen, so its buttons
    // keep the one row this frame really drew there.
    if foot_rows == 1 {
        for button in &mut foot_buttons {
            button.rows = (foot_start, foot_start + 1);
        }
        buttons.extend(foot_buttons);
    }
    caret = caret
        .map(|(row, column)| (words_start + row, column))
        .filter(|(row, column)| *row < lines.len() && *column < outer);

    // The chosen answer and the send line stood whole, so a key counts for what was seen.
    let choice = rule_rows == 1
        && tab_rows == tab_wanted
        && head_rows == head.len()
        && tail_rows == tail.len()
        && words_rows == words.len()
        && (words_keys == words_keys_wanted || card.chosen() != Some(Answer::No));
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

/// The head of the screen: who asks in the accent ink and bold, as the rules draw, the deadline
/// beside it as today, and the question in bold. It never gives way.
fn screen_head(card: &Card, parts: &Parts, text_width: usize, clock: Clock) -> Vec<Line> {
    let mut head: Vec<Line> = parts
        .who
        .iter()
        .map(|line| retone(line, Tone::Text, Tone::Border))
        .collect();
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
    } else if card.is_over() {
        // The question is over, so no deadline stands: the word that says how it ended takes the
        // place beside who asks.
        let word = card.title().word;
        if parts.beside(word, text_width) {
            let pad = text_width.saturating_sub(head[0].width() + word.width());
            head[0].push(" ".repeat(pad), Tone::Text);
            head[0].push(word, Tone::Stale);
        } else {
            head.insert(0, Line::one(word, Tone::Stale));
        }
    }
    head.extend(
        parts
            .question
            .iter()
            .map(|line| retone(line, Tone::Text, Tone::Strong)),
    );
    head
}

/// The row with its runs in `from` drawn in `to` instead, every other run kept as it stands.
fn retone(line: &Line, from: Tone, to: Tone) -> Line {
    let mut out = Line::default();
    for run in &line.runs {
        out.push(
            run.text.clone(),
            if run.tone == from { to } else { run.tone },
        );
    }
    out
}

/// The row of a command that deletes: every run in the error ink and bold, but a hidden
/// character's stand-in, which keeps its warning ink.
fn danger(line: &Line) -> Line {
    let mut out = Line::default();
    for run in &line.runs {
        out.push(
            run.text.clone(),
            if run.tone == Tone::Stale {
                Tone::Stale
            } else {
                Tone::Danger
            },
        );
    }
    out
}

/// The footer row of a batch screen. It names only keys this screen handles now: the arrows
/// navigate, Tab and Alt brackets move between tabs, Enter continues or submits, and Esc goes
/// back. The longest wording that fits the width stands.
fn batch_keys_row(card: &Card, text_width: usize) -> Option<Line> {
    let (full, short): (&str, &str) = if card.editing_note() {
        (
            "type your note · enter to finish · esc to cancel",
            "type note · enter done · esc cancel",
        )
    } else if card.on_review() && card.submit_chosen() {
        (
            "enter to submit · esc to change",
            "enter submit · esc change",
        )
    } else if card.on_review() {
        (
            "↑/↓ to navigate · tab for next question · enter to choose submit · esc to go back",
            "↑↓ navigate · tab next · enter choose · esc back",
        )
    } else {
        (
            "↑/↓ to navigate · tab for next question · enter to continue · esc to cancel",
            "↑↓ navigate · tab next · enter continue · esc cancel",
        )
    };
    let words = if full.width() <= text_width {
        full
    } else if short.width() <= text_width {
        short
    } else {
        return None;
    };
    Some(Line::one(words, Tone::Quiet))
}

/// The quiet row of keys under the lower rule. With a highlight and nothing chosen it names the
/// keys that move and choose it; with nothing highlighted it names the numbers that can be chosen,
/// the arrows, and Esc where it puts the card off. While the words are open it says what Enter does
/// with them. Absent while the send line stands, the card is over or Enter reads on, for the row
/// that says so stands then, and where neither wording fits the width.
fn keys_row(
    card: &Card,
    chosen: Option<usize>,
    words_open: bool,
    words_confirmed: bool,
    over: bool,
    text_width: usize,
) -> Option<Line> {
    if card.is_batch() && !over {
        return batch_keys_row(card, text_width);
    }
    if words_open && !words_confirmed && !over {
        return words_keys_row(card, text_width);
    }
    if chosen.is_some()
        || words_open
        || words_confirmed
        || over
        || matches!(card.enter(), Enter::ReadOn)
    {
        return None;
    }
    let later = card.esc() == Esc::Later;
    // With a highlight, Enter chooses it and the arrows move it.
    if card.highlighted_number().is_some() {
        let full = format!(
            "Enter to choose · ↑/↓ to move{}",
            if later { " · Esc for later" } else { "" }
        );
        let short = format!(
            "Enter choose · ↑↓ move{}",
            if later { " · Esc later" } else { "" }
        );
        let words = if full.width() <= text_width {
            full
        } else if short.width() <= text_width {
            short
        } else {
            return None;
        };
        return Some(Line::one(words, Tone::Quiet));
    }
    let numbers = card.numbers();
    let (Some(first), Some(last)) = (numbers.first(), numbers.last()) else {
        return None;
    };
    // The numbers name a range where they run without a gap, and stand with commas where only
    // some in between can be chosen.
    let named = if first == last {
        first.to_string()
    } else if numbers.len() == last - first + 1 {
        format!("{first}-{last}")
    } else {
        numbers
            .iter()
            .map(usize::to_string)
            .collect::<Vec<_>>()
            .join(", ")
    };
    let full = format!(
        "Nothing is chosen yet · {named} or ↑/↓ to choose{}",
        if later { " · Esc for later" } else { "" }
    );
    let short = format!(
        "Nothing chosen yet · {named} or ↑↓ choose{}",
        if later { " · Esc later" } else { "" }
    );
    let words = if full.width() <= text_width {
        full
    } else if short.width() <= text_width {
        short
    } else {
        return None;
    };
    Some(Line::one(words, Tone::Quiet))
}

/// The keys row while the words are open: what `Enter` does now, or that words are wanted first, and
/// what `Esc` does. Where `Enter` does something else, such as taking typed words for a yes, the
/// line on what happens next says so and only `Esc` is named here.
fn words_keys_row(card: &Card, text_width: usize) -> Option<Line> {
    let empty = card.words().trim().is_empty();
    let (long, short) = match card.enter() {
        Enter::ConfirmWords => (Some("Enter to choose"), Some("Enter choose")),
        Enter::Send(_) if card.chosen() == Some(Answer::No) => {
            (Some("Enter to send No"), Some("Enter send No"))
        }
        Enter::Nothing if empty && !card.is_closed() && card.chosen() != Some(Answer::No) => {
            (Some("Type your words"), Some("Type words"))
        }
        _ => (None, None),
    };
    let (esc, esc_short) = match card.esc() {
        Esc::Change => (Some(CHANGE_KEY), Some("Esc change")),
        Esc::Later => (Some("Esc for later"), Some("Esc later")),
        _ => (None, None),
    };
    let join =
        |parts: [Option<&str>; 2]| parts.into_iter().flatten().collect::<Vec<_>>().join(" · ");
    [
        join([long, esc]),
        join([short, esc_short]),
        join([long, None]),
    ]
    .into_iter()
    .find(|words| !words.is_empty() && words.width() <= text_width)
    .map(|words| Line::one(words, Tone::Quiet))
}

/// Whether a batch screen can hold every question, measured from the parts the screen draws
/// for each stored question alone at this width. Each question stands measured as a card of
/// its own, so its head counts whole with the rows under the question and the warning notes
/// where it warns. The review is measured from the last question parts with its own title.
/// Nothing chosen, typed, noted or read enters the measure, so no tab move can flip the
/// screen to the window or back.
fn batch_screen_fits(
    card: &Card,
    content: &Content,
    room: ScreenRoom,
    text_width: usize,
    clock: Clock,
) -> bool {
    let questions = card.stored_questions();
    let mut tallest = 0usize;
    let mut last: Option<(Card, Content)> = None;
    for (at, question) in questions.iter().enumerate() {
        let mut facts = card.facts().clone();
        facts.text = question.text.clone();
        facts.sort = Sort::Ask(Box::new(question.ask.clone()));
        // The probe stands as a batch card, so an approval question in it is measured with
        // the long refusal label the real card draws for its yes.
        facts.questions = vec![question.clone(), question.clone()];
        let probe = Card::open(facts, Opening::Asked);
        let mut shown = content.clone();
        if let Some(sub) = content.sub.get(at) {
            shown.question = sub.question.clone();
            shown.replies = sub.replies.clone();
            shown.descriptions = sub.descriptions.clone();
        } else {
            shown.question = question.text.clone();
            shown.replies = question.ask.replies.clone();
            shown.descriptions = question.ask.descriptions.clone();
        }
        let parts = Parts::measure(&probe, &shown, text_width, clock, true);
        // The rule and the tab row, then the whole head as the screen draws it.
        let mut rows = 2 + screen_head(&probe, &parts, text_width, clock).len();
        // Every option row, as the screen draws the options with nothing chosen.
        for row in probe.rows(clock) {
            let indent = ANSWER_MARK + row.number.to_string().len() + 2;
            let width = text_width.saturating_sub(indent).max(1);
            rows += match row.answer {
                Answer::Reply(reply_at) => {
                    shown::rows(
                        shown.replies.get(reply_at).map_or("", String::as_str),
                        Role::Prose,
                        width,
                    )
                    .len()
                        + shown
                            .descriptions
                            .get(reply_at)
                            .and_then(|description| description.as_deref())
                            .map_or(0, |description| {
                                wrap_words(description, width.saturating_sub(2).max(1)).len()
                            })
                }
                _ => row.label.rows(width, None).len(),
            };
        }
        // The words line at its smallest, its keys, its status row, and its button row when
        // the mouse is on.
        rows += WORDS_ROWS + 2 + usize::from(room.buttons);
        // The warning notes when the card warns.
        if parts.warns {
            rows += parts.notes.len();
        }
        // One row of the evidence when there is any.
        rows += usize::from(!parts.action.is_empty() || parts.change_label.is_some());
        tallest = tallest.max(rows);
        last = Some((probe, shown));
    }
    // The review: the rule and the tab row, its head, one truncated row per question with
    // the submit line, its keys and its status row.
    let review = match &last {
        Some((probe, shown)) => {
            let mut title = shown.clone();
            title.question = "Review your answers".to_string();
            let parts = Parts::measure(probe, &title, text_width, clock, true);
            2 + screen_head(probe, &parts, text_width, clock).len() + questions.len() + 1 + 2
        }
        None => 0,
    };
    tallest.max(review) <= room.rows
}

/// Whether the screen can hold what an answer needs, measured from the facts of the card and the
/// width alone: the rule, the whole head, every option row, the deny editor at its smallest, the
/// warning notes when the card warns, and one row of the evidence when there is any. Nothing
/// chosen, read, opened or scrolled enters the measure, so a choice, a scroll or a page never
/// switches between the screen and the window: a question the screen cannot hold takes the
/// window instead, where the card pages its question.
pub fn question_screen_fits(
    card: &Card,
    content: &Content,
    room: ScreenRoom,
    clock: Clock,
) -> bool {
    let text_width = room.cols.saturating_sub(2).max(1);
    // A batch is measured from its stored questions alone: one fixed row for the tab row, the
    // tallest question with its options and descriptions, and the review at one truncated row
    // per question. Nothing chosen, typed, noted or read enters the measure, so typing a
    // long note or moving a tab never flips the screen to the window or back.
    if card.is_batch() {
        return batch_screen_fits(card, content, room, text_width, clock);
    }
    let parts = Parts::measure(card, content, text_width, clock, true);
    // The rule and the whole head.
    let mut needed = 1 + screen_head(card, &parts, text_width, clock).len();
    // Every option row, as the screen draws the options with nothing chosen.
    for row in card.rows(clock) {
        let indent = ANSWER_MARK + row.number.to_string().len() + 2;
        let width = text_width.saturating_sub(indent).max(1);
        needed += match row.answer {
            Answer::Reply(at) => {
                shown::rows(
                    content.replies.get(at).map_or("", String::as_str),
                    Role::Prose,
                    width,
                )
                .len()
                    + content
                        .descriptions
                        .get(at)
                        .and_then(|description| description.as_deref())
                        .map_or(0, |description| {
                            wrap_words(description, width.saturating_sub(2).max(1)).len()
                        })
            }
            _ => row.label.rows(width, None).len(),
        };
    }
    // The deny editor at its smallest: two rows for words, its keys, its status row, and its button
    // row when the mouse is on.
    needed += WORDS_ROWS + 2 + usize::from(room.buttons);
    // The warning notes when the card warns.
    if parts.warns {
        needed += parts.notes.len();
    }
    // One row of the evidence when there is any.
    needed += usize::from(!parts.action.is_empty() || parts.change_label.is_some());
    needed <= room.rows
}

// ───────────────────────────────────────────────────────────────────
// 5. THE SCREEN AS THE CARD STANDS ONCE SEEN
// ───────────────────────────────────────────────────────────────────

/// The rows of the card's line on what happens next, wrapped at the screen's width: the words
/// `Not sent.` in the error tone when the line opens with them, the rest quiet, as the card's own
/// painter draws that line.
fn status_rows(line: LastLine, width: usize) -> Vec<Line> {
    let mut rows = Vec::new();
    for (at, row) in wrap_words(&line.text, width.max(1)).into_iter().enumerate() {
        match row
            .strip_prefix("Not sent.")
            .filter(|_| at == 0 && line.not_sent)
        {
            Some(rest) => rows.push(Line::one("Not sent.", Tone::Error).and(rest, Tone::Quiet)),
            None => rows.push(Line::one(row, Tone::Quiet)),
        }
    }
    rows
}

/// The cells of the words that name the key that changes, row by row, inside the wrapped hint
/// rows: each span is a row of the send line and the cells its words stand in, three cells past
/// their place in the text, for the blank and the lead the drawn row opens on. The words open at
/// `Esc` and run to the end of `change`; a wrap carries them to the next row, where they start at
/// its first cell. The arrows in front of them are no plain ascii, so the cells are measured.
fn change_word_spans(wrapped: &[String], first: usize) -> Vec<(usize, usize, usize)> {
    let mut spans = Vec::new();
    let mut open = false;
    for (at, words) in wrapped.iter().enumerate() {
        let from = if open {
            0
        } else {
            match words.find("Esc") {
                Some(byte) => byte,
                None => continue,
            }
        };
        open = true;
        // `change` is the last word of the hint, so a row that holds it ends with it.
        let end = words[from..]
            .find("change")
            .map(|byte| from + byte + "change".len());
        let to = end.unwrap_or(words.len());
        spans.push((
            first + at,
            words[..from].width() + 3,
            words[..to].width() + 3,
        ));
        if end.is_some() {
            break;
        }
    }
    spans
}

/// Draws the screen as the card stands once this frame was seen, so the gates, the inks and the
/// send line's live cells read what the frame itself shows, as the card's own painter does. The
/// frame the view carries keeps the card's own turn, so `saw` takes it exactly as before.
pub fn draw_question_screen(
    card: &Card,
    content: &Content,
    room: ScreenRoom,
    top: usize,
    clock: Clock,
) -> CardView {
    let first = question_screen(card, content, room, top, clock);
    let mut seen = card.clone();
    seen.drawn(&first.frame);
    seen.set_standing_fits(first.standing_fits);
    let mut view = question_screen(&seen, content, room, top, clock);
    view.frame.turn = card.turn();
    view
}

// ───────────────────────────────────────────────────────────────────
// 6. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::super::card::{saw, Shown};
    use super::*;
    use crate::ids::{EpochMs, ItemId};
    use crate::model::{ChangedFile, RunChange};
    use crate::state::card::{
        Ask, Asks, Change, Covers, Facts, Kind, Opening, Shows, Standing, Whereabouts,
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
            questions: Vec::new(),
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
            descriptions: Vec::new(),
            sub: Vec::new(),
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
            descriptions: Vec::new(),
            sub: Vec::new(),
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
            // The options stand with their numbers and a point after each.
            assert!(drawn.contains("  1. Yes"), "{cols}x{rows}: {drawn}");
            assert!(drawn.contains("  3. No"), "{cols}x{rows}: {drawn}");
        }
    }

    #[test]
    fn the_deny_editor_at_80_by_24_keeps_the_four_facts_and_the_keys() {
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
                drawn.contains("Enter to send No · Esc to change"),
                "{cols}x{rows}: {drawn}"
            );
            // The deny row carries the mark, and the line for words stands open under it.
            assert!(drawn.contains("❯ 3. No"), "{cols}x{rows}: {drawn}");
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
            assert!(!drawn.contains("  2. "), "{cols}x{rows}: {drawn}");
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

    #[test]
    fn the_keys_row_names_the_numbers_that_can_be_chosen() {
        let content = command_content("rm -r dist/2025-*");
        // A card once seen, so Enter no longer reads on and the keys row can stand.
        let mut card = asked(command());
        let view = question_screen(&card, &content, room(120, 40), 0, clock());
        saw(&mut card, view);
        // Every number can be chosen: the row names the range and Esc, which puts the card off.
        let drawn = text(&question_screen(&card, &content, room(120, 40), 0, clock()));
        assert!(
            drawn.contains("Nothing is chosen yet · 1-3 or ↑/↓ to choose · Esc for later"),
            "{drawn}"
        );
        // With a highlight the row names the key that chooses it and the arrows that move it.
        assert!(card.step(true));
        let drawn = text(&question_screen(&card, &content, room(120, 40), 0, clock()));
        assert!(
            drawn.contains("Enter to choose · ↑/↓ to move · Esc for later"),
            "{drawn}"
        );
        let drawn = text(&question_screen(&card, &content, room(40, 40), 0, clock()));
        assert!(
            drawn.contains("Enter choose · ↑↓ move · Esc later"),
            "{drawn}"
        );
        card.leave();
        // Where the long wording does not fit, the short one stands.
        let drawn = text(&question_screen(&card, &content, room(60, 40), 0, clock()));
        assert!(
            drawn.contains("Nothing chosen yet · 1-3 or ↑↓ choose · Esc later"),
            "{drawn}"
        );
        // The standing offer that no longer fits leaves a gap: the numbers stand with commas.
        card.set_standing_fits(false);
        let drawn = text(&question_screen(&card, &content, room(120, 40), 0, clock()));
        assert!(drawn.contains("1, 3"), "{drawn}");
        assert!(!drawn.contains("1-3"), "{drawn}");
        // One number alone is no range.
        let mut card = asked(Ask {
            masked: Some(true),
            ..command()
        });
        let view = question_screen(&card, &content, room(120, 40), 0, clock());
        saw(&mut card, view);
        assert_eq!(card.numbers(), [3]);
        let drawn = text(&question_screen(&card, &content, room(120, 40), 0, clock()));
        assert!(drawn.contains("yet · 3 or ↑/↓"), "{drawn}");
        // While Enter reads on, no keys row stands: the row that says so stands instead.
        let long = (1..=40)
            .map(|at| format!("rm -r dist/2025-{at:02}*"))
            .collect::<Vec<_>>()
            .join("\n");
        let content = command_content(&long);
        let mut card = asked(command());
        let view = question_screen(&card, &content, room(80, 12), 0, clock());
        saw(&mut card, view);
        let view = question_screen(&card, &content, room(80, 12), 0, clock());
        assert_eq!(card.enter(), Enter::ReadOn, "Enter reads on");
        let drawn = text(&view);
        assert!(drawn.contains(READ_ON_KEY), "{drawn}");
        assert!(!drawn.contains("Nothing is chosen"), "{drawn}");
        assert!(!drawn.contains("Nothing chosen"), "{drawn}");
    }

    /// While own words are typed the keys row and the button say what the next Enter does: it takes
    /// the words over to the send line, and only the send line says that it sends.
    #[test]
    fn the_keys_row_says_what_enter_does_with_own_words() {
        for (cols, rows) in [(120, 40), (80, 16), (60, 24)] {
            let reply = "Add both up";
            let content = question_content("How should two codes combine?", &[reply]);
            let ask = Ask {
                asks: Some(Asks::Answer),
                replies: vec![reply.to_string()],
                ..Ask::default()
            };
            let room = ScreenRoom {
                cols,
                rows,
                buttons: true,
            };
            let mut card = asked(ask);
            let view = question_screen(&card, &content, room, 0, clock());
            saw(&mut card, view);
            assert!(card.choose(2), "the row for own words can be chosen");
            let drawn = text(&question_screen(&card, &content, room, 0, clock()));
            assert!(
                drawn.contains("Type your words · Esc to change"),
                "{cols}x{rows}: {drawn}"
            );
            card.set_words("The best one wins".to_string(), 17);
            let view = question_screen(&card, &content, room, 0, clock());
            let drawn = text(&view);
            assert!(
                drawn.contains("Enter to choose · Esc to change"),
                "{cols}x{rows}: {drawn}"
            );
            assert!(drawn.contains("Use your words"), "{cols}x{rows}: {drawn}");
            assert!(!drawn.contains("Send your words"), "{cols}x{rows}: {drawn}");
            saw(&mut card, view);
            assert_eq!(card.press_enter(), Enter::ConfirmWords);
            assert_eq!(card.send_words(), "Send your words");
            let drawn = text(&question_screen(&card, &content, room, 0, clock()));
            assert!(drawn.contains("Enter to send"), "{cols}x{rows}: {drawn}");
        }
    }

    /// A no with words is taken over to the send line first, so its button promises to send only
    /// there, and a no without words sends at once.
    #[test]
    fn a_no_with_words_says_send_only_on_the_send_line() {
        for (cols, rows) in [(120, 40), (80, 24)] {
            let content = command_content("rm -r dist/2025-*");
            let room = ScreenRoom {
                cols,
                rows,
                buttons: true,
            };
            let mut card = asked(command());
            let view = question_screen(&card, &content, room, 0, clock());
            saw(&mut card, view);
            assert!(card.choose(3), "the no can be chosen");
            assert_eq!(card.chosen(), Some(Answer::No));
            assert_eq!(card.send_words(), "Send No");
            card.set_words("keep the newest one".to_string(), 19);
            let view = question_screen(&card, &content, room, 0, clock());
            let drawn = text(&view);
            assert!(drawn.contains("Use No"), "{cols}x{rows}: {drawn}");
            assert!(!drawn.contains("Send No"), "{cols}x{rows}: {drawn}");
            saw(&mut card, view);
            assert_eq!(card.press_enter(), Enter::ConfirmWords);
            assert_eq!(card.send_words(), "Send No");
            let drawn = text(&question_screen(&card, &content, room, 0, clock()));
            assert!(
                drawn.contains("No, “keep the newest one”  Enter to send"),
                "{cols}x{rows}: {drawn}"
            );
        }
    }

    /// The send line of a standing yes names the arrows that change its end, and the button that
    /// lets go of the choice holds exactly the words of its key, on one row and wrapped.
    #[test]
    fn a_standing_send_line_names_the_arrows() {
        for (cols, rows) in [(120, 40), (80, 24), (40, 30)] {
            let content = command_content("rm -r dist/2025-*");
            let room = ScreenRoom {
                cols,
                rows,
                buttons: true,
            };
            let mut card = asked(command());
            let view = question_screen(&card, &content, room, 0, clock());
            saw(&mut card, view);
            assert!(card.choose(2));
            let view = question_screen(&card, &content, room, 0, clock());
            let drawn = text(&view);
            assert!(
                drawn.contains("←/→ to change the end"),
                "{cols}x{rows}: {drawn}"
            );
            let words: String = view
                .buttons
                .iter()
                .filter(|button| button.act == CardAct::Change)
                .map(|button| {
                    let row = view.lines[button.rows.0].text();
                    let (from, to) = button.cells;
                    row.chars().skip(from).take(to - from).collect::<String>()
                })
                .collect();
            assert_eq!(words.trim(), "Esc to change", "{cols}x{rows}: {drawn}");
        }
    }

    #[test]
    fn the_lower_rule_never_costs_a_row_of_the_answers() {
        let content = command_content("rm -r dist/2025-*");
        // A card once seen at a roomy size, so the keys row can stand too and every spend is
        // exercised against the layout without the new rows.
        let mut card = asked(command());
        let view = question_screen(&card, &content, room(120, 40), 0, clock());
        saw(&mut card, view);
        for rows in 5..=30 {
            let room = room(120, rows);
            let with = question_screen_spare(&card, &content, room, 0, clock(), true);
            let without = question_screen_spare(&card, &content, room, 0, clock(), false);
            let at = format!("{rows} rows");
            // The head, the evidence and the frame report are funded before any spend.
            assert_eq!(with.frame.parts, without.frame.parts, "{at}");
            assert_eq!(with.frame.choice, without.frame.choice, "{at}");
            assert_eq!(with.frame.scrolls, without.frame.scrolls, "{at}");
            assert_eq!(with.scroll, without.scroll, "{at}");
            assert_eq!(
                part(&with, Part::Question),
                part(&without, Part::Question),
                "{at}"
            );
            // The answers keep their rows; their place on the screen may shift by a spent row.
            let answers = |view: &CardView| {
                view.answers
                    .iter()
                    .map(|(number, start, end)| (*number, end - start))
                    .collect::<Vec<_>>()
            };
            assert_eq!(answers(&with), answers(&without), "{at}");
        }
    }

    #[test]
    fn an_option_at_rest_has_the_full_ink() {
        let content = command_content("rm -r dist/2025-*");
        let tones = |view: &CardView, words: &str| -> Vec<Tone> {
            let line = view
                .lines
                .iter()
                .find(|line| line.text().contains(words))
                .expect("the row draws");
            // The blank edges and the padding a row is fitted with carry no ink of the row.
            line.runs
                .iter()
                .filter(|run| !run.text.trim().is_empty())
                .map(|run| run.tone)
                .collect()
        };
        // A card once seen at a roomy size, so every answer that can be chosen stands open.
        let mut card = asked(command());
        let view = question_screen(&card, &content, room(120, 40), 0, clock());
        saw(&mut card, view);
        // An option that can be chosen stands in the full ink, not the quiet one.
        let view = question_screen(&card, &content, room(120, 40), 0, clock());
        assert!(
            tones(&view, "1. Yes")
                .iter()
                .all(|tone| *tone == Tone::Text),
            "the yes stands in the full ink: {view:?}"
        );
        assert!(
            tones(&view, "3. No").iter().all(|tone| *tone == Tone::Text),
            "the no stands in the full ink: {view:?}"
        );
        // One that cannot be chosen stays faint: the standing offer that no longer fits.
        card.set_standing_fits(false);
        let view = question_screen(&card, &content, room(120, 40), 0, clock());
        assert!(
            tones(&view, "2. Needs more room")
                .iter()
                .all(|tone| *tone == Tone::Faint),
            "the standing offer that no longer fits stays faint: {view:?}"
        );
        assert!(
            tones(&view, "1. Yes")
                .iter()
                .all(|tone| *tone == Tone::Text),
            "the yes next to it keeps the full ink: {view:?}"
        );
        // The chosen one stays strong.
        let mut card = asked(command());
        let view = question_screen(&card, &content, room(120, 40), 0, clock());
        saw(&mut card, view);
        assert!(card.choose(3));
        let view = question_screen(&card, &content, room(120, 40), 0, clock());
        assert!(
            tones(&view, "❯ 3. No")
                .iter()
                .all(|tone| *tone == Tone::Strong),
            "the chosen row stays strong: {view:?}"
        );
    }

    #[test]
    fn a_delete_command_stands_in_the_error_ink() {
        let content = command_content("rm -r dist/2025-*");
        // The inks of the runs that carry words, without the blank edges and padding a row is
        // fitted with.
        let inks = |line: &Line| -> Vec<Tone> {
            line.runs
                .iter()
                .filter(|run| !run.text.trim().is_empty())
                .map(|run| run.tone)
                .collect()
        };
        let command_line = |view: &CardView, words: &str| -> Line {
            view.lines
                .iter()
                .find(|line| line.text().contains(words))
                .expect("the command draws")
                .clone()
        };
        // The permission to delete draws its command in the error ink and bold.
        let card = asked(command());
        let view = question_screen(&card, &content, room(120, 40), 0, clock());
        let line = command_line(&view, "rm -r dist/2025-*");
        assert!(
            inks(&line).iter().all(|tone| *tone == Tone::Danger),
            "the command stands in the error ink: {line:?}"
        );
        // Another kind keeps its ink.
        let mut ask = command();
        ask.kind = Some(Kind::Deploy);
        let card = asked(ask);
        let view = question_screen(&card, &content, room(120, 40), 0, clock());
        let line = command_line(&view, "rm -r dist/2025-*");
        assert!(
            inks(&line).iter().all(|tone| *tone != Tone::Danger),
            "another kind keeps its ink: {line:?}"
        );
        // A hidden character's stand-in keeps its warning ink among the error rows.
        let mut ask = command();
        ask.masked = Some(true);
        let card = asked(ask);
        let masked = command_content("rm -r dist/\u{200b}2025-*");
        let view = question_screen(&card, &masked, room(120, 40), 0, clock());
        let line = command_line(&view, "<U+200B>");
        assert!(
            inks(&line).contains(&Tone::Stale),
            "the stand-in keeps its warning ink: {line:?}"
        );
        assert!(
            inks(&line)
                .iter()
                .filter(|tone| **tone != Tone::Stale)
                .all(|tone| *tone == Tone::Danger),
            "the rest of the command stands in the error ink: {line:?}"
        );
    }
}
