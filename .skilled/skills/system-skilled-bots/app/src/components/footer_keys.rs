// ───────────────────────────────────────────────────────────────────
// MODULE: Footer Key Lines
// ───────────────────────────────────────────────────────────────────

//! The status bar under the body: its keys, built from the key table, and the status line at its
//! right end.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::style::Style;
use ratatui::text::{Line, Span};
use ratatui::widgets::Paragraph;
use ratatui::Frame;
use unicode_width::UnicodeWidthStr;

use crate::components::button_look::{button_cells, Shows};
use crate::components::clip_spans;
use crate::components::key_fit::fit_keys;
use crate::components::status_line::without_speaker;
use crate::keys::{Action, Context, FooterLine, Key, KeyMatch, Row};
use crate::layout::chat::card_once_seen;
use crate::model::{RunEntry, TimelineEntry};
use crate::state::card::{Answer, Arrows, Card, Change, Clock, Enter, Esc, Sort};
use crate::state::{Button, State, ASK_WHY_HINT};
use crate::style::look::{Look, Tier};
use crate::style::metrics::LIVE_PANEL_FROM;
use crate::style::sheet::{ARROWS_MOVE, ARROWS_SCROLL, ARROWS_UNTIL, SHEET};
use crate::text::printable;

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The look a key line reads when its caller holds no frame: the 16-colour tier, both flags off.
///
/// A key line is text and not a style, so its separator is the same at every tier and in Mono, and
/// the frame's last ASCII pass draws the stand-in of a terminal that cannot take the glyph.
fn plain_look() -> Look {
    Look::new(&SHEET, Tier::C16, false, false)
}

/// The text between two footer labels, so one label never runs into the next.
fn separator(look: &Look) -> String {
    format!(" {} ", look.glyph(|glyphs| glyphs.separator))
}

/// The rows one footer line draws, in table order so the shell's keys lead the list keys.
fn label_rows(state: &State, line: FooterLine) -> Vec<&'static Row> {
    let stack = crate::state::context_stack(state);
    let facts = crate::state::cond(state);
    let mut found: Vec<&'static Row> = Vec::new();
    for row in crate::keys::rows() {
        if !stack.contains(&row.context) {
            continue;
        }
        if row.line != line {
            continue;
        }
        if !crate::keys::row_holds(row, &facts) {
            continue;
        }
        // An open file list takes every key but a few for itself and names its own on its row, so
        // the footer keeps only the keys that still reach the table.
        if (state.file_list.is_some() || state.rename.is_some())
            && !matches!(row.key, crate::keys::KeyMatch::Exact(key) if crate::state::file_list_passes(key))
        {
            continue;
        }
        // A key a nearer row takes would run that row, so its label here would name a press that
        // does something else.
        if let crate::keys::KeyMatch::Exact(key) = row.key {
            let runs = crate::keys::resolving_row(&stack, &key, &facts);
            if !runs.is_some_and(|taken| std::ptr::eq(taken, row)) {
                continue;
            }
        }
        if found.iter().any(|kept| kept.label == row.label) {
            continue;
        }
        found.push(row);
    }
    // The selected row's own action leads the line, so the key that acts on the row is the first
    // the eye meets.
    let (lead, rest): (Vec<&'static Row>, Vec<&'static Row>) =
        found.into_iter().partition(|row| crate::keys::leads(row));
    lead.into_iter().chain(rest).collect()
}

/// The labels one footer line draws, in table order so the shell's keys lead the list keys.
pub fn labels(state: &State, line: FooterLine) -> Vec<&'static str> {
    label_rows(state, line)
        .into_iter()
        .map(|row| row.label)
        .collect()
}

/// The width a set of labels takes when drawn in the line's order.
fn drawn_width(rows: &[&'static Row], kept: &[&'static str], gap: &str) -> usize {
    let text = rows
        .iter()
        .map(|row| row.label)
        .filter(|label| kept.contains(label))
        .collect::<Vec<&'static str>>()
        .join(gap);
    UnicodeWidthStr::width(text.as_str())
}

/// The rows one footer line keeps at a width, the whole labels that fit kept by priority and
/// returned in the line's order.
fn kept_rows(state: &State, line: FooterLine, width: usize) -> Vec<&'static Row> {
    let gap = separator(&plain_look());
    let rows = label_rows(state, line);
    let mut kept: Vec<&'static str> = Vec::new();
    for priority in 1..=crate::keys::LOWEST_PRIORITY {
        for row in &rows {
            if crate::keys::label_priority(row) != priority {
                continue;
            }
            let mut candidate = kept.clone();
            candidate.push(row.label);
            if drawn_width(&rows, &candidate, gap.as_str()) <= width {
                kept = candidate;
            }
        }
    }
    rows.into_iter()
        .filter(|row| kept.contains(&row.label))
        .collect()
}

/// One footer line, holding the whole labels that fit, kept by priority and drawn in the line's order.
pub fn key_line(state: &State, line: FooterLine, width: usize) -> String {
    let gap = separator(&plain_look());
    kept_rows(state, line, width)
        .iter()
        .map(|row| row.label)
        .collect::<Vec<&'static str>>()
        .join(gap.as_str())
}

pub(crate) const BAR_GAP: &str = "    ";

/// The fewest columns a cut status still says something in.
const LEAST_STATUS: usize = 12;

/// One key of the bar: its words, and the key a click on them stands for, absent where a click
/// would not do what the words say.
#[derive(Clone, Debug)]
struct Hint {
    label: String,
    key: Option<Key>,
}

struct Bar {
    /// The word of the chip, absent where the keys need its room or the status has the row.
    chip: Option<String>,
    hints: Vec<Hint>,
    /// The cells between two keys.
    gap: usize,
}

/// The chip and the keys of one place, in their long words and in order of need.
struct Place {
    chip: &'static str,
    hints: Vec<Hint>,
}

/// A hint a click stands for one plain key.
fn hint(label: impl Into<String>, key: Key) -> Hint {
    Hint {
        label: label.into(),
        key: Some(key),
    }
}

/// The words of a key two arrows share, which no one click stands for.
fn silent(label: impl Into<String>) -> Hint {
    Hint {
        label: label.into(),
        key: None,
    }
}

/// The hint of the row that binds an action here, worded as the key table words it, and none
/// where the key would do something else.
fn bound(state: &State, action: Action) -> Option<Hint> {
    let stack = crate::state::context_stack(state);
    let row = label_rows_of(state, &stack)
        .into_iter()
        .find(|row| row.action == action)?;
    Some(Hint {
        label: row.label.to_string(),
        key: clickable(state, row),
    })
}

/// Every row of the stack whose conditions hold and whose key is its own, whatever line it is on.
fn label_rows_of(state: &State, stack: &[Context]) -> Vec<&'static Row> {
    let facts = crate::state::cond(state);
    crate::keys::rows()
        .filter(|row| stack.contains(&row.context) && crate::keys::row_holds(row, &facts))
        .filter(|row| match row.key {
            KeyMatch::Exact(key) => crate::keys::resolving_row(stack, &key, &facts)
                .is_some_and(|taken| std::ptr::eq(taken, *row)),
            _ => true,
        })
        .collect()
}

/// The key a click on a row's words stands for, only where every row drawn with those words acts
/// the same way.
fn clickable(state: &State, row: &Row) -> Option<Key> {
    let same = label_rows_all(state, row.label);
    if same.iter().any(|other| other.action != row.action) {
        return None;
    }
    match row.key {
        KeyMatch::Exact(key) => Some(key),
        _ => None,
    }
}

fn label_rows_all(state: &State, label: &str) -> Vec<&'static Row> {
    let stack = crate::state::context_stack(state);
    let facts = crate::state::cond(state);
    crate::keys::rows()
        .filter(|row| row.label == label)
        .filter(|row| stack.contains(&row.context))
        .filter(|row| crate::keys::row_holds(row, &facts))
        .collect()
}

/// Whether a question of this bot waits for an answer.
fn bot_waits(state: &State, bot: &str) -> bool {
    state
        .inbox
        .rows
        .iter()
        .any(|item| item.bot_id == bot && crate::state::waiting(state, item))
}

/// The keys of the place the screen is in.
fn place(state: &State) -> Place {
    let stack = crate::state::context_stack(state);
    if state.timelines.stop_asks.is_some() {
        match stack.first() {
            Some(Context::Page) => return stop_place("READ"),
            Some(Context::Composer) => return stop_place("WRITE"),
            _ => {}
        }
    }
    // An open file list or rename line takes every key but a few, and names its own on its row.
    if state.file_list.is_some() || state.rename.is_some() {
        return narrowed_place(state);
    }
    match stack.first().copied() {
        Some(Context::Card) => match card_once_seen(state) {
            Some(card) => card_place(state, &card),
            None => Place {
                chip: "ANSWER",
                hints: Vec::new(),
            },
        },
        // The card names its own keys, so a question without one has none to name.
        Some(Context::Overlay) => Place {
            chip: "ANSWER",
            hints: Vec::new(),
        },
        Some(Context::Panel) => panel_place(state),
        Some(Context::Page) => page_place(state),
        Some(Context::Composer) => composer_place(state),
        Some(Context::Palette) => menu_place(state),
        Some(Context::Help) => Place {
            chip: "HELP",
            hints: [Some(silent(ARROWS_SCROLL)), bound(state, Action::Close)]
                .into_iter()
                .flatten()
                .collect(),
        },
        Some(Context::Health) if state.run_sheet() => run_place(state),
        Some(Context::Live) => live_place(state),
        Some(Context::Detail) => Place {
            chip: "READ",
            hints: bound(state, Action::CloseDetail).into_iter().collect(),
        },
        Some(Context::Permissions | Context::Elsewhere) => sheet_place(state),
        _ => Place {
            chip: "READ",
            hints: Vec::new(),
        },
    }
}

/// The page of permissions and the page of another repository, with the keys that do something on
/// them as they stand now.
fn sheet_place(state: &State) -> Place {
    let Some(page) = crate::components::permissions_page::page_keys(state) else {
        return Place {
            chip: "READ",
            hints: Vec::new(),
        };
    };
    let hints = page.keys.iter().map(|(label, _)| {
        let key = match label.split(' ').next() {
            Some("Enter") => Some(Key::Enter),
            Some("Esc") => Some(Key::Esc),
            Some(word) if word.is_ascii() => word.chars().next().map(Key::Char),
            _ => None,
        };
        Hint {
            label: label.to_string(),
            key,
        }
    });
    Place {
        chip: page.chip,
        hints: hints.collect(),
    }
}

/// The keys while the operator is asked whether a run must stop.
fn stop_place(chip: &'static str) -> Place {
    Place {
        chip,
        hints: vec![
            hint("Enter Stop", Key::Enter),
            hint("Esc Keep", Key::Esc),
            hint("Ctrl+C Leave", Key::Ctrl('c')),
        ],
    }
}

fn narrowed_place(state: &State) -> Place {
    let mut rows = label_rows(state, FooterLine::One);
    rows.extend(label_rows(state, FooterLine::Two));
    rows.sort_by_key(|row| match row.label.split([' ', '/']).next() {
        Some("Enter") => 0,
        Some("Esc") => 1,
        Some("Tab") => 2,
        _ => 3,
    });
    Place {
        chip: "WRITE",
        hints: rows
            .into_iter()
            .map(|row| Hint {
                label: row.label.to_string(),
                key: clickable(state, row),
            })
            .collect(),
    }
}

fn panel_place(state: &State) -> Place {
    let tab = state.has_bots().then(|| bound(state, Action::ToggleFocus));
    let hints = [
        bound(state, Action::FocusPage),
        state.has_bots().then(|| silent(ARROWS_MOVE)),
        tab.flatten(),
        bound(state, Action::OpenHelp),
    ];
    Place {
        chip: "BOTS",
        hints: hints.into_iter().flatten().collect(),
    }
}

fn page_place(state: &State) -> Place {
    // Without a list there is no way back to one.
    let back = state
        .has_bots()
        .then(|| bound(state, Action::FocusPanel))
        .flatten();
    let hints = [
        bound(state, Action::EnterText),
        back,
        bound(state, Action::AskStop),
        Some(silent(ARROWS_SCROLL)),
        // With words in the box the slash is a letter.
        state
            .chat_view
            .draft
            .is_empty()
            .then(|| hint("/ Commands", Key::Char('/'))),
    ];
    Place {
        chip: "READ",
        hints: hints.into_iter().flatten().collect(),
    }
}

fn composer_place(state: &State) -> Place {
    let send = bound(state, Action::BackslashNewLine)
        .or_else(|| bound(state, Action::QueueText))
        .or_else(|| {
            let waits = crate::state::shown_bot(state).is_some_and(|bot| bot_waits(state, bot));
            bound(state, Action::SendText).map(|send| match waits {
                true => hint("Enter Answer", Key::Enter),
                false => send,
            })
        });
    let hints = [
        send,
        bound(state, Action::Close),
        bound(state, Action::AskStop),
        state
            .has_bots()
            .then(|| bound(state, Action::ToggleFocus))
            .flatten(),
        // With words in the box the slash is a letter.
        state
            .chat_view
            .draft
            .is_empty()
            .then(|| hint("/ Commands", Key::Char('/'))),
    ];
    Place {
        chip: "WRITE",
        hints: hints.into_iter().flatten().collect(),
    }
}

fn menu_place(state: &State) -> Place {
    let confirming = crate::state::cond(state).confirming;
    let hints = match confirming {
        true => [
            // Without its line on the screen `Enter` does nothing.
            bound(state, Action::PaletteConfirm)
                .filter(|_| crate::layout::palette::palette_confirm_shown(state)),
            bound(state, Action::PaletteBack),
            None,
        ],
        false => [
            bound(state, Action::PaletteRun),
            Some(silent(ARROWS_MOVE)),
            bound(state, Action::Close),
        ],
    };
    Place {
        chip: "MENU",
        hints: hints.into_iter().flatten().collect(),
    }
}

/// The short form of the words of a run's page that ask why its run failed.
const ASK_WHY_SHORT: &str = "/ask why";

/// The button a hint makes, absent where a click on it would do nothing.
fn hint_button(hint: &Hint) -> Option<Button> {
    match hint.key {
        Some(key) => Some(Button::Footer(key, hint.label.clone())),
        None => [ASK_WHY_HINT, ASK_WHY_SHORT]
            .contains(&hint.label.as_str())
            .then_some(Button::AskWhy),
    }
}

/// The keys of a run's page. The health and settings lists name theirs in their own rows.
fn run_place(state: &State) -> Place {
    // A run's page names its keys in words, in the order a reader of a failure needs them.
    let worded = |action: Action, words: &str| {
        bound(state, action).map(|row| Hint {
            label: words.to_string(),
            key: row.key,
        })
    };
    // Asking why is typed, so its words stand for no key and a click on them asks.
    let ask = Hint {
        label: ASK_WHY_HINT.to_string(),
        key: None,
    };
    let hints = [
        Some(ask).filter(|_| crate::state::sheet_asks_why(state)),
        worded(Action::OpenLive, "Ctrl+T shows the steps"),
        worded(Action::Close, "Esc goes back"),
    ];
    Place {
        chip: "RUN",
        hints: hints.into_iter().flatten().collect(),
    }
}

/// The steps view: `LIVE` while its run works, `STEPS` once it is over.
fn live_place(state: &State) -> Place {
    let live = state.live.as_ref();
    let over = state.live_over();
    let chip = match over {
        true => "STEPS",
        false => "LIVE",
    };
    if live.is_some_and(|live| live.stopping) {
        return stop_place(chip);
    }
    if live.is_some_and(|live| live.find.is_some()) {
        let hints = [
            bound(state, Action::LiveFold).map(|_| hint("Enter Go", Key::Enter)),
            bound(state, Action::Close).map(|_| hint("Esc Close find", Key::Esc)),
        ];
        return Place {
            chip,
            hints: hints.into_iter().flatten().collect(),
        };
    }
    let back = bound(state, Action::Close);
    let stop = bound(state, Action::AskStop);
    let detail = over.then(|| bound(state, Action::OpenRun)).flatten();
    // Before the first step there is nothing to pick or to open.
    if live.is_none_or(|live| live.pick().is_none()) {
        let hints = [detail, back, stop];
        return Place {
            chip,
            hints: hints.into_iter().flatten().collect(),
        };
    }
    let asks = crate::state::shown_bot(state)
        .is_some_and(|bot| bot_waits(state, bot))
        .then(|| {
            hint(
                format!("{} Answer", crate::keys::next_waiting_key()),
                Key::Ctrl('n'),
            )
        });
    let all_open = live.is_some_and(|live| live.open_all && live.open.is_empty());
    let open_all = bound(state, Action::OpenAll).map(|open| match all_open {
        true => hint("Ctrl+O Fold all", Key::Ctrl('o')),
        false => open,
    });
    let picked_open = live.is_some_and(|live| live.pick().is_some_and(|step| live.is_open(step)));
    let open = bound(state, Action::LiveFold).map(|open| match picked_open {
        true => hint("Enter Fold", Key::Enter),
        false => open,
    });
    let hints = match (asks, over) {
        (Some(asks), _) => vec![Some(asks), open, Some(silent(ARROWS_MOVE)), back],
        (None, true) => vec![open, Some(silent(ARROWS_MOVE)), open_all, detail, back],
        (None, false) => vec![open, Some(silent(ARROWS_MOVE)), back, stop, open_all],
    };
    Place {
        chip,
        hints: hints.into_iter().flatten().collect(),
    }
}

/// The keys of the card that asks, read from what the card says its keys would do now.
fn card_place(state: &State, card: &Card) -> Place {
    let clock = Clock {
        now: state.now,
        offset: state.local_offset,
    };
    let tab = state.has_bots().then(|| hint("Tab Bots", Key::Tab));
    let esc = hint(
        match card.esc() {
            Esc::Change => "Esc Change",
            Esc::Fold => "Esc Fold",
            Esc::Later => "Esc Later",
            Esc::Close => "Esc Close",
        },
        Key::Esc,
    );
    // The fold key works in every state of the card. A bar with room names it last, where a narrow
    // bar drops it first.
    let fold = hint("Ctrl+] Fold", Key::Ctrl(']'));
    let answers = |hints: Vec<Option<Hint>>| Place {
        chip: "ANSWER",
        hints: hints.into_iter().flatten().chain([fold.clone()]).collect(),
    };
    // A card that must be read first keeps its room for the key that opens the unread text.
    let reading = |hints: Vec<Option<Hint>>| Place {
        chip: "ANSWER",
        hints: hints.into_iter().flatten().collect(),
    };
    if card.is_closed() {
        return answers(vec![Some(esc), tab]);
    }

    let rows = card.rows(clock);
    let numbers = card.numbers();
    let can = |wanted: Answer| {
        rows.iter()
            .find(|row| row.answer == wanted && numbers.contains(&row.number))
            .map(|row| row.number)
    };
    let by_number = |number: usize, word: &str| {
        hint(
            format!("{number} {word}"),
            Key::Char(char::from_digit(number as u32, 10).unwrap_or('?')),
        )
    };
    let no = can(Answer::No);
    let scrolls = card.arrows() == Arrows::Scroll;
    let scroll = scrolls.then(|| silent(ARROWS_SCROLL));
    let sort = &card.facts().sort;
    let changed = matches!(
        sort,
        Sort::Ask(ask) if matches!(ask.change, Change::Read { .. } | Change::TooLarge)
    );
    let long = matches!(sort, Sort::Skill { .. } | Sort::Test { .. });
    let folds = !card.is_opened() && (changed || scrolls && (card.unread().is_some() || long));
    let open_all = folds.then(|| hint("Ctrl+O Open all", Key::Ctrl('o')));
    // `Esc` folds what was opened only while nothing is chosen. Until then this key folds it.
    let fold_all = (card.is_opened() && card.esc() != Esc::Fold)
        .then(|| hint("Ctrl+O Fold all", Key::Ctrl('o')));
    // A card of a run can show that run's steps; a proposal and a spend pause have none.
    let has_steps = matches!(
        sort,
        Sort::Ask(_) | Sort::Failed | Sort::Warning { .. } | Sort::SwitchedOff { .. }
    );
    let steps =
        (has_steps && !folds && !card.is_opened()).then(|| hint("Ctrl+T Steps", Key::Ctrl('t')));
    let new_line = card
        .words_open()
        .then(|| hint("Ctrl+J New line", Key::Ctrl('j')));
    let enter = |words: String| Some(hint(words, Key::Enter));

    match card.enter() {
        Enter::ReadOn => reading(vec![
            enter("Enter Read on".into()),
            no.map(|number| by_number(number, "No")),
            scroll,
            open_all,
            Some(esc),
        ]),
        Enter::Choose(number) => {
            let words = match number {
                1 => "Enter Choose Yes".to_string(),
                _ => format!("Enter Choose {number}"),
            };
            let moving = (card.chosen().is_none() && card.highlighted_number().is_some())
                .then(|| silent(ARROWS_MOVE));
            answers(vec![enter(words), moving, Some(esc), fold_all, tab])
        }
        Enter::Advance => answers(vec![enter("Enter Next question".into()), Some(esc), tab]),
        Enter::FinishNote => answers(vec![enter("Enter Done".into()), Some(esc), tab]),
        Enter::ConfirmWords => {
            let words = format!("Enter {}", card.send_words());
            answers(vec![enter(words), Some(esc), tab])
        }
        Enter::Send(_) => {
            let chosen = card.chosen();
            let words = format!("Enter {}", card.send_words());
            let until = (chosen == Some(Answer::Standing)).then(|| silent(ARROWS_UNTIL));
            answers(vec![
                enter(words),
                until,
                Some(esc),
                open_all.filter(|_| changed).or(fold_all),
                tab,
                new_line,
            ])
        }
        Enter::Nothing => {
            if let Some(chosen) = card.chosen() {
                let empty = card.words_open()
                    && card.words().is_empty()
                    && matches!(chosen, Answer::Other | Answer::Own);
                if empty {
                    let later = card.esc() == Esc::Later;
                    return answers(vec![
                        Some(silent("Type your answer")),
                        Some(esc),
                        steps.filter(|_| later),
                        fold_all,
                        tab,
                    ]);
                }
                return answers(vec![Some(esc), open_all.or(fold_all), tab, new_line]);
            }
            let mut hints: Vec<Option<Hint>> = Vec::new();
            let has_no = rows.iter().any(|row| row.answer == Answer::No);
            let has_yes = rows.iter().any(|row| row.answer == Answer::Yes);
            let yes = can(Answer::Yes);
            let range = || match rows.len() {
                1 => by_number(1, "Your answer"),
                count => silent(format!("1-{count} Choose")),
            };
            match card.arrows() {
                Arrows::Choose if has_yes && has_no && yes.is_none() => {
                    hints.push(no.map(|number| by_number(number, "No")));
                }
                // The numbers stand first: a narrow row drops the arrows, and must still say how
                // to choose.
                arrows @ (Arrows::Scroll | Arrows::Choose) => {
                    if numbers.len() == rows.len() {
                        hints.push(Some(range()));
                    } else {
                        hints.push(yes.map(|number| by_number(number, "Yes")));
                        hints.push(no.map(|number| by_number(number, "No")));
                    }
                    hints.push(match arrows {
                        Arrows::Choose => Some(silent(ARROWS_MOVE)),
                        _ => scroll,
                    });
                }
                // A card that opened by itself takes numbers only.
                Arrows::Nothing | Arrows::Words => hints.push(Some(range())),
            }
            hints.extend([open_all, Some(esc), steps, tab]);
            answers(hints)
        }
    }
}

/// The bar of the place the screen is in, fitted into a row of `width` cells.
fn bar(state: &State, width: usize) -> Bar {
    let place = place(state);
    let words: Vec<&str> = place.hints.iter().map(|hint| hint.label.as_str()).collect();
    let fitted = fit_keys(place.chip, &words, width);
    Bar {
        chip: fitted.chip,
        hints: fitted
            .keys
            .into_iter()
            .map(|(at, label)| Hint {
                label,
                key: place.hints[at].key,
            })
            .collect(),
        gap: fitted.gap,
    }
}

/// The key hints of a run's page as one row, parted by the separator. A narrow row takes the short
/// words and then lets whole hints go, the steps first and the way back never.
fn run_bar(state: &State, width: usize) -> Bar {
    let mut hints = run_place(state).hints;
    let cells = |hints: &[Hint]| {
        1 + hints.iter().map(|hint| hint.label.width()).sum::<usize>()
            + 3 * hints.len().saturating_sub(1)
    };
    if cells(&hints) > width {
        for hint in &mut hints {
            hint.label = hint
                .label
                .replace(ASK_WHY_HINT, ASK_WHY_SHORT)
                .replace("shows the steps", "steps")
                .replace("goes back", "back");
        }
    }
    // The way back stands last. The steps stand before it and are needed less than the reason.
    while cells(&hints) > width && hints.len() > 1 {
        hints.remove(hints.len() - 2);
    }
    Bar {
        chip: None,
        hints,
        gap: 3,
    }
}

/// The hint row of a run's page: each key with its words, clickable as the status bar's are.
pub fn run_hint(state: &State, look: &Look, width: usize) -> Line<'static> {
    let ink = look.role(|roles| roles.hint);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let bar = run_bar(state, width);
    let words: Vec<&str> = bar.hints.iter().map(|hint| hint.label.as_str()).collect();
    let line = Line::styled(format!(" {}", words.join(&format!(" {separator} "))), ink);
    let row = Rect::new(0, 0, u16::try_from(width).unwrap_or(u16::MAX), 1);
    hovered(state, look, line, row, &bar)
}

/// The line with the hint under the pointer drawn as a button.
fn hovered(
    state: &State,
    look: &Look,
    mut line: Line<'static>,
    area: Rect,
    bar: &Bar,
) -> Line<'static> {
    if let Some(over @ (Button::Footer(..) | Button::AskWhy)) = state.hover.as_ref() {
        let armed = state.armed.as_ref().and_then(|armed| armed.button.as_ref());
        let shows = Shows {
            over: true,
            pressed: armed == Some(over),
            ..Shows::default()
        };
        for (start, end, hint) in hint_spans(area, bar) {
            if hint_button(hint).as_ref() == Some(over) {
                let cells = usize::from(start - area.x)..usize::from(end - area.x);
                line = button_cells(look, line, cells, shows);
            }
        }
    }
    line
}

/// The words of a bar in one line, without the margin that stands before it.
fn text_of(bar: &Bar) -> String {
    bar.chip
        .iter()
        .map(String::as_str)
        .chain(bar.hints.iter().map(|hint| hint.label.as_str()))
        .collect::<Vec<_>>()
        .join(&" ".repeat(bar.gap))
}

/// Plain footer text inside the margins: `width` is the row without its left margin.
pub fn bar_line(state: &State, width: usize) -> String {
    text_of(&bar(state, width + 1))
}

/// The columns the margin, the chip and the keys take, counted from the row's left edge.
fn keys_end(bar: &Bar) -> usize {
    1 + text_of(bar).width()
}

/// The status line one row draws at its right end, with the column it starts at, counted from the
/// row's left edge; None when the row drops the status before any key.
type StatusAt = Option<(usize, Vec<(String, Style)>)>;

/// The bar and the status line one row width holds. The status line keeps the right end, so its
/// room is reserved first and the keys take what it leaves. An error outlasts every key after the
/// first: beside that key it is cut to the room left, and dropped where that says nothing. A status
/// that draws comes back with the column it starts at, counted from the row's left edge.
fn fit(state: &State, width: usize, status: &[(String, Style)]) -> (Bar, StatusAt) {
    let room = width.saturating_sub(2);
    // The row keeps the cause of a line it has to narrow, so the speaker goes before the words do.
    let status = without_speaker(status.to_vec(), room);
    let size: usize = status.iter().map(|(text, _)| text.width()).sum();
    if size == 0 {
        return (bar(state, width), None);
    }
    let fitted = bar(state, width.saturating_sub(size + BAR_GAP.len() + 1));
    let shown = size.min(room);
    let at = width.saturating_sub(1 + shown);
    if keys_end(&fitted) + BAR_GAP.len() <= at {
        return (fitted, Some((at, status)));
    }
    // The next press leaves and may drop what is not sent, so its warning stands alone before it
    // goes.
    if state.exit_hint.is_some() {
        let alone = Bar {
            chip: None,
            hints: Vec::new(),
            gap: BAR_GAP.len(),
        };
        return (alone, Some((width.saturating_sub(1 + size), status)));
    }
    let mut first = bar(state, width);
    let keys = first.hints.len();
    first.hints.truncate(1);
    let left = width.saturating_sub(keys_end(&first) + BAR_GAP.len() + 1);
    if keys == 0 || left < LEAST_STATUS {
        return (bar(state, width), None);
    }
    let look = plain_look();
    let spans = without_speaker(status, left)
        .into_iter()
        .map(|(text, style)| Span::styled(text, style))
        .collect();
    let cut = clip_spans(spans, left, look.glyph(|glyphs| glyphs.ellipsis));
    let at = width.saturating_sub(1 + cut.width());
    let status = cut
        .spans
        .into_iter()
        .map(|span| (span.content.into_owned(), span.style))
        .collect();
    (first, Some((at, status)))
}

/// Click targets use the displayed text, including the bot name or armed answer.
fn hint_spans(area: Rect, bar: &Bar) -> Vec<(u16, u16, &Hint)> {
    let mut at = usize::from(area.x) + 1 + bar.chip.as_ref().map_or(0, |chip| chip.width());
    let mut spans = Vec::new();
    for (index, hint) in bar.hints.iter().enumerate() {
        let start = match index == 0 && bar.chip.is_none() {
            true => at,
            false => at + bar.gap,
        };
        at = start + hint.label.width();
        spans.push((
            u16::try_from(start).unwrap_or(u16::MAX),
            u16::try_from(at).unwrap_or(u16::MAX),
            hint,
        ));
    }
    spans
}

/// The row of the key hints and the bar it draws now, absent where the frame has no such row.
///
/// A conversation has none, so no click there may stand for a key nobody sees. A question that takes
/// its whole window is the one that draws the bar.
fn drawn_bar(state: &State) -> Option<(Rect, Bar)> {
    if state.run_sheet() {
        // The hints stand between the two rules over the footer.
        let rows = state.size.rows;
        if !crate::layout::palette::run_hint_stands(rows) {
            return None;
        }
        let row = rows.checked_sub(crate::layout::palette::run_foot(rows))?;
        let band = Rect::new(0, row, state.size.cols, 1);
        return Some((band, run_bar(state, usize::from(band.width))));
    }
    let question = state.overlay.is_some() && crate::layout::chat::question_page(state);
    // The health and settings lists cover everything, a waiting question too, and draw no bar.
    let listed = state.health.is_some() && state.live.is_none();
    if listed || state.conversation() && !question {
        return None;
    }
    let band =
        crate::layout::frame::bands(Rect::new(0, 0, state.size.cols, state.size.rows)).footer;
    if band.height == 0 {
        return None;
    }
    let look = plain_look();
    // The hints make room for a warning the header line hands over, as they do when they draw.
    let warning = handed_over(state, &look);
    let status = crate::components::status_line::bar_parts(
        state,
        &look,
        usize::from(band.width),
        warning.as_deref(),
    );
    Some((band, fit(state, usize::from(band.width), &status).0))
}

/// The warning a drawn header line has no room for. A view without that line hands none over.
fn handed_over(state: &State, look: &Look) -> Option<String> {
    let cols = state.size.cols;
    if state.live.is_some() && cols < LIVE_PANEL_FROM {
        return None;
    }
    crate::components::header::top_bar(state, cols, look).overflow
}

/// The hints a click can press, with their cells.
pub fn footer_buttons(state: &State) -> Vec<(Button, Rect)> {
    let Some((band, bar)) = drawn_bar(state) else {
        return Vec::new();
    };
    hint_spans(band, &bar)
        .into_iter()
        .filter_map(|(start, end, hint)| {
            let cells = Rect::new(start, band.y, end.saturating_sub(start), 1);
            Some((hint_button(hint)?, cells))
        })
        .collect()
}

/// The key a click on the status bar names, when the cell holds a key whose words act the same
/// way in every row that draws them.
pub fn key_at(state: &State, column: u16, row: u16) -> Option<crate::keys::Key> {
    let (band, bar) = drawn_bar(state).filter(|(band, _)| row == band.y)?;
    hint_spans(band, &bar)
        .into_iter()
        .find(|(start, end, _)| column >= *start && column < *end)
        .and_then(|(_, _, hint)| hint.key)
}

/// Draws the status bar: the mode chip, then the mode's keys, then the status line at the right
/// end while it still fits beside them.
pub fn draw(frame: &mut Frame, area: Rect, state: &State, look: &Look, status: &[(String, Style)]) {
    if area.height == 0 {
        return;
    }
    let (bar, status) = fit(state, usize::from(area.width), status);
    let answer = bar.chip.as_deref() == Some("ANSWER");
    let banded = look.banded(|roles| {
        if answer {
            roles.footer_mode_review
        } else {
            roles.footer_mode
        }
    });
    let chip = if banded {
        look.role(|roles| {
            if answer {
                roles.footer_mode_review
            } else {
                roles.footer_mode
            }
        })
    } else {
        look.role(|roles| roles.footer_mode_flat)
    };
    let primary = look.role(|roles| roles.footer_key_primary);
    let plain = look.role(|roles| roles.footer_key_plain);
    let secondary = look.role(|roles| roles.footer_key_secondary);
    let mut spans = Vec::new();
    if let Some(word) = &bar.chip {
        spans.push(Span::styled(format!(" {word} "), chip));
    }
    for (index, hint) in bar.hints.iter().enumerate() {
        let before = match (index, &bar.chip) {
            // The chip's own band takes one of the cells that part it from the first key.
            (0, Some(_)) => bar.gap.saturating_sub(1),
            (0, None) => 1,
            _ => bar.gap,
        };
        spans.push(Span::raw(" ".repeat(before)));
        let split = hint.label.find(' ').unwrap_or(hint.label.len());
        let (key, words) = hint.label.split_at(split);
        let key_style = if index == 0 { primary } else { plain };
        spans.push(Span::styled(key.to_string(), key_style));
        spans.push(Span::styled(words.to_string(), secondary));
    }
    let mut line = Line::from(spans);
    if let Some((at, parts)) = status {
        line.push_span(Span::raw(" ".repeat(at.saturating_sub(line.width()))));
        for (text, style) in parts {
            line.push_span(Span::styled(text, style));
        }
    }
    frame.render_widget(Paragraph::new(hovered(state, look, line, area, &bar)), area);
}

/// The two quiet lines at the foot of a conversation page, drawn as the last rows of the composer's
/// lines so the page has no other bottom part.
///
/// The first names where the operator is — the repository folder and branch and the shown bot — and,
/// while another bot waits for the operator, the cue that reaches it at the right edge. A line the
/// status row draws today takes the first line's place while it stands, in its own colours, so no
/// notice is lost now that no key legend row draws under the page. The second holds what the app
/// knows of the shown bot's last run on the left and the model the run asked for at the right,
/// each value left out where the app does not know it.
pub fn page_footer(state: &State, look: &Look, width: usize) -> Vec<Line<'static>> {
    let bot = state.chat_view.bot.as_ref().map(|bot| bot.0.as_str());
    // Under the health and settings lists the same rows stand with no page above them.
    let page = state.health.is_none();
    vec![
        footer_place_line(state, look, width, bot, page),
        footer_run_line(state, look, width),
    ]
}

/// The same two rows under a run's page, for the bot that ran and the run itself: its own tokens
/// and cost, and the model where the steps held are this run's, from the live store while it
/// names the run and else from the run's kept store.
pub fn run_footer(state: &State, look: &Look, width: usize) -> Vec<Line<'static>> {
    let read = state.health.as_ref().and_then(|open| open.run.as_ref());
    let run = read.and_then(|read| read.detail.as_ref());
    let bot = run
        .map(|run| run.bot_id.as_str())
        .filter(|id| !id.is_empty());
    let shown = state.chat_view.bot.as_ref().map(|bot| bot.0.as_str());
    let store = run.and_then(|run| state.steps_of(&run.run_id));
    let usage = store.map(|store| store.usage());
    let cost = run
        .and_then(|run| run.cost_usd)
        .or_else(|| usage.as_ref().and_then(|usage| usage.cost_usd));
    let tokens = usage
        .as_ref()
        .map_or((None, None), |usage| (usage.tokens_in, usage.tokens_out));
    let left = spent_words(look, tokens, cost.map(|cost| format!("${cost:.4}")));
    let model = store.and_then(|store| store.run.as_ref()?.model.as_deref());
    let separator = look.glyph(|glyphs| glyphs.separator);
    let right = model.map_or_else(String::new, |model| model_words(model, separator));
    vec![
        footer_place_line(state, look, width, bot.or(shown), false),
        split_line(look, width, left, right),
    ]
}

/// The tokens a run took in and gave out and what it cost, each left out where it is not known.
fn spent_words(
    look: &Look,
    (tokens_in, tokens_out): (Option<u64>, Option<u64>),
    cost: Option<String>,
) -> String {
    let up = look.glyph(|glyphs| glyphs.arrow_up);
    let down = look.glyph(|glyphs| glyphs.arrow_down);
    let tokens: Vec<String> = [(up, tokens_in), (down, tokens_out)]
        .into_iter()
        .filter_map(|(arrow, tokens)| Some(format!("{arrow}{}", compact_tokens(tokens?))))
        .collect();
    let tokens = Some(tokens.join(" ")).filter(|tokens| !tokens.is_empty());
    let parts: Vec<String> = tokens.into_iter().chain(cost).collect();
    let separator = look.glyph(|glyphs| glyphs.separator);
    parts.join(&format!(" {separator} "))
}

/// The place of the checkout: from the operator's home folder where it stands under it, else its
/// folder name. Absent while the path names no folder.
fn checkout_folder(checkout: &str, home: Option<&std::path::Path>) -> Option<String> {
    let path = std::path::Path::new(checkout);
    let under_home = home
        .filter(|home| home.parent().is_some())
        .and_then(|home| path.strip_prefix(home).ok())
        .filter(|rest| !rest.as_os_str().is_empty());
    if let Some(rest) = under_home {
        return Some(format!("~/{}", rest.to_string_lossy()));
    }
    path.file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .filter(|name| !name.is_empty())
}

/// The other bots that wait for the operator, each once, oldest question first. Absent while only
/// the shown bot waits or no bot does. A question of another bot never moves the focus and never
/// changes the draft; it only names itself here.
fn waiting_other_bots(state: &State, shown: Option<&str>) -> Vec<String> {
    let mut seen: Vec<&str> = Vec::new();
    let mut names: Vec<String> = Vec::new();
    for item in crate::state::waiting_items(state) {
        if Some(item.bot_id.as_str()) == shown || seen.contains(&item.bot_id.as_str()) {
            continue;
        }
        seen.push(item.bot_id.as_str());
        names.push(printable(&crate::state::bot_name(state, &item.bot_id)));
    }
    names
}

/// The width a line's spans take.
fn spans_width(spans: &[Span<'static>]) -> usize {
    spans
        .iter()
        .map(|span| UnicodeWidthStr::width(span.content.as_ref()))
        .sum()
}

/// The words the first footer line carries while no questions read has landed, which the header
/// line drew in the place of a count it did not have.
const QUESTIONS_NOT_READ: &str = "Questions not read";

/// The warning that stands on the page and its style: a failed or old status read or a channel that
/// does not listen, then a questions read that never landed, then a source of this page that did
/// not read, then how old the page is.
fn page_warning(state: &State, look: &Look) -> Option<(String, Style)> {
    if let Some(words) = crate::components::header::flag(state) {
        // Under the health list the list itself names the channels that do not listen, so that
        // flag gives way there; a failed or old read still stands.
        if !(state.health_list_stands() && words.starts_with("listener ")) {
            let style = match crate::components::header::is_failure(&words) {
                true => look.role(|roles| roles.flag_failed),
                false => look.role(|roles| roles.flag_stale),
            };
            return Some((printable(&words), style));
        }
    }
    // A screen that never read the questions holds no list of them, and silence would read as
    // none, so the failure stands in the header's old words and its failure colour. A failed
    // status read above still wins.
    if crate::state::questions_unread(state) {
        return Some((
            QUESTIONS_NOT_READ.to_string(),
            look.role(|roles| roles.flag_failed),
        ));
    }
    let stale = look.role(|roles| roles.flag_stale);
    if let Some(unread) = crate::state::page_unread(state) {
        let error = crate::state::shown_timeline(state).and_then(|shown| shown.error.as_deref());
        let words = crate::components::schedule_line::unread_words(unread, error);
        return Some((words, stale));
    }
    crate::components::header::updated_label(state)
        .map(|words| (words, look.role(|roles| roles.footer)))
}

/// The first footer line: the status row's own words while one stands, else the place the operator
/// is and the bot the page is about, with the cue for another bot at the right edge. `page` says
/// that the shown bot's page stands above: only there does its own question show and can `/bots` be
/// typed.
fn footer_place_line(
    state: &State,
    look: &Look,
    width: usize,
    bot: Option<&str>,
    page: bool,
) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    // What the status row draws today takes the line while it stands, in the colours it draws in.
    let status = crate::components::status_line::bar_parts(state, look, width, None);
    if !status.is_empty() {
        let spans = without_speaker(status, width)
            .into_iter()
            .map(|(text, style)| Span::styled(text, style))
            .collect();
        return clip_spans(spans, width, ellipsis);
    }
    let muted = look.role(|roles| roles.footer);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let name = bot
        .map(|bot| printable(&crate::state::bot_name(state, bot)))
        .unwrap_or_default();
    // The repository folder and branch, when the app knows them, then the shown bot's name.
    let mut left = String::new();
    let home = std::env::var_os("HOME").map(std::path::PathBuf::from);
    let folder = state.checkout.as_deref();
    if let Some(folder) = folder.and_then(|path| checkout_folder(path, home.as_deref())) {
        left.push_str(&printable(&folder));
    }
    if let Some(branch) = state.branch.as_deref() {
        if left.is_empty() {
            left.push_str(&printable(branch));
        } else {
            left.push_str(&format!(" ({})", printable(branch)));
        }
    }
    if !left.is_empty() && !name.is_empty() {
        left.push_str(&format!(" {separator} "));
    }
    left.push_str(&name);
    // What the app could not read, or read too long ago, stands in the place of the repository, so
    // a quiet page never passes for one with nothing to say. The cue keeps its own edge beside it.
    let warning = page_warning(state, look);
    let muted = warning.as_ref().map_or(muted, |(_, style)| *style);
    let short = warning.as_ref().map_or(name, |(words, _)| words.clone());
    if warning.is_some() {
        left.clone_from(&short);
    }
    // The cue for the other bots that wait gives way in two steps when the line is too narrow for
    // it: first the repository gives way to the bot's name alone, then the cue counts the wait
    // instead of naming the bots. While the bots list is what the screen draws there is no cue,
    // since the list itself shows every bot that waits.
    // A run's page and the settings list show no question of their own, so their cue counts the bot
    // they name as well. The health list names each bot that waits, so it draws none.
    let others = waiting_other_bots(state, bot.filter(|_| page));
    let bots_listed = state.list_open && state.health.is_none();
    if !others.is_empty() && !bots_listed && !state.health_list_stands() {
        let attention = look.role(|roles| roles.mark_needs_you);
        // While several bots wait the cue names the first and counts the rest behind it.
        let named = if others.len() == 1 {
            others[0].clone()
        } else {
            format!("{} +{}", others[0], others.len() - 1)
        };
        let keys = match page {
            true => format!("/bots or {}", state.alt_key.chord("N")),
            false => "Ctrl+N".to_string(),
        };
        let mut cue = format!("? {named} needs you {separator} {keys}");
        if UnicodeWidthStr::width(left.as_str()) + UnicodeWidthStr::width(cue.as_str()) >= width {
            left = short;
        }
        if UnicodeWidthStr::width(left.as_str()) + UnicodeWidthStr::width(cue.as_str()) >= width {
            let noun = if others.len() == 1 {
                "needs you"
            } else {
                "need you"
            };
            let key = if page { "/bots" } else { "Ctrl+N" };
            cue = format!("? {} {noun} {separator} {key}", others.len());
        }
        // The cue stands whole with a blank before it, and the words beside it take what is left.
        let room = width.saturating_sub(UnicodeWidthStr::width(cue.as_str()) + 1);
        let mut spans = clip_spans(vec![Span::styled(left, muted)], room, ellipsis).spans;
        let used = spans_width(&spans) + UnicodeWidthStr::width(cue.as_str());
        spans.push(Span::raw(" ".repeat(width.saturating_sub(used))));
        spans.push(Span::styled(cue, attention));
        return clip_spans(spans, width, ellipsis);
    }
    clip_spans(vec![Span::styled(left, muted)], width, ellipsis)
}

/// A token count in the quiet short form: plain under a thousand, then thousands and millions.
pub(crate) fn compact_tokens(tokens: u64) -> String {
    match tokens {
        0..1_000 => format!("{tokens}"),
        1_000..1_000_000 => format!("{}k", tokens / 1_000),
        _ => format!("{}M", tokens / 1_000_000),
    }
}

/// The second footer line: what the app knows of the shown bot's newest ended run on the left —
/// the tokens it used and what they cost, each left out where no record named it — and the model
/// the run asked for at the right. The live store answers while it names the shown bot and holds
/// a run at least as new as the newest ended run the page lists, as it does today; otherwise the
/// kept store of that run answers, and no older run's numbers stand in for it. Before a first run
/// of the bot ends the left side stays empty. The app knows no share of the context, so it names
/// none. While the two do not fit with at least one blank between them the model gives way whole
/// rather than cut in half, and the values are cut with the ellipsis only when they alone are too
/// long.
fn footer_run_line(state: &State, look: &Look, width: usize) -> Line<'static> {
    let separator = look.glyph(|glyphs| glyphs.separator);
    let mut left = String::new();
    let mut right = String::new();
    let ended = newest_ended_run(state);
    if live_store_answers(state, ended) {
        let usage = state.steps.usage();
        if a_run_has_ended(state) {
            let cost = usage.cost_usd.map(|cost| format!("${cost:.2}"));
            left = spent_words(look, (usage.tokens_in, usage.tokens_out), cost);
        }
        if let Some(model) = state
            .steps
            .run
            .as_ref()
            .and_then(|run| run.model.as_deref())
        {
            right = model_words(model, separator);
        }
    } else if let Some(store) = ended
        .and_then(|run| run.run_id.as_deref())
        .and_then(|id| state.kept.of(id))
    {
        // The kept store answers with the newest ended run's own facts; where it holds none, the
        // parts stay away rather than an older run's numbers passing for the newest one's.
        let usage = store.usage();
        let cost = usage.cost_usd.map(|cost| format!("${cost:.2}"));
        left = spent_words(look, (usage.tokens_in, usage.tokens_out), cost);
        if let Some(model) = store.run.as_ref().and_then(|run| run.model.as_deref()) {
            right = model_words(model, separator);
        }
    }
    split_line(look, width, left, right)
}

/// The newest run of the shown page that has ended, in the order the page sorts its runs by: run
/// ids sort by the time a run started. Absent while the page lists no ended run.
fn newest_ended_run(state: &State) -> Option<&RunEntry> {
    let entries = &crate::state::shown_timeline(state)?
        .payload
        .as_ref()?
        .entries;
    entries
        .iter()
        .filter_map(|entry| match entry {
            TimelineEntry::Run(run) if run.run_id.is_some() => Some(run),
            _ => None,
        })
        .filter(|run| !matches!(run.state.as_str(), "working" | "queued"))
        .max_by(|left, right| left.run_id.cmp(&right.run_id))
}

/// Whether the live store answers for the row: it names the shown bot and holds a run at least as
/// new as the newest ended run the page lists. A store that names no run, or an older one, would
/// let its numbers pass for a newer run's, so that run's kept store answers instead.
fn live_store_answers(state: &State, ended: Option<&RunEntry>) -> bool {
    if state.chat_view.bot.is_none() || state.steps.bot != state.chat_view.bot {
        return false;
    }
    let Some(ended) = ended else {
        return true;
    };
    match state.steps.run_id.as_deref() {
        None => false,
        Some(live) => ended.run_id.as_deref().is_some_and(|id| live >= id),
    }
}

/// The values at the left and the model at the right of the second footer row.
fn split_line(look: &Look, width: usize, left: String, right: String) -> Line<'static> {
    let muted = look.role(|roles| roles.footer);
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let left_width = UnicodeWidthStr::width(left.as_str());
    let right_width = UnicodeWidthStr::width(right.as_str());
    // At least one blank stays between the values and the model, so the model gives way whole
    // before the values are cut: no two values ever run together as one word.
    let model_stands = left.is_empty() || left_width + 1 + right_width <= width;
    let mut spans = vec![Span::styled(left, muted)];
    if !right.is_empty() && model_stands {
        let used = left_width + right_width;
        spans.push(Span::raw(" ".repeat(width.saturating_sub(used))));
        spans.push(Span::styled(right, muted));
    }
    clip_spans(spans, width, ellipsis)
}

/// Whether a run of the shown bot is over: the one whose steps are read, or one the page lists.
fn a_run_has_ended(state: &State) -> bool {
    state.steps.end.is_some()
        || crate::state::shown_timeline(state)
            .and_then(|shown| shown.payload.as_ref())
            .is_some_and(|payload| {
                payload.entries.iter().any(|entry| {
                    matches!(entry, TimelineEntry::Run(run)
                        if !matches!(run.state.as_str(), "working" | "queued"))
                })
            })
}

/// A model by its own name, the part of its id after the last `/`, and the effort where the id
/// carries it as a suffix.
fn model_words(model: &str, separator: &str) -> String {
    let name = model.rsplit('/').next().unwrap_or(model);
    match name.split_once('#') {
        Some((name, effort)) if !effort.is_empty() => {
            format!("{} {separator} {}", printable(name), printable(effort))
        }
        Some((name, _)) => printable(name),
        None => printable(name),
    }
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::state::{Palette, Size, Source, StatusLine, Zone};
    use ratatui::backend::TestBackend;
    use ratatui::Terminal;

    /// A state at a size that is not the too-small context, with the keys in the given zone.
    fn state_on(zone: Zone) -> State {
        State {
            size: Size { cols: 80, rows: 24 },
            zone,
            ..State::default()
        }
    }

    /// The footer follows the zone that holds the keys, so the page, the panel and the palette
    /// each draw their own keys, and no line names a tab.
    #[test]
    fn footer_follows_focus() {
        let page = state_on(Zone::Pane);
        assert_eq!(
            key_line(&page, FooterLine::One, 80),
            "Enter Type \u{b7} Tab Bots \u{b7} \u{2191}\u{2193} Scroll"
        );
        let panel = state_on(Zone::Panel);
        assert_eq!(
            key_line(&panel, FooterLine::One, 80),
            "Enter Open \u{b7} Tab Page \u{b7} \u{2191}\u{2193} Move"
        );
        assert_eq!(
            key_line(&page, FooterLine::Two, 80),
            "/ Commands \u{b7} ? Help \u{b7} Ctrl+D Exit"
        );
        assert_eq!(
            key_line(&panel, FooterLine::Two, 80),
            "/ Commands \u{b7} ? Help \u{b7} Ctrl+D Exit"
        );
        for state in [&page, &panel] {
            assert!(!bar_line(state, 200).contains("tabs"));
            assert!(!bar_line(state, 200).contains("Alt+1"));
        }

        let palette = State {
            palette: Some(Palette::default()),
            ..state_on(Zone::Pane)
        };
        assert_eq!(
            key_line(&palette, FooterLine::One, 80),
            "\u{2191}\u{2193} Move \u{b7} Enter Run \u{b7} Esc Back"
        );
        assert_eq!(
            key_line(&palette, FooterLine::Two, 80),
            "Ctrl+C Close \u{b7} Ctrl+D Exit"
        );
    }

    /// A label that does not fit is dropped whole, and a later label still takes the room it leaves.
    #[test]
    fn key_line_drops_whole_labels() {
        let state = state_on(Zone::Panel);
        let line = |width: usize| key_line(&state, FooterLine::Two, width);
        assert_eq!(line(10), "? Help");
        assert_eq!(line(16), "Ctrl+D Exit");
        assert_eq!(line(23), "? Help \u{b7} Ctrl+D Exit");
        assert_eq!(line(33), "/ Commands \u{b7} ? Help \u{b7} Ctrl+D Exit");
        // The second exit key is listed in help only, so a wider line draws no more.
        assert_eq!(line(80), "/ Commands \u{b7} ? Help \u{b7} Ctrl+D Exit");
    }

    /// Each place names its keys as the drawings do, and a narrow row keeps the first key and
    /// the way out.
    #[test]
    fn each_place_names_its_keys() {
        let menu = State {
            palette: Some(Palette::default()),
            ..state_on(Zone::Pane)
        };
        assert_eq!(
            bar_line(&menu, 79),
            "MENU    Enter Run    \u{2191}\u{2193} Move    Esc Back"
        );
        assert_eq!(bar_line(&menu, 23), "Enter Run  Esc Back");
        let help = State {
            help: Some(crate::state::Help::default()),
            ..state_on(Zone::Pane)
        };
        assert_eq!(
            bar_line(&help, 79),
            "HELP    \u{2191}\u{2193} Scroll    Esc Back"
        );
        let run = State {
            health: Some(crate::state::Health {
                run: Some(Default::default()),
                ..Default::default()
            }),
            ..state_on(Zone::Pane)
        };
        assert_eq!(
            bar_line(&run, 79),
            "RUN    Ctrl+T shows the steps    Esc goes back"
        );
        assert_eq!(
            bar_line(&state_on(Zone::Pane), 79),
            "READ    Enter Type    \u{2191}\u{2193} Scroll    / Commands"
        );
    }

    /// A run with no step offers only the way out, and the chip says whether the run is over.
    #[test]
    fn the_steps_bar_says_whether_the_run_is_over() {
        let mut state = State {
            live: Some(crate::state::LiveView::default()),
            ..state_on(Zone::Panel)
        };
        state.steps.run = Some(Default::default());
        assert_eq!(bar_line(&state, 79), "LIVE    Esc Back    Ctrl+C Stop");
        state.steps.end = Some(Default::default());
        assert_eq!(bar_line(&state, 79), "STEPS    i Run detail    Esc Back");
    }

    /// With no bot there is no list to go to, so no hint names the key that would.
    #[test]
    fn no_hint_names_a_list_that_is_not_there() {
        let mut state = state_on(Zone::Pane);
        assert!(!bar_line(&state, 200).contains("Tab"));
        state.status.rows.rows = vec![crate::model::StatusRow {
            kind: "bot".to_string(),
            ..crate::model::StatusRow::default()
        }];
        assert!(bar_line(&state, 200).contains("Esc Bots"));
    }

    /// The status bar starts one column in and keeps every key that fits in W-1.
    #[test]
    fn footer_lines_start_one_column_in() {
        let state = state_on(Zone::Pane);
        let mut terminal = Terminal::new(TestBackend::new(34, 1)).expect("the test terminal opens");
        terminal
            .draw(|frame| {
                let area = frame.area();
                draw(frame, area, &state, &plain_look(), &[]);
            })
            .expect("the frame draws");
        let buffer = terminal.backend().buffer();
        let drawn: String = (0..34u16).map(|x| buffer[(x, 0)].symbol()).collect();
        let expected = format!(" {}", bar_line(&state, 33));
        assert_eq!(drawn.trim_end(), expected);
    }

    /// An error keeps its place beside the first key before the later keys do.
    #[test]
    fn an_error_outlasts_the_later_keys() {
        let failed = State {
            last_error: Some(StatusLine {
                source: Source::Answer,
                text: "no write".to_string(),
            }),
            ..state_on(Zone::Panel)
        };
        let row = drawn_status(&failed, 36);
        assert!(row.contains("Enter Open"), "{row:?}");
        assert!(row.contains("no write"), "{row:?}");
        assert!(!row.contains("Help"), "{row:?}");
    }

    /// A status too wide to stand beside the first hint gives way to it, so a narrow row with an
    /// error still names the key that acts.
    #[test]
    fn the_first_hint_outlives_a_wide_status() {
        let failed = State {
            last_error: Some(StatusLine {
                source: Source::Answer,
                text: "no write".to_string(),
            }),
            ..state_on(Zone::Panel)
        };
        for width in 24..36 {
            let row = drawn_status(&failed, width);
            assert!(row.contains("Enter Open"), "{width}: {row:?}");
        }
        assert!(!drawn_status(&failed, 24).contains("no write"));

        // A status that is only too long keeps its start in the room the hint leaves.
        let long = State {
            last_error: Some(StatusLine {
                source: Source::Answer,
                text: "index locked, the read is tried again".to_string(),
            }),
            ..state_on(Zone::Panel)
        };
        let row = drawn_status(&long, 40);
        assert!(row.contains("Enter Open"), "{row:?}");
        assert!(row.contains("index lo"), "{row:?}");
        assert!(row.contains('\u{2026}'), "{row:?}");
    }

    /// The row the status bar draws at a width, with the status parts the screens hand it.
    fn drawn_status(state: &State, width: u16) -> String {
        let look = plain_look();
        let status =
            crate::components::status_line::bar_parts(state, &look, usize::from(width), None);
        let mut terminal =
            Terminal::new(TestBackend::new(width, 1)).expect("the test terminal opens");
        terminal
            .draw(|frame| {
                let area = frame.area();
                draw(frame, area, state, &look, &status);
            })
            .expect("the frame draws");
        let buffer = terminal.backend().buffer();
        (0..width).map(|x| buffer[(x, 0)].symbol()).collect()
    }

    /// The second press drops an unsent draft, so the warning reads whole at every width and the
    /// chip and the keys go first.
    #[test]
    fn the_exit_warning_reads_whole_at_every_width() {
        let mut state = State {
            exit_hint: Some(crate::state::ExitHint {
                key: crate::keys::ExitKey::CtrlC,
                at: 0,
            }),
            ..state_on(Zone::Pane)
        };
        state.chat_view.bot = Some(crate::ids::BotId("pb-chat".to_string()));
        state.chat_view.mode = crate::state::ChatMode::Typing;
        for width in 24..100 {
            state.chat_view.draft = "half a line".to_string();
            let row = drawn_status(&state, width);
            let long = "Second Ctrl+C quits and drops the unsent draft to pb-chat";
            let whole = row.contains(long) || row.contains("Ctrl+C again drops draft");
            assert!(whole, "{width}: {row:?}");
            state.chat_view.draft.clear();
            let row = drawn_status(&state, width);
            assert!(row.contains("Second Ctrl+C quits"), "{width}: {row:?}");
        }
        // Where both have room the warning stands beside the chip.
        assert!(drawn_status(&state, 60).starts_with(" WRITE "));
    }

    /// A row too narrow for the line keeps the cause and gives up the speaker, because the cause is
    /// the part the reader acts on, while a row that fits the line keeps both.
    #[test]
    fn a_narrow_status_row_drops_the_speaker() {
        let state = State {
            last_error: Some(StatusLine {
                source: Source::Answer,
                text: "bots-ui: answer timed out after 1s, it may have landed".to_string(),
            }),
            ..state_on(Zone::Pane)
        };
        let wide = drawn_status(&state, 160);
        assert!(wide.contains("bots-ui:"), "{wide}");

        // The room beside the first key holds the whole cause once the speaker is gone.
        let beside = drawn_status(&state, 74);
        assert!(beside.contains("Enter Type"), "{beside}");
        assert!(beside.contains("it may have landed"), "{beside}");

        let narrow = drawn_status(&state, 56);
        assert!(narrow.contains("answer timed out"), "{narrow}");
        assert!(!narrow.contains("bots-ui:"), "{narrow}");
    }

    /// No cell of a conversation is a button that is not drawn, so a click on its quiet last rows
    /// never sends the draft.
    #[test]
    fn a_click_under_the_message_box_presses_no_hidden_key() {
        for (cols, rows) in [(24, 8), (40, 24), (80, 24), (120, 40)] {
            let mut state = state_on(Zone::Pane);
            state.size = crate::state::Size { cols, rows };
            state.mouse = true;
            state.chat_view.bot = Some(crate::ids::BotId("hello".to_string()));
            state.chat_view.mode = crate::state::ChatMode::Typing;
            state.chat_view.draft = "hi".to_string();
            assert!(footer_buttons(&state).is_empty());
            for row in rows - 2..rows {
                for column in 0..cols {
                    let effects =
                        crate::update::update(&mut state, crate::state::Msg::Click { column, row });
                    assert!(effects.is_empty(), "{column},{row}: {effects:?}");
                    assert_eq!(state.chat_view.draft, "hi");
                    assert_eq!(state.chat_view.mode, crate::state::ChatMode::Typing);
                    assert!(!state.list_open, "{column},{row}");
                }
            }
        }
    }

    /// A page that could not be read whole says so in its footer, beside the cue for another bot,
    /// and both stand apart on a narrow line.
    #[test]
    fn a_warning_takes_the_place_of_the_repository_and_leaves_the_cue() {
        let look = plain_look();
        let words = |state: &State, width: usize| -> String {
            let line = page_footer(state, &look, width).remove(0);
            line.spans
                .iter()
                .map(|span| span.content.as_ref())
                .collect()
        };
        let mut state = state_on(Zone::Pane);
        state.chat_view.bot = Some(crate::ids::BotId("hello".to_string()));
        let mut unread = state.clone();
        unread.timelines.by_bot.insert(
            "hello".to_string(),
            crate::state::Shown {
                payload: Some(crate::model::TimelinePayload {
                    items: "error".to_string(),
                    ..crate::model::TimelinePayload::default()
                }),
                error: None,
            },
        );
        let mut failed = state.clone();
        failed.status.error = Some("the read broke".to_string());
        for (state, warning) in [(unread, "questions unavailable"), (failed, "status failed")] {
            assert!(words(&state, 80).starts_with(warning), "{warning}");
            let mut asked = state.clone();
            asked.inbox.rows = vec![crate::model::InboxItem {
                id: crate::ids::ItemId("q".to_string()),
                bot_id: "digest".to_string(),
                state: crate::model::ItemState::Open,
                ..crate::model::InboxItem::default()
            }];
            let line = words(&asked, 80);
            assert!(line.starts_with(warning), "{line}");
            assert!(line.contains(" ? digest needs you"), "{line}");
            let narrow = words(&asked, 30);
            assert!(narrow.ends_with(" ? 1 needs you \u{b7} /bots"), "{narrow}");
        }
    }

    /// The footer's cue counts every other bot that waits, each bot once: the long cue names the
    /// first and counts the rest behind it, and the short cue says how many bots wait.
    #[test]
    fn the_short_cue_counts_every_other_bot_that_waits() {
        let look = plain_look();
        let separator = look.glyph(|glyphs| glyphs.separator);
        let ask = |bot: &str, at: &str| crate::model::InboxItem {
            id: crate::ids::ItemId(format!("item-{bot}-{at}")),
            bot_id: bot.to_string(),
            question: format!("A question for {bot}?"),
            state: crate::model::ItemState::Open,
            at: at.to_string(),
            ..crate::model::InboxItem::default()
        };
        let words = |line: &Line<'static>| -> String {
            line.spans
                .iter()
                .map(|span| span.content.as_ref())
                .collect()
        };
        let mut state = state_on(Zone::Pane);
        state.chat_view.bot = Some(crate::ids::BotId("hello".to_string()));
        // Three other bots wait, digest on two questions, and the shown bot waits too: the shown
        // bot is never counted and each other bot counts once.
        state.inbox.rows = vec![
            ask("digest", "2026-12-01T00:00:00.000Z"),
            ask("hello", "2026-12-01T00:30:00.000Z"),
            ask("digest", "2026-12-01T01:00:00.000Z"),
            ask("nightly", "2026-12-01T02:00:00.000Z"),
            ask("archive", "2026-12-01T03:00:00.000Z"),
        ];
        // Room for the long cue: it names the first bot and counts the rest behind it.
        let line = footer_place_line(&state, &look, 120, Some("hello"), true);
        let text = words(&line);
        let long = format!(
            "? digest +2 needs you {separator} /bots or {}",
            state.alt_key.chord("N")
        );
        assert!(text.contains(&long), "{text:?}");
        // A keyboard that is no Mac's names the same key its own way.
        state.alt_key = crate::keys::AltKey::Alt;
        let text = words(&footer_place_line(&state, &look, 120, Some("hello"), true));
        assert!(text.contains("/bots or Alt+N"), "{text:?}");
        // Too narrow for the long cue: the short cue counts the bots that wait, not the questions.
        let line = footer_place_line(&state, &look, 30, Some("hello"), true);
        let text = words(&line);
        let short = format!("? 3 need you {separator} /bots");
        assert!(text.contains(&short), "{text:?}");
        assert!(
            !text.contains("digest"),
            "the short cue names no bot: {text:?}"
        );
        // One other bot waits, on two questions: the count reads singular and stays one bot.
        state.inbox.rows.retain(|item| item.bot_id == "digest");
        let line = footer_place_line(&state, &look, 30, Some("hello"), true);
        let text = words(&line);
        let short = format!("? 1 needs you {separator} /bots");
        assert!(text.contains(&short), "{text:?}");
    }

    /// Under the health list the place row stays quiet: the list itself names the listener that is
    /// down and the bot that waits, so neither the warning nor the cue takes the row. A plain page
    /// keeps the warning, and a read that failed still wins under the list.
    #[test]
    fn the_health_list_keeps_the_quiet_place_row() {
        let look = plain_look();
        let words = |state: &State, width: usize| -> String {
            let line = page_footer(state, &look, width).remove(0);
            line.spans
                .iter()
                .map(|span| span.content.as_ref())
                .collect()
        };
        let mut state = state_on(Zone::Pane);
        state.size = Size {
            cols: 120,
            rows: 40,
        };
        state.now = 1_795_641_244_000;
        state.chat_view.bot = Some(crate::ids::BotId("hello".to_string()));
        state.branch = Some("main".to_string());
        state.status.last_ok_at = Some(state.now);
        state.inbox.last_ok_at = Some(state.now);
        state.chat.last_ok_at = Some(state.now);
        state.status.rows.listeners = vec![crate::model::ListenerRow {
            identity: "o/r".to_string(),
            channel: "telegram".to_string(),
            state: "down".to_string(),
            since: None,
        }];
        state.inbox.rows = vec![crate::model::InboxItem {
            id: crate::ids::ItemId("q".to_string()),
            bot_id: "hello".to_string(),
            question: "Ship it?".to_string(),
            state: crate::model::ItemState::Open,
            at: "2026-11-25T21:12:04.000Z".to_string(),
            ..crate::model::InboxItem::default()
        }];
        // A plain page: the listener warning takes the place of the repository.
        let plain = words(&state, 120);
        assert!(plain.contains("listener down: telegram"), "{plain}");
        // The health list open: the quiet place row stands, since the list names both facts.
        state.health = Some(crate::state::Health::default());
        let listed = words(&state, 120);
        assert!(!listed.contains("listener down"), "{listed}");
        assert!(!listed.contains("needs you"), "{listed}");
        assert!(listed.contains("main"), "{listed}");
        assert!(listed.contains("hello"), "{listed}");
        // A questions read that failed still wins under the list.
        state.inbox.error = Some("index locked".to_string());
        state.inbox.last_ok_at = None;
        let failed = words(&state, 120);
        assert!(failed.starts_with("Questions not read"), "{failed}");
    }

    /// A questions read that never landed says so on the quiet page at every size, in the failure
    /// colour the header used, and a read that landed since takes the words away; a failed status
    /// read still wins over it.
    #[test]
    fn a_questions_read_that_never_landed_says_so_on_the_page() {
        let look = plain_look();
        let first_line = |state: &State, width: usize| -> String {
            let line = page_footer(state, &look, width).remove(0);
            line.spans
                .iter()
                .map(|span| span.content.as_ref())
                .collect()
        };
        let mut state = state_on(Zone::Pane);
        state.chat_view.bot = Some(crate::ids::BotId("hello".to_string()));
        // The first questions read failed and no read has landed since.
        state.inbox.error = Some("index locked".to_string());
        for (cols, rows) in [(24, 8), (80, 24), (120, 40)] {
            state.size = Size { cols, rows };
            let line = first_line(&state, usize::from(cols));
            assert!(
                line.starts_with("Questions not read"),
                "{cols}x{rows}: {line:?}"
            );
        }
        // The words stand in the failure colour, not in the quiet footer ink.
        let line = page_footer(&state, &look, 80).remove(0);
        let failed = look.role(|roles| roles.flag_failed);
        assert!(
            line.spans.iter().any(|span| {
                span.content.as_ref() == "Questions not read" && span.style == failed
            }),
            "{line:?}"
        );
        // A read that landed since takes the warning away, even while the old error is held.
        state.inbox.last_ok_at = Some(1);
        for (cols, rows) in [(24, 8), (80, 24), (120, 40)] {
            state.size = Size { cols, rows };
            let line = first_line(&state, usize::from(cols));
            assert!(
                !line.contains("Questions not read"),
                "{cols}x{rows}: {line:?}"
            );
            assert!(line.starts_with("hello"), "{cols}x{rows}: {line:?}");
        }
        // A failed status read still wins over the questions warning.
        let mut both = state.clone();
        both.inbox.last_ok_at = None;
        both.status.error = Some("the read broke".to_string());
        let line = first_line(&both, 80);
        assert!(line.starts_with("status failed"), "{line:?}");
        assert!(!line.contains("Questions not read"), "{line:?}");
    }

    /// The run line keeps at least one blank between the values and the model: while both do not
    /// fit the model gives way whole rather than cut in half, and only values too long alone are
    /// cut with the ellipsis, so no two values ever run together as one word.
    #[test]
    fn the_model_gives_way_whole_before_the_run_values_are_cut() {
        let look = plain_look();
        let run_line = |state: &State, width: usize| -> String {
            let line = page_footer(state, &look, width).remove(1);
            line.spans
                .iter()
                .map(|span| span.content.as_ref())
                .collect()
        };
        let mut state = state_on(Zone::Pane);
        state.chat_view.bot = Some(crate::ids::BotId("hello".to_string()));
        state.steps.bot = Some(crate::ids::BotId("hello".to_string()));
        state.steps.usage_records = vec![crate::model::StepRecord {
            record: "usage".to_string(),
            scope: Some("run".to_string()),
            tokens_in: Some(92_000),
            tokens_out: Some(238),
            cost_usd: Some(0.42),
            ..Default::default()
        }];
        state.steps.end = Some(crate::model::StepRecord {
            record: "end".to_string(),
            ..Default::default()
        });
        let left = "\u{2191}92k \u{2193}238 \u{b7} $0.42";
        let long = "opus-4.5-20261201-long";
        state.steps.run = Some(crate::model::StepRecord {
            record: "run".to_string(),
            model: Some(format!("cli-pi/{long}")),
            ..Default::default()
        });
        // At 80 both stand: the model whole at the right edge, with blanks before it.
        let gap = 80 - left.chars().count() - long.chars().count();
        assert_eq!(
            run_line(&state, 80),
            format!("{left}{}{long}", " ".repeat(gap))
        );
        // At 39 and at 24 the two do not fit: the model gives way whole and the values stand.
        for width in [39, 24] {
            assert_eq!(run_line(&state, width), left, "{width}");
        }
        // Where they fit with exactly one blank to spare, the blank is kept and neither is cut.
        let snug = "opus-4.5-20261201";
        state.steps.run = Some(crate::model::StepRecord {
            record: "run".to_string(),
            model: Some(format!("cli-pi/{snug}")),
            ..Default::default()
        });
        let width = left.chars().count() + 1 + snug.len();
        assert_eq!(run_line(&state, width), format!("{left} {snug}"));
        // Values too long alone are cut with the ellipsis once the model has given way.
        state.steps.usage_records = vec![crate::model::StepRecord {
            record: "usage".to_string(),
            scope: Some("run".to_string()),
            tokens_in: Some(1_234_567_890),
            tokens_out: Some(1_234_567_890),
            cost_usd: Some(12_345_678.25),
            ..Default::default()
        }];
        let line = run_line(&state, 24);
        assert!(line.ends_with('\u{2026}'), "{line:?}");
        assert!(!line.contains("cli-pi"), "{line:?}");
        assert_eq!(line.chars().count(), 24, "{line:?}");
    }

    /// A narrow run page keeps its hints whole and lets them go one at a time, never the way back.
    #[test]
    fn the_run_hints_shorten_in_whole_steps() {
        let mut state = State {
            health: Some(crate::state::Health {
                run: Some(Default::default()),
                ..Default::default()
            }),
            ..State::default()
        };
        state.size = crate::state::Size { cols: 80, rows: 24 };
        for width in [80, 40, 30, 24, 12] {
            let words: Vec<String> = run_bar(&state, width)
                .hints
                .into_iter()
                .map(|hint| hint.label)
                .collect();
            let shown = words.join(" \u{b7} ");
            assert!(shown.ends_with("back"), "{width}: {shown}");
            assert!(shown.width() < width, "{width}: {shown}");
        }
    }

    /// The health and settings lists cover the whole screen and draw no key bar, so no cell of
    /// their blank last row stands for a key.
    #[test]
    fn a_health_or_settings_list_has_no_hidden_keys() {
        for settings in [false, true] {
            for (cols, rows) in [(24, 8), (40, 10), (80, 24), (120, 40)] {
                let mut state = state_on(Zone::Pane);
                state.size = Size { cols, rows };
                state.health = Some(crate::state::Health {
                    settings,
                    ..Default::default()
                });
                assert!(drawn_bar(&state).is_none(), "{cols}x{rows}");
                assert!(footer_buttons(&state).is_empty(), "{cols}x{rows}");
                for column in 0..cols {
                    assert_eq!(key_at(&state, column, rows - 1), None, "{cols}x{rows}");
                }
            }
        }
    }

    /// A question of the shown bot stays said on the settings list, also when the bots list is
    /// open under it, and the key the cue names opens it. The bots list itself drops the cue, and
    /// so does the health list, whose own rows name the bot that waits; its key still opens the
    /// question.
    #[test]
    fn a_list_over_the_bots_list_still_says_who_waits() {
        let look = plain_look();
        let mut state = state_on(Zone::Panel);
        state.chat_view.bot = Some(crate::ids::BotId("hello".to_string()));
        state.inbox.last_ok_at = Some(0);
        state.inbox.rows = vec![crate::model::InboxItem {
            id: crate::ids::ItemId("q".to_string()),
            bot_id: "hello".to_string(),
            state: crate::model::ItemState::Open,
            ..crate::model::InboxItem::default()
        }];
        state.closed_questions.push(state.inbox.rows[0].id.clone());
        state.list_open = true;
        let first = |state: &State| -> String {
            let line = page_footer(state, &look, 80).remove(0);
            line.spans
                .iter()
                .map(|span| span.content.as_ref())
                .collect()
        };
        assert!(!first(&state).contains("needs you"));
        // The health list names the waiting bot in its own rows, so its place row stays quiet.
        let mut health = state.clone();
        health.health = Some(crate::state::Health::default());
        let line = first(&health);
        assert!(!line.contains("needs you"), "{line:?}");
        crate::update::update(&mut health, crate::state::Msg::Key(Key::Ctrl('n')));
        assert!(health.health.is_none() && health.overlay.is_some());
        // The settings list names neither the wait nor the channels, so the cue stands there.
        let mut settings = state.clone();
        settings.health = Some(crate::state::Health {
            settings: true,
            ..Default::default()
        });
        let line = first(&settings);
        assert!(
            line.ends_with("? hello needs you \u{b7} Ctrl+N"),
            "{line:?}"
        );
        crate::update::update(&mut settings, crate::state::Msg::Key(Key::Ctrl('n')));
        assert!(settings.health.is_none() && settings.overlay.is_some());
    }

    /// A page of the shown bot that lists these runs, oldest first, each in the state word given.
    fn page_with_runs(runs: &[(&str, &str)]) -> State {
        let mut state = state_on(Zone::Pane);
        state.chat_view.bot = Some(crate::ids::BotId("hello".to_string()));
        let entries = runs
            .iter()
            .map(|(id, word)| {
                crate::model::TimelineEntry::Run(crate::model::RunEntry {
                    run_id: Some((*id).to_string()),
                    state: (*word).to_string(),
                    ..crate::model::RunEntry::default()
                })
            })
            .collect();
        state.timelines.by_bot.insert(
            "hello".to_string(),
            crate::state::Shown {
                payload: Some(crate::model::TimelinePayload {
                    entries,
                    ..crate::model::TimelinePayload::default()
                }),
                error: None,
            },
        );
        state
    }

    /// Fills the kept store of one run with these records, as a read that ended would.
    fn hold_run(state: &mut State, run_id: &str, records: Vec<crate::model::StepRecord>) {
        let id = state.kept.begin(run_id);
        assert!(state.kept.add(id, run_id, records, 0));
        assert!(state
            .kept
            .finish(id, run_id, crate::state::FollowEnd::Ended));
    }

    /// The record that opens a run and names the model it asked for.
    fn run_record(model: &str) -> crate::model::StepRecord {
        crate::model::StepRecord {
            record: "run".to_string(),
            model: Some(model.to_string()),
            ..crate::model::StepRecord::default()
        }
    }

    /// A usage record that counts the whole run, so the store reads it as the run's own total.
    fn usage_record(tokens_in: u64, tokens_out: u64, cost_usd: f64) -> crate::model::StepRecord {
        crate::model::StepRecord {
            record: "usage".to_string(),
            scope: Some("run".to_string()),
            tokens_in: Some(tokens_in),
            tokens_out: Some(tokens_out),
            cost_usd: Some(cost_usd),
            ..crate::model::StepRecord::default()
        }
    }

    /// The record that closes a run.
    fn end_record() -> crate::model::StepRecord {
        crate::model::StepRecord {
            record: "end".to_string(),
            ..crate::model::StepRecord::default()
        }
    }

    /// The words of the footer's second row at a width.
    fn run_line_words(state: &State, width: usize) -> String {
        let line = page_footer(state, &plain_look(), width).remove(1);
        line.spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect()
    }

    /// A finished run whose steps are kept shows its tokens, its cost and its model on the row,
    /// even while the live store holds no run of the shown bot: the row reads the kept store of
    /// the newest ended run the page lists.
    #[test]
    fn a_finished_run_with_a_kept_store_shows_its_facts() {
        let mut state = page_with_runs(&[("r1", "done")]);
        hold_run(
            &mut state,
            "r1",
            vec![
                run_record("cli-pi/deepseek-v4.1-flash#high"),
                usage_record(74_000, 214, 0.04),
                end_record(),
            ],
        );
        let line = run_line_words(&state, 120);
        assert!(
            line.starts_with("\u{2191}74k \u{2193}214 \u{b7} $0.04"),
            "{line:?}"
        );
        assert!(
            line.ends_with("deepseek-v4.1-flash \u{b7} high"),
            "{line:?}"
        );
    }

    /// A finished run with no kept store shows no facts: the parts the app does not hold stay
    /// away rather than falling back to an older run.
    #[test]
    fn a_finished_run_without_a_kept_store_shows_no_facts() {
        let state = page_with_runs(&[("r1", "done")]);
        assert_eq!(run_line_words(&state, 120), "");
    }

    /// A newer ended run without a usage record shows none of an older run's numbers: its own
    /// unknown parts stay away, and neither an older kept store nor the live store's older run
    /// stands in for it.
    #[test]
    fn a_newer_run_without_usage_shows_no_older_runs_numbers() {
        let mut state = page_with_runs(&[("r1", "done"), ("r2", "done")]);
        hold_run(
            &mut state,
            "r1",
            vec![
                run_record("cli-pi/old-model"),
                usage_record(74_000, 214, 0.04),
            ],
        );
        // The newer run's kept store names its model but holds no usage record.
        hold_run(&mut state, "r2", vec![run_record("cli-pi/new-model")]);
        let line = run_line_words(&state, 120);
        assert!(!line.contains("74k"), "{line:?}");
        assert!(!line.contains("$0.04"), "{line:?}");
        assert!(!line.contains("old-model"), "{line:?}");
        assert!(line.ends_with("new-model"), "{line:?}");
        // With no kept store for the newer run at all the row stays empty.
        let mut state = page_with_runs(&[("r1", "done"), ("r2", "done")]);
        hold_run(
            &mut state,
            "r1",
            vec![
                run_record("cli-pi/old-model"),
                usage_record(74_000, 214, 0.04),
            ],
        );
        assert_eq!(run_line_words(&state, 120), "");
        // Nor does the live store's older run stand in for the newer one.
        let mut state = page_with_runs(&[("r1", "done"), ("r2", "done")]);
        state.steps.bot = Some(crate::ids::BotId("hello".to_string()));
        state.steps.run_id = Some("r1".to_string());
        state.steps.run = Some(run_record("cli-pi/old-model"));
        state.steps.usage_records = vec![usage_record(74_000, 214, 0.04)];
        state.steps.end = Some(end_record());
        assert_eq!(run_line_words(&state, 120), "");
    }

    /// Another bot's kept run is never shown: the row reads only the runs the shown bot's own
    /// page lists, and a live store that names another bot answers for nothing here.
    #[test]
    fn another_bots_kept_run_is_never_shown() {
        let mut state = page_with_runs(&[("r1", "done")]);
        hold_run(
            &mut state,
            "r9",
            vec![
                run_record("cli-pi/other-model"),
                usage_record(99_000, 999, 0.99),
            ],
        );
        if let Some(kept) = state.kept.by_run.get_mut("r9") {
            kept.store.bot = Some(crate::ids::BotId("digest".to_string()));
        }
        assert_eq!(run_line_words(&state, 120), "");
        // A live store that names another bot shows nothing either, though it holds facts.
        let mut state = page_with_runs(&[("r1", "done")]);
        state.steps.bot = Some(crate::ids::BotId("digest".to_string()));
        state.steps.run_id = Some("r9".to_string());
        state.steps.run = Some(run_record("cli-pi/other-model"));
        state.steps.usage_records = vec![usage_record(99_000, 999, 0.99)];
        state.steps.end = Some(end_record());
        assert_eq!(run_line_words(&state, 120), "");
    }

    /// The live store wins for a working run: while it names the shown bot and holds a run at
    /// least as new as the newest ended run the page lists, its own numbers stand, and before a
    /// first run has ended the row keeps no tokens and no cost.
    #[test]
    fn the_live_store_wins_for_a_working_run() {
        // An older run ended with kept facts; the working run's own numbers stand beside its model.
        let mut state = page_with_runs(&[("r1", "done"), ("r2", "working")]);
        hold_run(
            &mut state,
            "r1",
            vec![
                run_record("cli-pi/old-model"),
                usage_record(74_000, 214, 0.04),
            ],
        );
        state.steps.bot = Some(crate::ids::BotId("hello".to_string()));
        state.steps.run_id = Some("r2".to_string());
        state.steps.run = Some(run_record("cli-pi/deepseek-v4.1-flash#high"));
        state.steps.usage_records = vec![usage_record(18_000, 52, 0.01)];
        let line = run_line_words(&state, 120);
        assert!(
            line.starts_with("\u{2191}18k \u{2193}52 \u{b7} $0.01"),
            "{line:?}"
        );
        assert!(
            line.ends_with("deepseek-v4.1-flash \u{b7} high"),
            "{line:?}"
        );
        assert!(!line.contains("74k"), "{line:?}");
        // Before a first run has ended the left side stays empty and only the model stands.
        let mut state = page_with_runs(&[("r1", "working")]);
        state.steps.bot = Some(crate::ids::BotId("hello".to_string()));
        state.steps.run_id = Some("r1".to_string());
        state.steps.run = Some(run_record("cli-pi/deepseek-v4.1-flash#high"));
        state.steps.usage_records = vec![usage_record(18_000, 52, 0.01)];
        let line = run_line_words(&state, 120);
        assert!(!line.contains("18k"), "{line:?}");
        assert!(!line.contains('$'), "{line:?}");
        assert!(
            line.ends_with("deepseek-v4.1-flash \u{b7} high"),
            "{line:?}"
        );
    }

    /// A run page whose run's steps sit in a kept store shows that run's own tokens, cost and
    /// model, where the live store follows another run.
    #[test]
    fn the_run_page_reads_the_kept_store_of_its_run() {
        let mut state = state_on(Zone::Pane);
        state.health = Some(crate::state::Health {
            run: Some(crate::state::RunRead {
                run_id: "r1".to_string(),
                detail: Some(crate::model::RunDetail {
                    run_id: "r1".to_string(),
                    bot_id: "hello".to_string(),
                    ..crate::model::RunDetail::default()
                }),
                ..crate::state::RunRead::default()
            }),
            ..crate::state::Health::default()
        });
        hold_run(
            &mut state,
            "r1",
            vec![
                run_record("cli-pi/deepseek-v4.1-flash#high"),
                usage_record(74_000, 214, 0.04),
                end_record(),
            ],
        );
        let line = run_footer(&state, &plain_look(), 120).remove(1);
        let words: String = line
            .spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect();
        assert!(
            words.starts_with("\u{2191}74k \u{2193}214 \u{b7} $0.0400"),
            "{words:?}"
        );
        assert!(
            words.ends_with("deepseek-v4.1-flash \u{b7} high"),
            "{words:?}"
        );
    }
}
