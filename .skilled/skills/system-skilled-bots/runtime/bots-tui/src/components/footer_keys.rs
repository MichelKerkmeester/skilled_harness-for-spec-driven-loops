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
use crate::state::card::{Answer, Arrows, Card, Change, Clock, Enter, Esc, Sort};
use crate::state::{Button, State};
use crate::style::look::{Look, Tier};
use crate::style::metrics::LIVE_PANEL_FROM;
use crate::style::sheet::{ARROWS_CHOOSE, ARROWS_MOVE, ARROWS_SCROLL, ARROWS_UNTIL, SHEET};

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
        Some(Context::Health) => health_place(state),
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
        bound(state, Action::ClearFilter),
        state.has_bots().then(|| silent(ARROWS_MOVE)),
        tab.flatten(),
        bound(state, Action::EditBot),
        bound(state, Action::PauseBot),
        bound(state, Action::AskFailed),
        bound(state, Action::OpenHelp),
    ];
    Place {
        chip: "BOTS",
        hints: hints.into_iter().flatten().collect(),
    }
}

fn page_place(state: &State) -> Place {
    // A filter is undone before the keys leave the page, and without a list there is no way back.
    let back = bound(state, Action::ClearFilter).or_else(|| {
        state
            .has_bots()
            .then(|| bound(state, Action::FocusPanel))
            .flatten()
    });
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

fn health_place(state: &State) -> Place {
    let health = state.health.as_ref();
    if health.is_some_and(|health| health.run.is_some()) {
        let hints = [
            bound(state, Action::Close),
            bound(state, Action::OpenLive),
            Some(silent(ARROWS_SCROLL)),
            bound(state, Action::AskFailed),
        ];
        return Place {
            chip: "RUN",
            hints: hints.into_iter().flatten().collect(),
        };
    }
    let chip = match health.is_some_and(|health| health.settings) {
        true => "SETTINGS",
        false => "HEALTH",
    };
    let ids = bound(state, Action::ShowIds).map(|row| match health.is_some_and(|open| open.ids) {
        true => hint("i Hide ids", Key::Char('i')),
        false => row,
    });
    let ids = ids.filter(|_| chip == "HEALTH");
    Place {
        chip,
        hints: [
            Some(silent(ARROWS_SCROLL)),
            ids,
            bound(state, Action::Close),
        ]
        .into_iter()
        .flatten()
        .collect(),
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
    let answers = |hints: Vec<Option<Hint>>| Place {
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
        Enter::ReadOn => answers(vec![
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
            answers(vec![enter(words), Some(esc), fold_all, tab])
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
                Arrows::Scroll => {
                    if numbers.len() == rows.len() {
                        hints.push(Some(range()));
                    } else {
                        hints.push(yes.map(|number| by_number(number, "Yes")));
                        hints.push(no.map(|number| by_number(number, "No")));
                    }
                    hints.push(scroll);
                }
                Arrows::Choose if has_yes && has_no && yes.is_none() => {
                    hints.push(no.map(|number| by_number(number, "No")));
                }
                Arrows::Choose => hints.push(Some(silent(ARROWS_CHOOSE))),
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

/// The row of the status bar and the bar it draws now, absent where the frame has no such row.
fn drawn_bar(state: &State) -> Option<(Rect, Bar)> {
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
    if state.run_sheet() || (state.live.is_some() && cols < LIVE_PANEL_FROM) {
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
            Some((Button::Footer(hint.key?, hint.label.clone()), cells))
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
    if let Some(over @ Button::Footer(key, words)) = state.hover.as_ref() {
        let armed = state.armed.as_ref().and_then(|armed| armed.button.as_ref());
        let shows = Shows {
            over: true,
            pressed: armed == Some(over),
            ..Shows::default()
        };
        for (start, end, hint) in hint_spans(area, &bar) {
            if hint.key == Some(*key) && hint.label == *words {
                let cells = usize::from(start - area.x)..usize::from(end - area.x);
                line = button_cells(look, line, cells, shows);
            }
        }
    }
    frame.render_widget(Paragraph::new(line), area);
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
        let settings = State {
            health: Some(crate::state::Health {
                settings: true,
                ..Default::default()
            }),
            ..state_on(Zone::Pane)
        };
        assert_eq!(
            bar_line(&settings, 79),
            "SETTINGS    \u{2191}\u{2193} Scroll    Esc Back"
        );
        let run = State {
            health: Some(crate::state::Health {
                run: Some(Default::default()),
                ..Default::default()
            }),
            ..state_on(Zone::Pane)
        };
        assert!(bar_line(&run, 79).starts_with("RUN    Esc Back    "));
        assert!(!bar_line(&run, 79).contains("Ask why"));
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
}
