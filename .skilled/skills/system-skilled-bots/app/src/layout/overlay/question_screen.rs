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

use unicode_width::{UnicodeWidthChar, UnicodeWidthStr};

use super::card::{
    foot_tone, names_drawn, settled, tab_line, value_marks, window, CardAct, CardButton, CardView,
    Content, Line, Parts, Row, Sight, Tone, Unit, ANSWER_MARK,
};
use crate::state::card::{
    Answer, Card, Clock, Drawn, Enter, Esc, Frame, Gate, Kind, LastLine, Opening, Part,
    Row as AnswerRow, Sort,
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

/// The widest text on which a description stands beside its option, which saves the rows a wide
/// window has to spare.
const BESIDE_UP_TO: usize = 100;

/// The fewest cells a description gets beside its option before it goes under it.
const DESCRIPTION_MIN: usize = 24;

/// The words of the send line while answers stand below the last row drawn.
const SEND_LATER_KEY: &str = "↓ to read on before you send";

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
    let review = card.on_review();
    let narrow = text_width <= BESIDE_UP_TO;
    let head = screen_head(card, &parts, text_width, clock);
    let question_rows = if review { 0 } else { parts.question.len() };
    let who_rows = head.len() - question_rows;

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

    // The Send screen reads every answer back where the evidence scrolls, so a set taller than
    // the room moves under the arrows and is never cut away. The blank rows between the
    // questions go first.
    let evidence_rows = text.len();
    let mut owners: Vec<usize> = Vec::new();
    if review {
        let spaced = review_list(card, content, text_width, true);
        // The rule, the tab row, the send line, the lower rule and two blank rows.
        let list = if !narrow && head.len() + spaced.len() + 6 <= room.rows {
            spaced
        } else {
            review_list(card, content, text_width, false)
        };
        for (at, (question, line)) in list.into_iter().enumerate() {
            owners.push(question);
            text.push(Cow::Owned(Row {
                line,
                unit: Some(Unit::Action(evidence_rows + at)),
                name: None,
            }));
        }
    }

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
    let mut send_buttons: Vec<CardButton> = Vec::new();
    let column = label_column(content, text_width);
    if review {
        // The send line stands under the answers once the last of them is drawn.
    } else if send_line {
        // The content of the send line: the chosen answer with its number, or the words in
        // quotes while they are confirmed, and what a chosen reply means under it.
        let number = chosen.unwrap_or(1);
        let hang = ANSWER_MARK + number.to_string().len() + 2;
        let width = text_width.saturating_sub(hang).max(1);
        let texts: Vec<Line> = if words_confirmed {
            // Words that go with a no name it, so a refusal never reads as a plain reply.
            let lead = match card.chosen() {
                Some(Answer::No) => "No, ",
                _ => "",
            };
            let quoted = format!("{lead}“{}”", card.words().trim().replace('\n', " "));
            let cut = clip(&quoted, width, "…");
            vec![Line::one(cut, Tone::Picked)]
        } else if let Some(row) = rows.iter().find(|row| Some(row.number) == chosen) {
            // The end a chosen standing offer names stands in its marks, as the options draw it.
            let marks = (row.answer == Answer::Standing && !card.is_closed()).then_some(('‹', '›'));
            option_texts(content, row, width, None, Tone::Picked, marks)
        } else {
            Vec::new()
        };
        for (at, text) in texts.iter().enumerate() {
            let lead = match at {
                0 => format!("❯ {number}. "),
                _ => " ".repeat(hang),
            };
            let mut line = Line::one(lead, Tone::Picked);
            line.runs.extend(text.runs.iter().cloned());
            send.push(line);
        }
        // The keys stand on their own row under the answer.
        let changes = card.esc() == Esc::Change;
        let standing = card.chosen() == Some(Answer::Standing) && !card.is_closed();
        // The key that sends is named only while Enter sends. Where it would do nothing, the
        // line on what happens next says why.
        let sends = matches!(card.enter(), Enter::Send(_));
        let keys = [
            sends.then_some(SEND_KEY),
            standing.then_some(UNTIL_KEY),
            changes.then_some(CHANGE_KEY),
        ];
        let all = keys.into_iter().flatten().collect::<Vec<_>>().join("   ");
        let wrapped = if all.is_empty() {
            Vec::new()
        } else if all.width() <= width {
            vec![all]
        } else if standing {
            // The arrows take a row of their own where the keys do not stand on one.
            let mut rows = wrap_words(UNTIL_KEY, width);
            let rest = [sends.then_some(SEND_KEY), changes.then_some(CHANGE_KEY)];
            let rest = rest.into_iter().flatten().collect::<Vec<_>>().join("   ");
            rows.extend(wrap_words(&rest, width));
            rows
        } else {
            wrap_words(&all, width)
        };
        let answer_rows = send.len();
        for words in &wrapped {
            let mut line = Line::one(" ".repeat(hang), Tone::Quiet);
            match words.strip_prefix(SEND_KEY) {
                Some(rest) => {
                    line.push(SEND_KEY, Tone::Strong);
                    line.push(rest, Tone::Quiet);
                }
                None => line.push(words.clone(), Tone::Quiet),
            }
            send.push(line);
        }
        for line in &mut send {
            line.band = true;
        }
        if room.buttons {
            // Only the answer's own rows and the words that name sending send. The marks of a
            // standing end name the arrows, so a click on them does nothing.
            let mut sending: Vec<(usize, usize, usize)> = Vec::new();
            for (row, line) in send.iter().take(answer_rows).enumerate() {
                let marks: &[char] = if standing { &['‹', '›'] } else { &[] };
                sending.extend(
                    cells_without(&line.text(), marks, text_width)
                        .into_iter()
                        .map(|(from, to)| (row, from, to)),
                );
            }
            if sends {
                sending.extend(word_spans(&wrapped, answer_rows, 1 + hang, "Enter", "send"));
            }
            for (row, from, to) in sending {
                send_buttons.push(line_button(CardAct::Send, row, (from, to), sends));
            }
            if changes {
                for (row, from, to) in word_spans(&wrapped, answer_rows, 1 + hang, "Esc", "change")
                {
                    send_buttons.push(line_button(CardAct::Change, row, (from, to), true));
                }
            }
        }
    } else {
        let numbers = card.numbers();
        let highlighted = card.highlighted_number();
        for row in &rows {
            let is_chosen = chosen == Some(row.number);
            let is_highlighted = highlighted == Some(row.number);
            // An option that can be chosen stands in the full ink, the highlighted one in bold,
            // the chosen one in the accent, and one that cannot be chosen stays faint.
            let tone = match (is_chosen, is_highlighted, row.gate) {
                (true, _, _) => Tone::Picked,
                (false, true, _) => Tone::Strong,
                (false, false, Gate::Open) if !card.is_closed() => Tone::Text,
                (false, false, _) => Tone::Faint,
            };
            let indent = ANSWER_MARK + row.number.to_string().len() + 2;
            let width = text_width.saturating_sub(indent).max(1);
            // The marks name the keys that change the end, which act on a chosen offer only.
            let marks = (is_chosen && row.answer == Answer::Standing && !card.is_closed())
                .then_some(('‹', '›'));
            // A description's rows belong to the reply's button, so a click on it picks it.
            let texts = option_texts(content, row, width, column, tone, marks);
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
    // The send line of the Send screen. An ended card takes no answers, so it has none.
    let sends = review && matches!(card.enter(), Enter::Send(_));
    if review && !over {
        let mut line = Line::one("  ", Tone::Quiet);
        if sends {
            line.push(SEND_KEY, Tone::Strong);
            line.push("   ", Tone::Quiet);
        } else if !card.is_closed() && !card.last_line(clock).not_sent {
            // No line on what happens next covers this, so the send line says it.
            let why = match card.unanswered_required().is_empty() {
                true => "The words of one answer are too long.",
                false => "A required question has no answer.",
            };
            line.push(why, Tone::Stale);
            line.push("   ", Tone::Quiet);
        }
        if card.esc() == Esc::Change {
            line.push(CHANGE_KEY, Tone::Quiet);
        }
        line.band = true;
        send.push(line);
    }
    let tail = if send_line || review { &send } else { &options };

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
        && !review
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
    if room.buttons && words_open && !words_confirmed && !over && !review && !card.is_opened() {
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
    // the keys of the words and the buttons row, in their order on the screen. The warnings and
    // the place are funded before the evidence, which scrolls in what is left, so no long text
    // takes their rows. Then the other notes, dropped from their tail, and last the blank rows.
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
    let kept_place = left.min(parts.place.len());
    left -= kept_place;
    // The warnings come before the evidence too, but leave it a row and the mark that it goes on.
    let warning_rows = if parts.warns {
        left.saturating_sub(text.len().min(2))
            .min(parts.notes.len())
    } else {
        0
    };
    left -= warning_rows;
    // While the evidence is taller than the room it gets, or its file names are folded, and Enter
    // reads on, one quiet row says so. It is counted before the evidence, so the row stands
    // whenever the evidence overflows, and it goes once all was read.
    let folded = card.unread() == Some(Part::Change) && card.is_change_folded();
    let more = text.len() > left || folded;
    // The text keeps a row before the mark that it goes on.
    let read_on_rows = if matches!(card.enter(), Enter::ReadOn) && more {
        usize::from(left > 1 || (left == 1 && text.is_empty()))
    } else {
        0
    };
    left -= read_on_rows;
    let evidence_room = left.min(text.len());
    left -= evidence_room;
    let other_notes = if parts.warns {
        0
    } else {
        left.min(parts.notes.len())
    };
    left -= other_notes;
    let kept_notes = warning_rows + other_notes;
    let under_kept = kept_notes + kept_place;
    // The rows left once every part is funded, spent in the order the look wants them, each only
    // while a row is left: the keys row, the lower rule, the blank under the tab row, the blank
    // over the answers and the blank under the question. No spend takes a row of a funded part,
    // and where the spare rows are not spent the two blanks share what is left as they did
    // before. The rows no blank takes stay with the transcript above the screen.
    // No blank stands under the row that names who asks: the question or the tab row of a batch
    // follows it directly, at every size. The blank over the answers stands only where what a yes
    // rests on stands between the question and them: on the Send screen over its send line, and
    // around the command, the place or the evidence a card carries there. A plain question draws
    // its answers directly under its text.
    let over_wanted = review || !text.is_empty();
    let (keys_rows, lower_rows, tab_blank, blank_b, blank_a, keys_gap) = if spare {
        let spare_keys = left.min(usize::from(keys.is_some() && !words_open));
        left -= spare_keys;
        let keys_rows = words_keys + spare_keys;
        let lower_rows = left.min(1);
        left -= lower_rows;
        let tab_blank = left.min(tab_rows);
        left -= tab_blank;
        let blank_b = if over_wanted { left.min(1) } else { 0 };
        left -= blank_b;
        // With nothing between the question and the answers the two blanks would stand together.
        let between = evidence_room + read_on_rows + under_kept;
        let blank_a = if over_wanted && !review {
            left.min(1).min(between)
        } else {
            0
        };
        left -= blank_a;
        // The keys row keeps a blank between itself and the page's own rows under the screen.
        let keys_gap = left.min(keys_rows.min(lower_rows));
        (keys_rows, lower_rows, tab_blank, blank_b, blank_a, keys_gap)
    } else {
        let blanks = if over_wanted { left.min(BLANKS) } else { 0 };
        (words_keys, 0, 0, blanks - blanks.min(1), blanks.min(1), 0)
    };

    // The evidence window, and what it drew of each part, reported exactly as the card's own
    // painter reports it: a part counts only for the rows this frame really drew.
    let ev = window(&text, evidence_room, top, None, text_width);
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
    // Who asks, then the tab row of a batch, then the question.
    let mut tab_spans: Vec<(usize, usize, usize)> = Vec::new();
    let mut tab_at = 0;
    raw.extend(head.iter().take(who_rows.min(head_rows)).cloned());
    if tab_rows > 0 {
        let (tabline, spans) = tab_line(card, text_width);
        tab_spans = spans;
        tab_at = raw.len();
        raw.push(tabline);
    }
    raw.extend(std::iter::repeat_n(Line::default(), tab_blank));
    raw.extend(
        head.iter()
            .take(head_rows)
            .skip(who_rows)
            .take(question_rows)
            .cloned(),
    );
    raw.extend(std::iter::repeat_n(Line::default(), blank_a));
    let ev_start = raw.len();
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
            raw.extend(std::iter::repeat_n(Line::default(), keys_gap));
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
        whole.band = fitted.band;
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
    for mut button in send_buttons {
        button.rows.0 += tail_start;
        button.rows.1 += tail_start;
        buttons.push(button);
    }
    buttons.retain(|button| button.rows.1 <= tail_end);
    // A click on an answer of the Send screen opens its question again.
    if room.buttons && review {
        let shown = ev.view.start..ev.view.end;
        // The count of the rows above takes the first row of a scrolled list.
        let first = ev_start + usize::from(ev.view.above);
        let mut last: Option<usize> = None;
        for (row, at) in shown.enumerate() {
            // The blank between two questions belongs to neither.
            let question = at
                .checked_sub(evidence_rows)
                .filter(|_| !text[at].line.text().trim().is_empty())
                .and_then(|at| owners.get(at));
            let Some(&question) = question else {
                continue;
            };
            let row = first + row;
            match buttons.last_mut() {
                Some(button) if last == Some(question) => button.rows.1 = row + 1,
                _ => buttons.push(CardButton {
                    act: CardAct::Tab(question),
                    rows: (row, row + 1),
                    cells: (1, 1 + text_width),
                    live: true,
                    chosen: false,
                    over: false,
                    pressed: false,
                }),
            }
            last = Some(question);
        }
    }
    // The tab row stands under the rule, so its buttons take that row and the cells of each
    // tab name inside the side blanks the screen adds to every row.
    if room.buttons && tab_rows == tab_wanted {
        let stops = card.tabs();
        for (at, from, to) in tab_spans {
            buttons.push(CardButton {
                act: CardAct::Tab(at),
                rows: (tab_at, tab_at + 1),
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

    // On the Send screen the send waits for the last answer, and the send line says so, since an
    // Enter that does nothing must not name itself as the key that sends.
    let unread_answers = review && ev.view.end < text.len();
    if unread_answers && sends && tail_rows > 0 {
        let row = &mut lines[tail_start];
        let mut said = Line::one(" ", Tone::Text).and("  ", Tone::Quiet);
        said.push(SEND_LATER_KEY, Tone::Quiet);
        if card.esc() == Esc::Change {
            said.push(format!("   {CHANGE_KEY}"), Tone::Quiet);
        }
        said.band = true;
        *row = said.fit(outer);
    }
    // On the Send screen too only the words that name a key press it, and nothing sends while
    // answers are unread or cannot go.
    if room.buttons && review && !over && tail_rows > 0 {
        let row = lines[tail_start].text();
        let cells = |words: &str| {
            let from = row[..row.find(words)?].width();
            Some((from, from + words.width()))
        };
        let send = (sends && !unread_answers)
            .then(|| cells(SEND_KEY))
            .flatten()
            .map(|cells| (CardAct::Send, cells));
        let change = (card.esc() == Esc::Change)
            .then(|| cells(CHANGE_KEY))
            .flatten()
            .map(|cells| (CardAct::Change, cells));
        for (act, cells) in send.into_iter().chain(change) {
            buttons.push(line_button(act, tail_start, cells, true));
        }
    }

    // The chosen answer and the send line stood whole, so a key counts for what was seen.
    let whole = !unread_answers
        && rule_rows == 1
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
    let mut sight = Sight::default();
    sight.look(&ev.view, ev.room, 0..parts.action.len(), parts.command);
    let command_at =
        (action_declared && (ev.view.start >= parts.command || sight.unseen)).then_some(0);
    let names_at = (change_marks_names && action_declared).then_some(parts.action.len());

    // What a yes rests on stood whole: the deadline and the question, the answers or the send
    // line, the place and at least the way to the text that scrolls.
    let yes_fits = head_rows == head.len()
        && tail_rows == tail.len()
        && kept_place == parts.place.len()
        && (text.is_empty() || evidence_room > 0)
        && !sight.no_yes;
    let approves = matches!(card.chosen(), Some(Answer::Yes | Answer::Standing));
    let choice = (whole && !(approves && (sight.unseen || !yes_fits))).then(|| card.choice());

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
        yes_fits,
        lets_go: false,
    }
}

/// The head of the screen: who asks in the accent ink and bold, as the rules draw, the deadline
/// beside it as today, and the question in bold. It never gives way.
fn screen_head(card: &Card, parts: &Parts, text_width: usize, clock: Clock) -> Vec<Line> {
    let who = card.who();
    let mut head: Vec<Line> = if card.is_batch() && who.ends_with(" asks") {
        // A batch says how many questions it asks.
        let count = card.question_count();
        wrap_words(&format!("{who} {count} questions"), text_width)
            .into_iter()
            .map(|row| Line::one(row, Tone::Border))
            .collect()
    } else {
        parts
            .who
            .iter()
            .map(|line| retone(line, Tone::Text, Tone::Border))
            .collect()
    };
    if let Some(deadline) = card.deadline(clock.now) {
        let ink = if deadline.last_hour {
            Tone::Stale
        } else {
            Tone::Faint
        };
        if beside(&head, &deadline.text, text_width) {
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
        if beside(&head, word, text_width) {
            let pad = text_width.saturating_sub(head[0].width() + word.width());
            head[0].push(" ".repeat(pad), Tone::Text);
            head[0].push(word, Tone::Stale);
        } else {
            head.insert(0, Line::one(word, Tone::Stale));
        }
    }
    // The Send screen reads each question back with its answer, so none stands over them.
    if !card.on_review() {
        head.extend(
            parts
                .question
                .iter()
                .map(|line| retone(line, Tone::Text, Tone::Strong)),
        );
    }
    head
}

/// Whether the words at the right fit on the one row of who asks.
fn beside(head: &[Line], words: &str, width: usize) -> bool {
    head.len() == 1 && head[0].width() + 2 + words.width() <= width
}

/// The rows of a bot's own words, each of its characters named, in one ink.
fn said_rows(words: &str, width: usize, tone: Tone) -> Vec<Line> {
    shown::rows(words, Role::Prose, width.max(1))
        .iter()
        .map(|row| Line::default().pieces(&row.pieces, tone))
        .collect()
}

/// The column the descriptions start in, counted from the labels, where they stand beside: the
/// widest label that has one, over every question of the card, so no tab move shifts it. Absent
/// on a wide window and where a label leaves a description too few cells.
fn label_column(content: &Content, text_width: usize) -> Option<usize> {
    if text_width > BESIDE_UP_TO {
        return None;
    }
    let questions: Vec<(&[String], &[Option<String>])> = if content.sub.is_empty() {
        vec![(&content.replies, &content.descriptions)]
    } else {
        content
            .sub
            .iter()
            .map(|sub| (sub.replies.as_slice(), sub.descriptions.as_slice()))
            .collect()
    };
    let mut column = 0;
    for (replies, descriptions) in questions {
        for (reply, description) in replies.iter().zip(descriptions) {
            if description.is_some() {
                let rows = said_rows(reply, usize::from(u16::MAX), Tone::Text);
                if rows.len() != 1 {
                    return None;
                }
                column = column.max(rows[0].width());
            }
        }
    }
    let lead = ANSWER_MARK + 3;
    (column > 0 && lead + column + 2 + DESCRIPTION_MIN <= text_width).then_some(column)
}

/// A label with what it means: beside it from `column`, else in the rows under it.
fn described(
    mut label: Vec<Line>,
    description: Option<&str>,
    width: usize,
    column: Option<usize>,
) -> Vec<Line> {
    let Some(description) = description else {
        return label;
    };
    match column {
        Some(column) if label.len() == 1 && label[0].width() <= column => {
            let gap = column + 2 - label[0].width();
            let rows = said_rows(description, width.saturating_sub(column + 2), Tone::Quiet);
            for (at, row) in rows.into_iter().enumerate() {
                if at > 0 {
                    label.push(Line::default());
                }
                let lead = if at == 0 { gap } else { column + 2 };
                let line = &mut label[at];
                line.push(" ".repeat(lead), Tone::Quiet);
                line.runs.extend(row.runs);
            }
        }
        _ => label.extend(said_rows(description, width, Tone::Quiet)),
    }
    label
}

/// The rows of one option after its number: its label and, for a reply that says what it means,
/// its description. The draw and the measures share it, so they count the same rows.
fn option_texts(
    content: &Content,
    row: &AnswerRow,
    width: usize,
    column: Option<usize>,
    tone: Tone,
    marks: Option<(char, char)>,
) -> Vec<Line> {
    match row.answer {
        Answer::Reply(at) => described(
            said_rows(
                content.replies.get(at).map_or("", String::as_str),
                width,
                tone,
            ),
            content.descriptions.get(at).and_then(Option::as_deref),
            width,
            column,
        ),
        _ => row
            .label
            .rows(width, marks)
            .into_iter()
            .map(|text| match marks {
                Some(marks) => value_marks(&text, marks, tone),
                None => Line::one(text, tone),
            })
            .collect(),
    }
}

/// Every question of a batch in full with its answer, the number, the description and the note,
/// each row beside the index of its question. `spaced` keeps a blank between two questions.
fn review_list(
    card: &Card,
    content: &Content,
    text_width: usize,
    spaced: bool,
) -> Vec<(usize, Line)> {
    let column = label_column(content, text_width);
    let mut list = Vec::new();
    for (at, row) in card.review_rows().into_iter().enumerate() {
        if spaced && at > 0 {
            list.push((at - 1, Line::default()));
        }
        let mut lines = said_rows(&row.question, text_width, Tone::Strong);
        let lead = match row.number {
            Some(number) => format!("  {number}. "),
            None => "  ".to_string(),
        };
        let width = text_width.saturating_sub(lead.width()).max(1);
        let tone = if row.answered {
            Tone::Picked
        } else {
            Tone::Quiet
        };
        let answer = described(
            said_rows(&row.label, width, tone),
            row.description.as_deref(),
            width,
            column,
        );
        for (n, text) in answer.into_iter().enumerate() {
            let lead = match n {
                0 => lead.clone(),
                _ => " ".repeat(lead.width()),
            };
            let mut line = Line::one(lead, tone);
            line.runs.extend(text.runs);
            lines.push(line);
        }
        if let Some(note) = &row.note {
            let hang = " ".repeat(lead.width());
            for text in said_rows(&format!("note: “{note}”"), width, Tone::Quiet) {
                let mut line = Line::one(hang.clone(), Tone::Quiet);
                line.runs.extend(text.runs);
                lines.push(line);
            }
        }
        list.extend(lines.into_iter().map(|line| (at, line)));
    }
    list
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

/// The footer row of a batch screen: how many questions hold an answer, that nothing has left yet
/// and the keys that work now. The longest wording that fits the width stands. The Send screen
/// has none, since its send line names its keys.
fn batch_keys_row(card: &Card, text_width: usize) -> Option<Line> {
    if card.on_review() {
        return None;
    }
    if card.editing_note() {
        let full = "type your note · enter to finish · esc to cancel";
        let short = "type note · enter done · esc cancel";
        return [full, short]
            .into_iter()
            .find(|words| words.width() <= text_width)
            .map(|words| Line::one(words, Tone::Quiet));
    }
    let answered = card
        .tabs()
        .iter()
        .filter(|stop| !stop.review && stop.answered)
        .count();
    let count = format!("{answered} of {} answered", card.question_count());
    // On the last question with every required answer given, Tab is the way to the Send screen
    // and Enter is not, so Enter is not named for it.
    let to_send = card.tab() + 1 == card.question_count() && card.unanswered_required().is_empty();
    let (tab, tab_short) = match to_send {
        true => ("Tab for the Send screen", "Tab to send"),
        false => ("Tab for the next question", "Tab next"),
    };
    let (long, short) = match card.enter() {
        Enter::Advance if to_send => (String::new(), String::new()),
        Enter::Nothing if to_send && card.chosen().is_some() => (String::new(), String::new()),
        Enter::Advance => ("Enter to continue".to_string(), "Enter next".to_string()),
        Enter::Choose(_) => (
            "Enter to choose · ↑/↓ to move".to_string(),
            "Enter choose · ↑↓ move".to_string(),
        ),
        Enter::ConfirmWords => ("Enter to choose".to_string(), "Enter choose".to_string()),
        _ if card.words_open() => ("Type your words".to_string(), "Type words".to_string()),
        _ => {
            let named = named_numbers(&card.numbers());
            (
                format!("{named} or ↑/↓ to choose"),
                format!("{named} or ↑/↓ choose"),
            )
        }
    };
    let (esc, esc_short) = match card.esc() {
        Esc::Change => (CHANGE_KEY, "Esc change"),
        _ => ("Esc for later", "Esc later"),
    };
    let join = |parts: &[&str]| {
        parts
            .iter()
            .filter(|part| !part.is_empty())
            .copied()
            .collect::<Vec<_>>()
            .join(" · ")
    };
    [
        join(&[&count, "nothing is sent yet", &long, tab, esc]),
        join(&[&count, "nothing sent", &short, tab_short, esc]),
        join(&[&count, &short, tab_short, esc_short]),
        join(&[&count, tab_short, esc_short]),
    ]
    .into_iter()
    .find(|words| words.width() <= text_width)
    .map(|words| Line::one(words, Tone::Quiet))
}

/// The numbers that can be chosen: a range where they run without a gap, and commas where only
/// some in between can be chosen.
fn named_numbers(numbers: &[usize]) -> String {
    match numbers {
        [first, .., last] if last - first + 1 == numbers.len() => format!("{first}-{last}"),
        _ => numbers
            .iter()
            .map(usize::to_string)
            .collect::<Vec<_>>()
            .join(", "),
    }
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
    if numbers.is_empty() {
        return None;
    }
    let named = named_numbers(&numbers);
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
/// where it warns.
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
        let column = label_column(&shown, text_width);
        for row in probe.rows(clock) {
            let indent = ANSWER_MARK + row.number.to_string().len() + 2;
            let width = text_width.saturating_sub(indent).max(1);
            rows += option_texts(&shown, &row, width, column, Tone::Text, None).len();
        }
        // The words line at its smallest, its keys, its status row, and its button row when
        // the mouse is on.
        rows += WORDS_ROWS + 2 + usize::from(room.buttons);
        // The warning notes when the card warns, and the place.
        if parts.warns {
            rows += parts.notes.len();
        }
        rows += parts.place.len();
        // One row of the evidence when there is any.
        rows += usize::from(!parts.action.is_empty() || parts.change_label.is_some());
        tallest = tallest.max(rows);
    }
    // The Send screen scrolls its answers, so it asks for no more than a question does.
    tallest <= room.rows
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
    // A batch is measured from its stored questions alone: one fixed row for the tab row and the
    // tallest question with its options and descriptions. Nothing chosen, typed, noted or read enters the measure, so typing a
    // long note or moving a tab never flips the screen to the window or back.
    if card.is_batch() {
        return batch_screen_fits(card, content, room, text_width, clock);
    }
    let parts = Parts::measure(card, content, text_width, clock, true);
    // The rule and the whole head.
    let mut needed = 1 + screen_head(card, &parts, text_width, clock).len();
    // Every option row, as the screen draws the options with nothing chosen.
    let column = label_column(content, text_width);
    for row in card.rows(clock) {
        let indent = ANSWER_MARK + row.number.to_string().len() + 2;
        let width = text_width.saturating_sub(indent).max(1);
        needed += option_texts(content, &row, width, column, Tone::Text, None).len();
    }
    // The deny editor at its smallest: two rows for words, its keys, its status row, and its button
    // row when the mouse is on.
    needed += WORDS_ROWS + 2 + usize::from(room.buttons);
    // The warning notes when the card warns, and the place.
    if parts.warns {
        needed += parts.notes.len();
    }
    needed += parts.place.len();
    // One row of the evidence when there is any, and one for the mark that it goes on.
    needed += match parts.action.len() {
        0 => usize::from(parts.change_label.is_some()),
        rows => rows.min(2),
    };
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

/// The cells of the words from `open` to `close`, row by row, inside the wrapped hint rows:
/// each span is a row of the send line and the cells its words stand in, `lead` cells past their
/// place in the text, for the blank and the indent the drawn row opens on. A wrap carries the
/// words to the next row, where they start at its first cell. The arrows in front of them are
/// no plain ascii, so the cells are measured.
fn word_spans(
    wrapped: &[String],
    first: usize,
    lead: usize,
    open: &str,
    close: &str,
) -> Vec<(usize, usize, usize)> {
    let mut spans = Vec::new();
    let mut opened = false;
    for (at, words) in wrapped.iter().enumerate() {
        let from = if opened {
            0
        } else {
            match words.find(open) {
                Some(byte) => byte,
                None => continue,
            }
        };
        opened = true;
        let end = words[from..]
            .find(close)
            .map(|byte| from + byte + close.len());
        let to = end.unwrap_or(words.len());
        spans.push((
            first + at,
            words[..from].width() + lead,
            words[..to].width() + lead,
        ));
        if end.is_some() {
            break;
        }
    }
    spans
}

/// The cells of one row of the send line that send: all of it from edge to edge, less the cells
/// of `skip` and the blanks beside them, so no bracket of a button stands against a mark. The row
/// stands one blank in from the edge of the screen.
fn cells_without(row: &str, skip: &[char], width: usize) -> Vec<(usize, usize)> {
    let mut spans = Vec::new();
    let (mut from, mut to, mut at) = (1, 1, 1);
    let mut after_mark = false;
    for c in row.chars() {
        let cells = c.width().unwrap_or(0);
        if skip.contains(&c) {
            spans.push((from, to));
            after_mark = true;
        } else if c != ' ' {
            if std::mem::take(&mut after_mark) {
                from = at;
            }
            to = at + cells;
        }
        at += cells;
    }
    // A row without a mark is the button whole. Past a mark the button runs to the edge only
    // where text follows that mark.
    if !after_mark {
        spans.push((from, 1 + width));
    }
    spans.retain(|(from, to)| from < to);
    spans
}

/// A button on one row of the send line.
fn line_button(act: CardAct, row: usize, cells: (usize, usize), live: bool) -> CardButton {
    CardButton {
        act,
        rows: (row, row + 1),
        cells,
        live,
        chosen: false,
        over: false,
        pressed: false,
    }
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
    settled(card, top, clock, |card, top| {
        question_screen(card, content, room, top, clock)
    })
}

// ───────────────────────────────────────────────────────────────────
// 6. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use ratatui::backend::TestBackend;
    use ratatui::layout::Position;
    use ratatui::Terminal;
    use serde_json::{json, Value};

    use super::super::card::{draw_card, saw, Shown};
    use super::*;
    use crate::ids::{BotId, EpochMs, ItemId};
    use crate::keys::{resolve, Action, Key};
    use crate::layout::chat::card_drawn;
    use crate::model::{ChangedFile, InboxItem, RunChange, RunDetail, StatusRow};
    use crate::screens::buttons::buttons;
    use crate::state::card::{
        Ask, Asks, BatchQuestion, Change, Covers, Facts, Kind, Opening, Room, Shows, Standing,
        Whereabouts,
    };
    use crate::state::{cond, context_stack, Effect, Msg, Payload, Read, Size, State, Zone};
    use crate::text::shown::Args;
    use crate::update::overlay::on_overlay_action;
    use crate::update::update;
    use crate::Options;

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
            assert!(drawn.contains("❯ 1. Yes"), "{cols}x{rows}: {drawn}");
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
            assert_eq!(
                sends.len(),
                2,
                "the answer and the words that send: {cols}x{rows}"
            );
            assert!(
                sends.iter().all(|button| button.live),
                "the yes was read, so both are live"
            );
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
                drawn.contains("❯ 3. No, “keep the newest one”"),
                "{cols}x{rows}: {drawn}"
            );
            assert!(drawn.contains("Enter to send"), "{cols}x{rows}: {drawn}");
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
                .all(|tone| *tone == Tone::Picked),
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

    // ── A conversation page, to click on what the frame draws ──────

    const ITEM: &str = "20261125T211204Z-7c1e9a40";
    const AT: EpochMs = 1_795_641_244_000;

    /// A conversation page with the question these fields make open on it, seen once.
    fn page(cols: u16, rows: u16, fields: Value) -> State {
        let mut row = json!({
            "id": ITEM, "botId": "hello", "state": "open", "at": "2026-11-25T21:12:04.000Z",
            "expiresAt": "2026-11-26T01:14:04.000Z", "masked": false,
            "question": "Delete last year's build folders?",
        });
        for (key, value) in fields.as_object().expect("the fields are an object") {
            row[key] = value.clone();
        }
        let item: InboxItem = serde_json::from_value(row).expect("the question parses");
        let mut state = State {
            size: Size { cols, rows },
            now: AT,
            zone: Zone::Pane,
            local_offset: |_| 0,
            next_poll_at: i64::MAX,
            ..State::default()
        };
        state.chat_view.bot = Some(BotId(item.bot_id.clone()));
        state.chat.last_ok_at = Some(AT);
        state.inbox.last_ok_at = Some(AT);
        state.inbox.generation = 1;
        state.inbox.rows = vec![item.clone()];
        state.status.rows.rows = vec![StatusRow {
            kind: "bot".to_string(),
            bot_id: "hello".to_string(),
            ..StatusRow::default()
        }];
        press(&mut state, Key::Ctrl('n'));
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
        state.mouse = true;
        settle(&mut state);
        state
    }

    fn frame(state: &State) -> Vec<Vec<String>> {
        let mut terminal = Terminal::new(TestBackend::new(state.size.cols, state.size.rows))
            .expect("the test terminal opens");
        terminal
            .draw(|frame| crate::screens::draw(frame, state, &Options::default()))
            .expect("the frame draws");
        let buffer = terminal.backend().buffer();
        (0..state.size.rows)
            .map(|y| {
                (0..state.size.cols)
                    .map(|x| buffer[(x, y)].symbol().to_string())
                    .collect()
            })
            .collect()
    }

    fn settle(state: &mut State) {
        frame(state);
        card_drawn(state);
    }

    fn press(state: &mut State, key: Key) {
        match resolve(&context_stack(state), &key, &cond(state)) {
            Some(action @ (Action::CardEnter | Action::CardEsc)) => {
                on_overlay_action(state, action);
            }
            _ => {
                update(state, Msg::Key(key));
            }
        }
        settle(state);
    }

    /// The cells the words stand in, on every row that holds them.
    fn cells_of(drawn: &[Vec<String>], words: &str) -> Vec<(u16, u16)> {
        let mut found = Vec::new();
        for (y, row) in drawn.iter().enumerate() {
            let text = row.concat();
            if let Some(byte) = text.find(words) {
                let from = text[..byte].chars().count();
                found.extend((from..from + words.chars().count()).map(|x| (x as u16, y as u16)));
            }
        }
        found
    }

    fn permission(command: &str, standing: bool) -> Value {
        json!({
            "asks": "approval",
            "asked": "Delete last year's build folders?",
            "args": { "command": command },
            "masked": false,
            "commandKinds": ["delete"],
            "kindShown": "delete",
            "where": { "kind": "checkout", "path": "~/code/shop", "branch": null },
            "standing": {
                "offer": standing, "kind": "delete", "covers": "action", "target": null,
                "maxHours": 24
            },
        })
    }

    fn batch() -> Value {
        let question = |id: &str, text: &str| {
            json!({
                "id": id, "text": text, "required": true,
                "options": [{"label": "email"}, {"label": "chat"}], "asks": "answer",
                "facts": {"asks": "answer", "asked": text, "yesNo": false}
            })
        };
        json!({
            "asks": "answer",
            "question": "Which channel should hold the notes?",
            "options": ["email", "chat"],
            "questions": [
                question("q1", "Which channel should hold the notes?"),
                question("q2", "Which channel should hold the alerts?")
            ]
        })
    }

    /// Every cell of the frame is clicked in a fresh copy of the state: only the words that name
    /// sending and the chosen answer's own rows send.
    #[test]
    fn a_click_sends_only_on_the_answer_and_the_words_that_send() {
        let long =
            "rm -rf build/2025 build/2024 dist/old node_modules/.cache target/debug ".repeat(6);
        let cases = [
            ("plain", permission("rm -r dist/2025-*", false), "1"),
            ("long", permission(&long, false), "1"),
            ("standing", permission("rm -r dist/2025-*", true), "2"),
            ("batch", batch(), ""),
        ];
        for (name, fields, choice) in cases {
            for (cols, rows) in [(120u16, 40u16), (80, 24), (60, 24), (80, 18)] {
                let at = format!("{name} {cols}x{rows}");
                let mut state = page(cols, rows, fields.clone());
                if name == "batch" {
                    for key in [Key::Char('1'), Key::Enter, Key::Char('1'), Key::Tab] {
                        press(&mut state, key);
                    }
                    assert!(state.card.as_ref().expect("open").on_review(), "{at}");
                } else {
                    for _ in 0..20 {
                        if state.card.as_ref().expect("open").takes_yes() {
                            break;
                        }
                        press(&mut state, Key::Enter);
                    }
                    press(
                        &mut state,
                        Key::Char(choice.chars().next().expect("a number")),
                    );
                }
                let drawn = frame(&state);
                // The window card, which takes over where the screen has no room, names sending on
                // a button with two blanks at each side and on the footer.
                let screen = crate::layout::chat::question_screen_open(&state);
                let words: Vec<(u16, u16)> = match screen {
                    true => cells_of(&drawn, "Enter to send"),
                    false => ["  Send Yes  ", "  Send Yes for 24 h  ", "Enter Send Yes"]
                        .iter()
                        .flat_map(|words| cells_of(&drawn, words))
                        .collect(),
                };
                assert!(!words.is_empty(), "{at}: nothing names sending");
                // The answer's rows stand from its mark down to the row of the keys.
                let answer: Vec<u16> = match cells_of(&drawn, "❯ ").first() {
                    Some(&(_, top)) if screen && name != "batch" => (top..words[0].1).collect(),
                    _ => Vec::new(),
                };
                let mut sent_answer = false;
                let mut sent_words = false;
                // A click acts through a button or not at all, so only cells a button covers
                // are pressed, which keeps the sweep quick.
                let pressable = buttons(&state);
                for y in 0..rows {
                    for x in 0..cols {
                        let cell = Position::new(x, y);
                        if !pressable.iter().any(|(_, cells)| cells.contains(cell)) {
                            continue;
                        }
                        let mut clicked = state.clone();
                        let mut effects = update(&mut clicked, Msg::Press { column: x, row: y });
                        effects.extend(update(&mut clicked, Msg::Release { column: x, row: y }));
                        if !effects.iter().any(|e| matches!(e, Effect::SendAnswer(_))) {
                            continue;
                        }
                        let symbol = drawn[usize::from(y)][usize::from(x)].as_str();
                        let on_words = words.contains(&(x, y));
                        assert!(
                            on_words || answer.contains(&y),
                            "{at}: a click at {x},{y} on {symbol:?} sent\n{}",
                            drawn
                                .iter()
                                .map(|r| r.concat())
                                .collect::<Vec<_>>()
                                .join("\n")
                        );
                        assert!(!["‹", "›"].contains(&symbol), "{at}: a mark sent");
                        sent_words |= on_words;
                        sent_answer |= !on_words;
                    }
                }
                assert!(sent_words, "{at}: the words that name sending do not send");
                assert_eq!(sent_answer, screen && name != "batch", "{at}");
                // The words that change go back and send nothing.
                let way_back = if screen { "Esc to change" } else { "Change" };
                let change = cells_of(&drawn, way_back);
                let &(x, y) = change.first().expect("the words that change stand");
                let mut clicked = state.clone();
                update(&mut clicked, Msg::Press { column: x, row: y });
                settle(&mut clicked);
                update(&mut clicked, Msg::Release { column: x, row: y });
                let card = clicked.card.as_ref().expect("open");
                assert!(!card.on_review() && card.chosen_number() == state_choice(name, card));

                // Once the answer is on its way, Esc closes and the words are gone.
                press(&mut state, Key::Enter);
                let drawn = frame(&state);
                assert!(
                    cells_of(&drawn, "Esc to change").is_empty(),
                    "{at}: sending"
                );
            }
        }
    }

    /// The blank between two questions on the Send screen is no part of either button.
    #[test]
    fn the_blank_between_two_questions_takes_no_button() {
        let mut state = page(120, 40, batch());
        for key in [Key::Char('1'), Key::Enter, Key::Char('1'), Key::Tab] {
            press(&mut state, key);
        }
        assert!(state.card.as_ref().expect("open").on_review());
        let drawn = frame(&state);
        // The tab row holds the first of these buttons, and every other one belongs to a question.
        let rows: Vec<u16> = buttons(&state)
            .into_iter()
            .filter(|(button, _)| matches!(button, crate::state::Button::Tab(..)))
            .flat_map(|(_, cells)| cells.top()..cells.bottom())
            .collect();
        assert!(rows.len() > 4, "each question takes a click: {rows:?}");
        for y in rows {
            let row = drawn[usize::from(y)].concat();
            let words = row.trim_matches([' ', '[', ']']);
            assert!(!words.is_empty(), "a button on the blank row {y}");
        }
    }

    /// The chosen number after letting go: none on a permission, the kept pick on a batch.
    fn state_choice(name: &str, card: &Card) -> Option<usize> {
        match name {
            "batch" => card.chosen_number(),
            _ => None,
        }
    }

    #[test]
    fn a_long_command_never_takes_the_place_or_the_deadline() {
        let long = "rm -rf build/2025 build/2024 dist/old node_modules/.cache ".repeat(30);
        for (cols, rows) in [(120u16, 40u16), (80, 24), (60, 24), (80, 18)] {
            let mut state = page(cols, rows, permission(&long, false));
            let seen = |state: &State, what: &str| {
                let text = frame(state)
                    .iter()
                    .map(|row| row.concat())
                    .collect::<Vec<_>>()
                    .join("\n");
                assert!(text.contains("~/code/shop"), "{cols}x{rows} {what}\n{text}");
                assert!(text.contains("Expires in"), "{cols}x{rows} {what}\n{text}");
                assert!(text.contains("rm -rf") || text.contains("↪"), "{text}");
            };
            seen(&state, "at open");
            for _ in 0..40 {
                if state.card.as_ref().expect("open").takes_yes() {
                    break;
                }
                press(&mut state, Key::Enter);
            }
            press(&mut state, Key::Char('1'));
            assert_eq!(
                state.card.as_ref().expect("open").chosen(),
                Some(crate::state::card::Answer::Yes)
            );
            seen(&state, "on the send line");
        }
    }

    /// The card as it takes a window of this size, drawn and seen, at the first row or the next.
    fn window_frame(
        card: &mut Card,
        content: &Content,
        size: (usize, usize),
        top: usize,
    ) -> CardView {
        let room = Room {
            window_rows: size.1,
            window_text: size.0 - 2,
            page: None,
            buttons: true,
        };
        let view = draw_card(card, content, room, top, clock());
        saw(card, view.clone());
        view
    }

    fn read_to_the_end(card: &mut Card, content: &Content, size: (usize, usize)) {
        let mut top = 0;
        for _ in 0..80 {
            let view = window_frame(card, content, size, top);
            if card.press_enter() != Enter::ReadOn {
                return;
            }
            top = view.scroll.next;
        }
    }

    #[test]
    fn a_window_that_cannot_show_the_command_and_the_place_takes_no_yes() {
        let mut ask = command();
        let place = ask.runs_in.as_mut().expect("the command has a place");
        place.copy = false;
        place.path = "~/code/clients/northern-division/storefront-rewrite/checkout/shop".into();
        let content = command_content(&"rm -rf build/2025 build/2024 dist/old ".repeat(8));
        let mut card = asked(ask);
        read_to_the_end(&mut card, &content, (80, 24));
        assert!(card.choose(1), "a window with room takes the yes");
        for size in [(24, 8), (40, 8)] {
            let view = window_frame(&mut card, &content, size, 0);
            assert_eq!(card.chosen(), None, "{size:?}: the yes stands");
            assert!(!card.takes_yes(), "{size:?}");
            assert!(!matches!(card.enter(), Enter::Send(_)), "{size:?}");
            let view = window_frame(&mut card, &content, size, view.scroll.next);
            assert!(text(&view).contains("Enlarge for Yes"), "{}", text(&view));
            assert!(
                card.numbers().contains(&3),
                "{size:?}: no is still possible"
            );
        }
        window_frame(&mut card, &content, (80, 24), 0);
        assert!(card.takes_yes(), "the room is back, so is the yes");
    }

    /// Eight questions, each answered with one long reply, on the Send screen.
    fn answered_batch(replies: &[String], question: &str) -> Card {
        let questions = replies
            .iter()
            .enumerate()
            .map(|(at, reply)| BatchQuestion {
                id: format!("q{}", at + 1),
                text: question.to_string(),
                required: true,
                ask: Ask {
                    asks: Some(Asks::Answer),
                    replies: vec![reply.clone()],
                    ..Ask::default()
                },
            })
            .collect::<Vec<_>>();
        let mut facts = facts(Sort::Ask(Box::new(questions[0].ask.clone())));
        facts.questions = questions;
        let mut card = Card::open(facts, Opening::Asked);
        let content = question_content(question, &[&replies[0]]);
        for at in 0..replies.len() {
            window_frame(&mut card, &content, (200, 60), 0);
            assert!(card.choose(1), "question {at}");
            if at + 1 < replies.len() {
                window_frame(&mut card, &content, (200, 60), 0);
                card.press_enter();
            }
        }
        assert!(card.go_tab(replies.len()));
        card
    }

    #[test]
    fn the_send_screen_sends_only_answers_that_were_drawn_whole() {
        let replies: Vec<String> = (1..=8)
            .map(|n| format!("{}end{n}", format!("answer {n} goes on ").repeat(9)))
            .collect();
        let long = "Which folder should go first? ".repeat(34);
        let squeezed = |words: &str| words.split_whitespace().collect::<String>();
        for question in ["Which one?", long.as_str()] {
            let content = question_content(question, &[&replies[0]]);
            let mut card = answered_batch(&replies, question);
            for size in [(80, 60), (80, 24), (80, 18), (80, 12), (80, 60)] {
                let view = window_frame(&mut card, &content, size, 0);
                let drawn = squeezed(&text(&view));
                let whole = replies.iter().all(|reply| drawn.contains(&squeezed(reply)));
                let live = view
                    .buttons
                    .iter()
                    .any(|button| button.act == CardAct::Send && button.live);
                assert_eq!(whole, size.1 == 60, "{size:?}\n{}", text(&view));
                assert_eq!(matches!(card.enter(), Enter::Send(_)), whole, "{size:?}");
                assert_eq!(live, whole, "{size:?}");
                assert_eq!(
                    text(&view).contains("Make the window larger"),
                    !whole,
                    "{size:?}\n{}",
                    text(&view)
                );
            }
            // On the screen nothing sends from the rows that only say there is more.
            let view = draw_question_screen(&card, &content, room(80, 14), 0, clock());
            assert!(text(&view).contains("to read on"), "{}", text(&view));
            assert!(view
                .buttons
                .iter()
                .all(|button| button.act != CardAct::Send));
        }
    }
}
