// ───────────────────────────────────────────────────────────────────
// MODULE: Bots Sidebar
// ───────────────────────────────────────────────────────────────────

//! The bots column beside the panes: its title with how many bots there are, then the tile, the
//! name, the state mark and the newest line of each one, the shown bot on the selection band with
//! the one filled tile.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::{Line, Span};
use unicode_width::{UnicodeWidthChar, UnicodeWidthStr};

use crate::components::activity_row::{reason, working_age};
use crate::components::clip_spans;
use crate::components::status_mark::{marker, state_color};
use crate::layout::live::head_words;
use crate::model::{
    calm_state_word, parse_utc, InboxItem, ItemState, RunState, StatusRow, StepRecord,
};
use crate::state::{
    self, bot_name, bots_by_attention, group_of, last_run_standing, preview, quiet_for,
    reason_headline, run_failed, unseen, waiting_items, working_row, BotMark, Group, State,
};
use crate::style::look::{Look, Surface};
use crate::text::age::{age, compact_age, span};
use crate::text::markdown::{self, MdLine};
use crate::text::{clip, printable};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The columns the tile takes: one letter between two blanks, or between a bracket and the letter,
/// so a name starts in the same place with a band behind the letter and with no colour.
const TILE_COLUMNS: usize = 3;

/// The columns before a bot's name and before the words of its second line: the tile and the space
/// after it.
const TEXT_COLUMNS: usize = TILE_COLUMNS + 1;

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// What one bot's second line says, by the first rule that holds for it.
enum News {
    /// Items wait on an answer, with the words the line draws and the age of the newest item.
    NeedsYou {
        /// The question of the one item, or the count of the items beyond it.
        text: String,
        /// The age of the newest item, which the first line carries at its right edge.
        age: String,
    },
    /// A working row in a fresh Activity read, with how long its run has worked when its start
    /// parses.
    Working(Option<String>),
    /// A working row in a fresh Activity read that carries a reason: its run died and the run's
    /// child still holds the bot, so the work is no longer a live run's. It keeps the run's age
    /// when its start parses, the age its Activity row draws.
    NeedsLook(Option<String>),
    /// A status word the last run does not already explain.
    Word(String),
    /// No run has been recorded.
    NoRun,
    /// The last run failed, with the age of the run that failed.
    Failed(String),
    /// The last run ended, with the age of that run.
    Ended(String),
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Every bot row of the status payload in attention order, the order the column draws: the bots
/// that wait on an answer first, then a failed run not seen yet, then a run at work, then the rest.
/// The waiting group lists the question that has waited longest first, the others their newest
/// change first.
fn bot_rows(state: &State) -> Vec<&StatusRow> {
    bots_by_attention(state)
}

/// The open items of one bot, in payload order.
fn open_items<'a>(state: &'a State, bot: &str) -> Vec<&'a InboxItem> {
    state
        .inbox
        .rows
        .iter()
        .filter(|item| item.state == ItemState::Open && item.bot_id == bot)
        .collect()
}

/// The status word of a bot row when it says something the last run does not, which is every word
/// but the healthy ones and the ones a run line already reads.
fn status_word(row: &StatusRow) -> Option<String> {
    let word = row.state.as_str();
    if calm_state_word(word) {
        return None;
    }
    Some(printable(word))
}

/// What one bot's second line says, by the first rule that holds: its open items, a working row in
/// a fresh Activity read, a status word of its own, and then what its last run did.
fn news(state: &State, row: &StatusRow) -> News {
    let open = open_items(state, &row.bot_id);
    if let Some(first) = open.first().copied() {
        let newest = open
            .iter()
            .copied()
            .max_by_key(|item| parse_utc(&item.at).unwrap_or(i64::MIN))
            .unwrap_or(first);
        let text = if open.len() == 1 {
            printable(&first.question)
        } else {
            format!("{} need you", open.len())
        };
        return News::NeedsYou {
            text,
            age: age(state.now, &newest.at),
        };
    }
    if let Some(working) = working_row(state, &row.bot_id) {
        let age = working_age(state.now, working);
        if reason(working).is_some() {
            return News::NeedsLook(age);
        }
        return News::Working(age);
    }
    if let Some(word) = status_word(row) {
        return News::Word(word);
    }
    let Some(run) = row.last_run.as_ref() else {
        return News::NoRun;
    };
    // A run the payload names no dispatch time for reads the question mark every instant the age
    // formatter cannot parse reads, so the line still says what the run did.
    let age = age(state.now, run.dispatched_at.as_deref().unwrap_or_default());
    if run_failed(run) {
        News::Failed(age)
    } else {
        News::Ended(age)
    }
}

/// The tile a bot is named by: its label on the tier's band, or the same label in brackets where
/// the tier holds no band, so the label stands apart with no colour to spend on it. A tile is three
/// cells wide, so a two-character label drops the brackets and leans on the row's weight alone.
fn tile(look: &Look, label: &str, marked: bool) -> Span<'static> {
    let text = if label.chars().count() > 1 {
        format!("{label:<3}")
    } else {
        format!(" {label} ")
    };
    // Every tile but the shown bot's reads as a quiet label, so the column is names and one
    // marked row rather than a stripe of filled blocks.
    if !marked {
        return Span::styled(text, look.role(|roles| roles.tile));
    }
    // The bracket has no band to carry the label, so the row's ink takes the sheet's one weight
    // for text the screen points at, and the label reads apart without a colour. A sheet that
    // never bands the row draws it in the picked ink too.
    let weight = look
        .role(|roles| roles.row_selected)
        .patch(look.role(|roles| roles.row_picked));
    let text = if label.chars().count() > 1 {
        text
    } else {
        format!("[{label}]")
    };
    Span::styled(text, look.role(|roles| roles.row).patch(weight))
}

/// The most cells a tile's label may take, so the label, its padding and the state glyph fit the
/// compact column's four inner cells.
const LABEL_CELLS: usize = 2;

/// A bot's first letter, upper case, the label the full column draws.
fn first_letter(bot: &str) -> String {
    printable(bot)
        .chars()
        .next()
        .and_then(|first| first.to_uppercase().next())
        .unwrap_or(' ')
        .to_string()
}

/// The two-character label of a bot: its first letter and the first letter of its second word,
/// or its first two letters where the name is one word.
fn two_letters(bot: &str) -> Option<String> {
    let name = printable(bot);
    let mut words = name
        .split(|c: char| !c.is_alphanumeric())
        .filter(|word| !word.is_empty());
    let first = words.next()?;
    let second = match words.next() {
        Some(word) => word.chars().next(),
        None => first.chars().nth(1),
    }?;
    Some(first_letter(bot) + &second.to_uppercase().to_string())
}

/// Each listed bot's tile label: the shortest leading part of its name no other listed bot shares.
///
/// One letter names a bot whose first letter is its own. Two characters, the first letters of its
/// first two words or its first two letters, name a bot that shares the first letter only. A bot
/// that two cells cannot tell apart takes its first letter and the lowest digit no other tile
/// holds, and past nine of those its first letter alone, so the label never outgrows the column.
pub fn tile_labels(bots: &[&str]) -> Vec<String> {
    let firsts: Vec<String> = bots.iter().map(|bot| first_letter(bot)).collect();
    let twos: Vec<Option<String>> = bots.iter().map(|bot| two_letters(bot)).collect();
    // A key is a bot's own when no other listed bot holds the same one.
    let own = |keys: &[Option<String>], at: usize| {
        keys[at].is_some() && keys.iter().filter(|key| **key == keys[at]).count() == 1
    };
    let ones: Vec<Option<String>> = firsts.iter().cloned().map(Some).collect();
    let mut labels: Vec<Option<String>> = (0..bots.len())
        .map(|at| {
            if own(&ones, at) {
                ones[at].clone()
            } else if own(&twos, at) {
                twos[at].clone()
            } else {
                None
            }
        })
        .collect();
    for at in 0..bots.len() {
        // A bot with no printable first letter has nothing to tell apart, so its tile stays blank.
        if labels[at].is_some() || firsts[at] == " " {
            continue;
        }
        let taken: Vec<String> = labels.iter().flatten().cloned().collect();
        let numbered = (1..=9)
            .map(|digit| format!("{}{digit}", firsts[at]))
            .find(|label| !taken.contains(label));
        labels[at] = Some(numbered.unwrap_or_else(|| firsts[at].clone()));
    }
    labels
        .into_iter()
        .zip(firsts.iter())
        .map(|(label, first)| {
            let label = label.unwrap_or_else(|| first.clone());
            label.chars().take(LABEL_CELLS).collect()
        })
        .collect()
}

/// The column a bot's name starts in: past the mark, the tile and the space after it, or past the
/// mark and one space where the form draws no tile.
fn name_column(tiles: bool) -> usize {
    if tiles {
        TEXT_COLUMNS
    } else {
        1
    }
}

/// The state a bot's line marks after its name: a waiting item, a run at work or a failed run, so
/// the column says each bot's state in its hue the way the list does.
fn news_state(news: &News) -> Option<RunState> {
    match news {
        News::NeedsYou { .. } => Some(RunState::NeedsYou),
        News::Working(_) | News::NeedsLook(_) => Some(RunState::Working),
        News::Failed(_) => Some(RunState::Failed),
        _ => None,
    }
}

/// The mark a bot's line carries for what it asks: its state glyph in the state's own ink, or the
/// idle mark in the quiet ink for a bot that never ran, and nothing for a bot at rest.
fn news_mark(look: &Look, news: &News) -> Option<Span<'static>> {
    if let Some(state) = news_state(news) {
        return Some(Span::styled(
            marker(&state, look),
            state_color(look, &state),
        ));
    }
    matches!(news, News::NoRun).then(|| {
        Span::styled(
            look.glyph(|glyphs| glyphs.idle),
            look.role(|roles| roles.row_meta),
        )
    })
}

/// The column's title for its pane's top rule: how many bots it lists.
pub fn title(state: &State, look: &Look) -> Line<'static> {
    Line::from(vec![
        Span::styled(
            "BOTS",
            look.role(|roles| roles.pane_title)
                .patch(look.role(|roles| roles.row_band)),
        ),
        Span::styled(
            format!("  {}", bot_rows(state).len()),
            look.role(|roles| roles.row_meta),
        ),
    ])
}

/// A bot's first line: the mark, the tile, the name and, while the newest line speaks about now,
/// the age of what it says at the column's right edge. The name is the one the screen draws for the
/// bot, its alias when it has one.
fn first_line(
    look: &Look,
    shown_name: &str,
    news: &News,
    marked: bool,
    width: usize,
    tiles: bool,
    fresh: bool,
) -> Line<'static> {
    let meta = look.role(|roles| roles.row_meta);
    let name = printable(shown_name);
    let mut spans = Vec::new();
    if tiles {
        spans.push(tile(look, &first_letter(shown_name), marked));
    }
    spans.push(Span::raw(" "));
    // The shown bot's name takes the picked ink, which a sheet that bands the row leaves alone.
    let name_style = match marked {
        true => look
            .role(|roles| roles.row)
            .patch(look.role(|roles| roles.row_picked)),
        false => look.role(|roles| roles.row),
    };
    spans.push(Span::styled(name.clone(), name_style));
    let mut name_width = UnicodeWidthStr::width(name.as_str());
    if let Some(mark) = news_mark(look, news) {
        spans.push(Span::raw(" "));
        spans.push(mark);
        name_width += 2;
    }
    let age = match news {
        News::NeedsYou { age, .. } => Some(age.as_str()),
        // A working bot's age stands once: the second line's `Working 43m` carries it, so the
        // first line keeps its edge clear the way a finished run's does. A run that needs a look
        // says no age below, so the first line carries it, the way an open item's age stands
        // above its question.
        News::Working(_) => None,
        News::NeedsLook(age) => age.as_deref(),
        // A run that ended since the operator last showed this bot says so where an age would
        // stand, until the bot is shown.
        _ if fresh => Some("new"),
        _ => None,
    };
    if let Some(age) = age {
        // One blank is kept at least, so the age never runs into the name it belongs to and a cut
        // line shows a gap rather than one word made of two.
        let used = name_column(tiles) + name_width + UnicodeWidthStr::width(age);
        let gap = width.saturating_sub(used).max(1);
        spans.push(Span::styled(format!("{}{age}", " ".repeat(gap)), meta));
    }
    clip_spans(spans, width, look.glyph(|glyphs| glyphs.ellipsis))
}

/// A bot's second line: the mark, then the glyph of what the line says in its own state colour and
/// the words in the quiet ink, so a state reads with no colour as well as with it.
fn second_line(look: &Look, news: &News, width: usize) -> Line<'static> {
    let meta = look.role(|roles| roles.row_meta);
    let (state, text) = match news {
        News::NeedsYou { text, .. } => (Some(RunState::NeedsYou), text.clone()),
        News::Working(Some(age)) => (Some(RunState::Working), format!("Working {age}")),
        News::Working(None) => (Some(RunState::Working), "Working".to_string()),
        News::NeedsLook(_) => (Some(RunState::Working), "Needs a look".to_string()),
        News::Failed(age) => (Some(RunState::Failed), format!("Run failed {age}")),
        News::Word(word) => (None, word.clone()),
        News::NoRun => (None, "No run yet".to_string()),
        News::Ended(age) => (None, format!("Run ended {age}")),
    };
    let mut spans = vec![Span::raw(" ".repeat(TEXT_COLUMNS))];
    if let Some(state) = state {
        spans.push(Span::styled(
            marker(&state, look),
            state_color(look, &state),
        ));
        spans.push(Span::raw(" "));
    }
    // A run that needs a look is the column's one warning, so its words take the stale warning's
    // ink where every other line keeps the quiet one.
    let ink = if matches!(news, News::NeedsLook(_)) {
        look.role(|roles| roles.flag_stale)
    } else {
        meta
    };
    spans.push(Span::styled(text, ink));
    clip_spans(spans, width, look.glyph(|glyphs| glyphs.ellipsis))
}

/// The state a panel group draws its glyph and its word in, absent for the idle group, which
/// draws the idle mark in the quiet ink.
fn group_state(group: Group) -> Option<RunState> {
    match group {
        Group::NeedsYou | Group::Elsewhere => Some(RunState::NeedsYou),
        Group::Failed => Some(RunState::Failed),
        Group::Working => Some(RunState::Working),
        Group::Scheduled => Some(RunState::Scheduled),
        Group::Done => Some(RunState::Done),
        Group::Idle => None,
    }
}

/// The glyph of a panel group with the style it draws in.
pub(crate) fn group_mark(look: &Look, group: Group) -> (&'static str, ratatui::style::Style) {
    match group_state(group) {
        Some(state) => (marker(&state, look), state_color(look, &state)),
        None => (
            look.glyph(|glyphs| glyphs.idle),
            look.role(|roles| roles.row_meta),
        ),
    }
}

/// The glyph of a bot's mark with the style it draws in.
pub(crate) fn mark_sign(look: &Look, mark: BotMark) -> (&'static str, ratatui::style::Style) {
    match mark {
        BotMark::Group(group) => group_mark(look, group),
        BotMark::Stopped => (
            marker(&RunState::Stopped, look),
            state_color(look, &RunState::Stopped),
        ),
    }
}

/// The question and age must refer to the same waiting item.
fn panel_question<'a>(state: &'a State, row: &StatusRow) -> Option<&'a InboxItem> {
    waiting_items(state)
        .into_iter()
        .rfind(|item| item.bot_id == row.bot_id)
}

fn panel_age(state: &State, row: &StatusRow, group: Group) -> Option<String> {
    let at = match group {
        Group::NeedsYou => match panel_question(state, row) {
            Some(item) => &item.at,
            None => crate::state::unread_question_at(state, &row.bot_id)?,
        },
        Group::Working => &working_row(state, &row.bot_id)?.at,
        _ => row.last_run.as_ref()?.dispatched_at.as_ref()?,
    };
    Some(compact_age(state.now, at))
}

/// How the last run stands, in the words every place uses. The mark in front of the bot says how
/// it ended, so only the last part stands here: why, else what a finished run did, else the words
/// themselves where they name a length or the operator's stop.
fn panel_result(state: &State, row: &StatusRow, group: Group) -> Option<String> {
    let standing = last_run_standing(state, row)?;
    if group == Group::Done && standing.state == RunState::Done {
        let ended = row.last_run.as_ref()?.exit_reason.as_deref();
        let ended = ended.map(reason_headline);
        let did = preview(state, &row.bot_id)
            .steps
            .into_iter()
            .rev()
            .filter(|step| step.ok)
            .map(|step| step.words)
            .find(|words| {
                let words = words.trim();
                // The entry of the run itself only repeats that it ended.
                !words.is_empty()
                    && !words.eq_ignore_ascii_case(group.title())
                    && ended.as_deref() != Some(words)
            });
        return did.or_else(|| standing.took.map(|_| standing.words));
    }
    let said = standing.took.is_some() || standing.state == RunState::Stopped;
    standing.reason.or_else(|| said.then_some(standing.words))
}

/// The welcome screen's description of the bot's status.
fn panel_detail(
    state: &State,
    look: &Look,
    row: &StatusRow,
    group: Group,
    news: &News,
) -> Option<String> {
    if group == Group::Scheduled {
        let schedule = state
            .board
            .rows
            .iter()
            .find(|board| board.id == row.bot_id)
            .and_then(|board| board.schedule.clone());
        if let Some(schedule) = schedule {
            return Some(printable(&schedule));
        }
    }
    match news {
        News::NeedsYou { text, .. } => Some(text.clone()),
        News::NeedsLook(_) => Some("needs a look".to_string()),
        News::Word(word) => Some(word.clone()),
        News::NoRun => Some("no run yet".to_string()),
        News::Failed(_) => {
            let run = row.last_run.as_ref()?;
            let parts: Vec<String> = [run.exit_reason.as_deref(), run.exit_class.as_deref()]
                .into_iter()
                .flatten()
                .map(str::trim)
                .filter(|part| !part.is_empty())
                .map(|part| printable(&reason_headline(part)))
                .collect();
            let separator = format!(" {} ", look.glyph(|glyphs| glyphs.separator));
            (!parts.is_empty()).then(|| parts.join(&separator))
        }
        // A bot whose failed run keeps it in Failed while a new run works says the rerun works.
        News::Working(_) if group != Group::Working => Some("rerun working".to_string()),
        News::Working(_) => current_step(state, row),
        News::Ended(_) => None,
    }
}

/// The step a working bot is on in the words its step row uses, or how long no new one came once
/// the run is quiet. Absent while the read names no step, so a run whose steps nobody keeps is
/// never said to lack a new one.
fn current_step(state: &State, row: &StatusRow) -> Option<String> {
    let working = working_row(state, &row.bot_id)?;
    let step = working.progress.as_ref()?.step.as_ref()?;
    if let Some(still) = quiet_for(state.now, working) {
        return Some(format!("No new step for {}", span(still)));
    }
    let record = StepRecord {
        record: match step.kind.as_str() {
            "thinking" | "say" => step.kind.clone(),
            _ => "tool".to_string(),
        },
        kind: Some(step.kind.clone()),
        title: Some(step.title.clone()),
        ..StepRecord::default()
    };
    // The line is cut by its own column, so the words are asked for at full width.
    let words = head_words(&record, u16::MAX);
    let text = match step.kind.as_str() {
        // An older runtime names a thought by the bare word, which needs no verb before it.
        "thinking" if step.title == "Thinking" => step.title.clone(),
        "thinking" => format!("Think {}", without_marks(&step.title)),
        "say" => format!("{} {}", words.title, without_marks(&step.title)),
        _ => format!("{} {}", words.verb, words.title),
    };
    // A step that has ended must not read as the one the bot is on.
    let lead = match step.running {
        Some(false) => "Last: ",
        _ => "",
    };
    Some(printable(&format!("{lead}{text}")))
}

/// The first line of a thought or a speech as a reader sees it, without its markdown marks. A title
/// that still grows has no closing mark yet, so an opening one that stands alone goes too.
fn without_marks(title: &str) -> String {
    let lines = markdown::render(title, usize::MAX);
    let text = lines.first().map(MdLine::text).unwrap_or_default();
    text.trim_start_matches("**").to_string()
}

/// What opens a bot's second line: the age of its news, or the mark of a live bypass in the age's
/// place, because a bot that acts unasked matters more than when it last moved.
fn panel_opening(
    state: &State,
    look: &Look,
    row: &StatusRow,
    group: Group,
) -> Option<Span<'static>> {
    if crate::state::bypass_until(state, &row.bot_id).is_some() {
        return Some(Span::styled(
            "NO QUESTIONS",
            look.role(|roles| roles.flag_bypass),
        ));
    }
    // An old run's age beside these words would read as the age of what they say, and an idle
    // bot has nothing to date.
    if group == Group::Idle || asked_line(state, row, group).is_some() {
        return None;
    }
    let age = panel_age(state, row, group)?;
    Some(Span::styled(age, look.role(|roles| roles.row_meta)))
}

/// A name too long for its line keeps both ends, because the bots of one family differ in their
/// endings.
fn cut_middle(name: &str, width: usize, ellipsis: &str) -> String {
    if UnicodeWidthStr::width(name) <= width {
        return name.to_string();
    }
    let Some(room) = width.checked_sub(UnicodeWidthStr::width(ellipsis)) else {
        return clip(name, width, ellipsis);
    };
    // The ending is the last hyphenated word with its hyphen, held to about half the room so the
    // start still reads.
    let last = name.rsplit('-').next().unwrap_or(name);
    let wanted = (UnicodeWidthStr::width(last) + 1)
        .min(room / 2 + 2)
        .min(room);
    let mut used = 0;
    let mut start = name.len();
    for (at, c) in name.char_indices().rev() {
        let step = UnicodeWidthChar::width(c).unwrap_or(0);
        if used + step > wanted {
            break;
        }
        used += step;
        start = at;
    }
    let head = clip(name, room - used, "");
    format!("{head}{ellipsis}{}", &name[start..])
}

/// The sentence a question asks with, which stands last when the question ends on its mark, else
/// its first line.
fn asking_sentence(question: &str) -> &str {
    let question = question.trim();
    if !question.ends_with('?') {
        return question.lines().next().unwrap_or_default();
    }
    let mut start = 0;
    let mut chars = question.char_indices().peekable();
    while let Some((at, c)) = chars.next() {
        // A mark inside a word, as in a file name or a version, ends no sentence.
        let spaced = chars.peek().is_some_and(|(_, next)| next.is_whitespace());
        if c == '\n' || (matches!(c, '.' | '!' | '?') && spaced) {
            start = at + c.len_utf8();
        }
    }
    question[start..].trim_start()
}

/// The mark of one bot in its group, with its ink.
pub fn bot_mark(
    look: &Look,
    row: &StatusRow,
    group: Group,
) -> (&'static str, ratatui::style::Style) {
    mark_sign(look, state::bot_mark(row, group))
}

/// One bot's first line in the bots panel: the glyph of its group in the group's ink and its name,
/// in the picked weight when `picked` holds. The line is the name's alone, so names that share a
/// long start still read apart.
pub fn panel_name_line(
    state: &State,
    look: &Look,
    row: &StatusRow,
    group: Group,
    picked: bool,
    width: usize,
) -> Line<'static> {
    let (glyph, ink) = bot_mark(look, row, group);
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    // The mark and its blanks take four cells. The panel already stops short of its divider.
    let room = width.saturating_sub(4);
    let name = cut_middle(&printable(&bot_name(state, &row.bot_id)), room, ellipsis);
    let name_style = match picked {
        true => look
            .role(|roles| roles.row)
            .patch(look.role(|roles| roles.row_picked)),
        false => look.role(|roles| roles.row),
    };
    let spans = vec![
        if picked {
            Span::styled(look.glyph(|glyphs| glyphs.focus_mark), name_style)
        } else {
            Span::raw(" ")
        },
        Span::raw(" "),
        Span::styled(glyph, ink),
        Span::raw(" "),
        Span::styled(name, name_style),
    ];
    clip_spans(spans, width, ellipsis)
}

/// What became of the bot's question, in the groups where that is the news.
fn asked_line(state: &State, row: &StatusRow, group: Group) -> Option<&'static str> {
    matches!(group, Group::Scheduled | Group::Idle)
        .then(|| state.asked_words(row))
        .flatten()
}

/// The words of an idle bot's second row, absent when there is nothing to say.
fn idle_words(state: &State, row: &StatusRow) -> Option<String> {
    if let Some(words) = asked_line(state, row, Group::Idle) {
        return Some(words.to_string());
    }
    if row.switched_off() {
        return Some("disabled".to_string());
    }
    status_word(row).filter(|word| !word.eq_ignore_ascii_case(Group::Idle.title()))
}

/// Whether a bot takes a second row in the list. An idle bot and one that is done can be without
/// news, and an empty row under them is not drawn. The answered list says on that row what was
/// answered, so each of its bots has one.
pub fn has_news_line(state: &State, row: &StatusRow, group: Group) -> bool {
    let answered = state.panel_filter.is_some_and(|filter| filter.answered());
    let news = match group {
        _ if answered => true,
        Group::Idle => idle_words(state, row).is_some(),
        Group::Done => {
            panel_result(state, row, group).is_some() || panel_age(state, row, group).is_some()
        }
        _ => true,
    };
    news || crate::state::bypass_until(state, &row.bot_id).is_some()
}

/// The list supplies the first column of the five-column indent.
pub fn panel_news_line(
    state: &State,
    look: &Look,
    row: &StatusRow,
    group: Group,
    width: usize,
) -> Line<'static> {
    let detail = match group {
        // A bot can wait with no question to show, when only the status read says it was asked.
        Group::NeedsYou => Some(panel_question(state, row).map_or_else(
            || "Open question, text not read".to_string(),
            |item| printable(asking_sentence(&item.question)),
        )),
        Group::Failed | Group::Done => panel_result(state, row, group),
        Group::Idle => idle_words(state, row),
        Group::Scheduled | Group::Working => asked_line(state, row, group)
            .map(str::to_string)
            .or_else(|| panel_detail(state, look, row, group, &news(state, row))),
        // No bot of this checkout stands in another repository.
        Group::Elsewhere => None,
    };
    let ink = look.role(|roles| roles.tile);
    let mut spans = vec![Span::styled("    ", ink)];
    if let Some(opening) = panel_opening(state, look, row, group) {
        spans.push(opening);
        spans.push(Span::styled("  ", ink));
    }
    let mut detail = detail.unwrap_or_default();
    // Without room for both, the answer stands alone and is never cut itself.
    let used: usize = spans.iter().map(Span::width).sum();
    if used + detail.width() > width {
        if let Some(answer) = detail.strip_suffix(" Runs next.") {
            detail = answer.to_string();
        }
    }
    spans.push(Span::styled(detail, ink));
    clip_spans(spans, width, look.glyph(|glyphs| glyphs.ellipsis))
}

/// The welcome screen keeps the full status description.
pub(crate) fn panel_news_text(state: &State, look: &Look, row: &StatusRow) -> Option<String> {
    let news = news(state, row);
    let group = group_of(state, row);
    asked_line(state, row, group)
        .map(str::to_string)
        .or_else(|| panel_detail(state, look, row, group, &news))
}

/// A bot's second line while the panel lists what was answered: the newest answer in words and
/// the question it closed.
pub fn panel_answered_line(
    state: &State,
    look: &Look,
    row: &StatusRow,
    filter: crate::state::PanelFilter,
    width: usize,
) -> Line<'static> {
    let separator = look.glyph(|glyphs| glyphs.separator);
    let (_, ink) = group_mark(look, Group::Done);
    let mut spans = vec![Span::raw("   ")];
    if let Some(opening) = panel_opening(state, look, row, group_of(state, row)) {
        spans.push(opening);
        spans.push(Span::raw("  "));
    }
    spans.push(Span::styled("Answered", ink));
    if let Some(item) = crate::state::answered_items(state, &row.bot_id, filter).first() {
        spans.push(Span::styled(
            format!(" {separator} "),
            look.role(|roles| roles.row_meta),
        ));
        spans.push(Span::styled(
            printable(&format!(
                "{} {separator} {}",
                answer_words(item),
                item.question
            )),
            look.role(|roles| roles.row_meta),
        ));
    }
    clip_spans(spans, width, look.glyph(|glyphs| glyphs.ellipsis))
}

/// An answer in the words a person would say it: the approval or the denial by its scope, or the
/// typed or chosen text in quotes.
fn answer_words(item: &crate::model::InboxItem) -> String {
    let Some(answer) = item.answer.as_ref() else {
        return "answered here".to_string();
    };
    match (answer.scope.as_deref(), answer.text.as_str()) {
        (Some("deny"), _) | (_, "deny") => "denied".to_string(),
        (Some("always"), _) => "approved for good".to_string(),
        (_, "approve") => "approved once".to_string(),
        (_, text) => format!("\"{text}\""),
    }
}

/// The whole sidebar column: the count of bots, then each bot's two lines and a blank, each cut to
/// the width the column is given.
///
/// The shell's own column keeps every tile, which is the form the design gives it. A pane that
/// draws the column inside its own width asks for the form below instead.
pub fn sidebar_lines(
    state: &State,
    look: &Look,
    shown: Option<&str>,
    width: usize,
    rows: usize,
) -> Vec<Line<'static>> {
    sidebar_lines_with_tiles(state, look, shown, width, rows, true)
}

/// The whole sidebar column, with the tiles of its one-line overflow form kept or dropped.
///
/// `shown` names the bot the main pane draws, which the mark in the first column marks. A region
/// tall enough holds two lines and a blank for every bot, a shorter one holds a line for each, and
/// one too short even for that holds a line for each bot that fits and then the count of the bots
/// it could not draw. `tiles_in_overflow` decides that last form alone: a column with less room
/// per bot than the shell's own drops the tile and starts each name two columns in, where the
/// shell's column starts it five in.
pub fn sidebar_lines_with_tiles(
    state: &State,
    look: &Look,
    shown: Option<&str>,
    width: usize,
    rows: usize,
    tiles_in_overflow: bool,
) -> Vec<Line<'static>> {
    let bots = bot_rows(state);
    if bots.is_empty() {
        return Vec::new();
    }
    let meta = look.role(|roles| roles.row_meta);
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let mut lines: Vec<Line<'static>> = Vec::new();
    let news: Vec<News> = bots.iter().map(|row| news(state, row)).collect();
    // The blank under the last bot is a separation and not a line, so a region that is one row
    // short of the whole column keeps the two-line form and gives up only that blank.
    let whole = 3 * bots.len() - 1;
    // The shown bot is built on the selection surface, so its inks are chosen against the band,
    // and the column paints the band under it.
    let banded = look.on(Surface::Selection);
    if whole <= rows {
        for (row, news) in bots.iter().zip(news.iter()) {
            let marked = shown == Some(row.bot_id.as_str());
            let look = if marked { &banded } else { look };
            lines.push(first_line(
                look,
                &bot_name(state, &row.bot_id),
                news,
                marked,
                width,
                true,
                unseen(state, row),
            ));
            lines.push(second_line(look, news, width));
            lines.push(Line::default());
        }
    } else if bots.len() <= rows {
        for (row, news) in bots.iter().zip(news.iter()) {
            let marked = shown == Some(row.bot_id.as_str());
            let look = if marked { &banded } else { look };
            lines.push(first_line(
                look,
                &bot_name(state, &row.bot_id),
                news,
                marked,
                width,
                true,
                unseen(state, row),
            ));
        }
    } else {
        // The count of the bots the column hides takes a line of its own, so the bots drawn are the
        // ones the rows above it hold, and a region with no room for a single bot still says how
        // many it could not draw rather than showing the count alone.
        let drawn = bots.len().min(rows.saturating_sub(1));
        for (row, news) in bots.iter().zip(news.iter()).take(drawn) {
            let marked = shown == Some(row.bot_id.as_str());
            let look = if marked { &banded } else { look };
            lines.push(first_line(
                look,
                &bot_name(state, &row.bot_id),
                news,
                marked,
                width,
                tiles_in_overflow,
                unseen(state, row),
            ));
        }
        let more = bots.len() - drawn;
        lines.push(clip_spans(
            vec![Span::styled(
                format!("{}{more} more", " ".repeat(name_column(tiles_in_overflow))),
                meta,
            )],
            width,
            ellipsis,
        ));
    }
    lines.truncate(rows);
    lines
}

/// The bot whose line stands at one row of a column `rows` tall, read with the forms the column
/// draws in, absent on the count, a blank or the overflow line.
pub fn bot_at(state: &State, rows: usize, index: usize) -> Option<String> {
    let bots = bot_rows(state);
    let at = index;
    let whole = 3 * bots.len().max(1) - 1;
    let slot = if whole <= rows {
        (at % 3 < 2).then_some(at / 3)?
    } else if bots.len() <= rows {
        at
    } else {
        // The overflow form draws the bots that fit above the count of the others.
        let drawn = bots.len().min(rows.saturating_sub(1));
        (at < drawn).then_some(at)?
    };
    bots.get(slot).map(|row| row.bot_id.clone())
}

// ───────────────────────────────────────────────────────────────────
// 5. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use unicode_width::UnicodeWidthStr;

    use crate::ids::EpochMs;
    use crate::model::{
        ActivityGroup, ActivityPayload, ActivityRow, InboxPayload, RunProgress, RunStep,
        StandingGrant, StatusLastRun, StatusPayload,
    };
    use crate::state::Remote;
    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;

    /// The glyph of an item waiting on an answer.
    const NEEDS_YOU: &str = "?";

    /// The glyph of a bot at work.
    const WORKING: &str = "\u{25d0}";

    /// The instant the mockups are drawn at, so a case reads the age the design shows.
    fn mockup_now() -> EpochMs {
        parse_utc("2026-12-02T21:20:00.000Z").expect("the case writes a parseable instant")
    }

    /// A look over the sheet at one tier, in the drawing mode the case reads.
    fn look_at(tier: Tier, ascii: bool) -> Look {
        Look::new(&SHEET, tier, false, ascii)
    }

    /// A status payload from the fixtures the mockups were drawn from.
    fn status_fixture() -> StatusPayload {
        serde_json::from_str(include_str!(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/tests/fixtures/payloads/status.json"
        )))
        .expect("the status fixture parses")
    }

    /// An inbox payload from the fixtures the mockups were drawn from.
    fn inbox_fixture() -> InboxPayload {
        serde_json::from_str(include_str!(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/tests/fixtures/payloads/inbox.json"
        )))
        .expect("the inbox fixture parses")
    }

    /// An activity payload from the fixtures the mockups were drawn from.
    fn activity_fixture() -> ActivityPayload {
        serde_json::from_str(include_str!(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/tests/fixtures/payloads/activity.json"
        )))
        .expect("the activity fixture parses")
    }

    /// The state the mockups were drawn from: the three payload fixtures at the mockups' clock, with
    /// an Activity read that landed then.
    fn mockup_state() -> State {
        let now = mockup_now();
        State {
            now,
            status: Remote {
                rows: status_fixture(),
                last_ok_at: Some(now),
                ..Remote::default()
            },
            inbox: Remote {
                rows: inbox_fixture().items,
                last_ok_at: Some(now),
                ..Remote::default()
            },
            activity: Remote {
                rows: activity_fixture().groups,
                last_ok_at: Some(now),
                ..Remote::default()
            },
            ..State::default()
        }
    }

    /// The lines as the cells the column fills, padded to its width so a right-aligned age lands
    /// where the frame draws it.
    fn drawn(lines: &[Line<'static>], width: usize) -> Vec<String> {
        lines
            .iter()
            .map(|line| {
                let text: String = line
                    .spans
                    .iter()
                    .map(|span| span.content.as_ref())
                    .collect();
                let pad = width.saturating_sub(UnicodeWidthStr::width(text.as_str()));
                format!("{text}{}", " ".repeat(pad))
            })
            .collect()
    }

    /// The two lines one bot draws, with the trailing blanks dropped. The count is the pane's
    /// title, so the first bot starts the column.
    fn bot_lines(state: &State, look: &Look) -> (String, String) {
        let column = drawn(&sidebar_lines(state, look, None, 29, 40), 29);
        (
            column[0].trim_end().to_string(),
            column[1].trim_end().to_string(),
        )
    }

    /// One bot row with a state word and the last run a case gives it.
    fn bot(id: &str, state: &str, last_run: Option<StatusLastRun>) -> StatusRow {
        StatusRow {
            kind: "bot".to_string(),
            bot_id: id.to_string(),
            state: state.to_string(),
            last_run,
            ..StatusRow::default()
        }
    }

    /// A last run dispatched seven days before the mockups' clock, with the exit a case names.
    fn run(exit_class: Option<&str>, exit_reason: Option<&str>) -> StatusLastRun {
        StatusLastRun {
            dispatched_at: Some("2026-11-25T20:14:04.000Z".to_string()),
            exit_reason: exit_reason.map(str::to_string),
            exit_class: exit_class.map(str::to_string),
            ..StatusLastRun::default()
        }
    }

    /// An open item of one bot, asked at one instant.
    fn item(bot: &str, question: &str, at: &str) -> InboxItem {
        InboxItem {
            bot_id: bot.to_string(),
            question: question.to_string(),
            state: ItemState::Open,
            at: at.to_string(),
            ..InboxItem::default()
        }
    }

    /// A state whose status read lists these rows, with an inbox holding nothing and no Activity
    /// read yet.
    fn state_of(rows: Vec<StatusRow>) -> State {
        let now = mockup_now();
        State {
            now,
            status: Remote {
                rows: StatusPayload {
                    rows,
                    ..StatusPayload::default()
                },
                last_ok_at: Some(now),
                ..Remote::default()
            },
            ..State::default()
        }
    }

    /// The same state with its inbox holding these items.
    fn with_open(mut state: State, items: Vec<InboxItem>) -> State {
        state.inbox = Remote {
            rows: items,
            last_ok_at: Some(state.now),
            ..Remote::default()
        };
        state
    }

    /// The same state with an Activity read that landed this long ago, naming these bots working.
    fn with_working(mut state: State, age_ms: EpochMs, working: Vec<&str>) -> State {
        let at = state.now - age_ms;
        let rows: Vec<ActivityRow> = working
            .into_iter()
            .map(|bot| ActivityRow {
                bot_id: bot.to_string(),
                state: RunState::Working,
                ..ActivityRow::default()
            })
            .collect();
        state.activity = Remote {
            rows: vec![ActivityGroup {
                id: "working".to_string(),
                title: "Working".to_string(),
                rows,
            }],
            last_ok_at: Some(at),
            ..Remote::default()
        };
        state
    }

    /// The four bots of the mockups, read in the two-line form at the width and the height the
    /// design draws them, are the design's own rows.
    #[test]
    fn the_column_holds_the_four_bots_of_the_mockup() {
        let state = mockup_state();
        let colours = look_at(Tier::C256, false);
        let column = drawn(&sidebar_lines(&state, &colours, Some("hello"), 29, 12), 29);
        assert_eq!(
            column,
            vec![
                format!(" D  digest {NEEDS_YOU}           7d ago"),
                format!("    {NEEDS_YOU} Which channel?         "),
                "                             ".to_string(),
                format!("[H] hello {NEEDS_YOU}            7d ago"),
                format!("    {NEEDS_YOU} Ship the release?      "),
                "                             ".to_string(),
                format!(" N  nightly-report {WORKING}         "),
                format!("    {WORKING} Working 7d             "),
                "                             ".to_string(),
                " A  archive                  ".to_string(),
                "    Run ended 7d ago         ".to_string(),
                "                             ".to_string(),
            ]
        );

        let plain = look_at(Tier::C16, true);
        let column = drawn(&sidebar_lines(&state, &plain, Some("hello"), 29, 12), 29);
        assert_eq!(
            column,
            vec![
                " D  digest !           7d ago".to_string(),
                "    ! Which channel?         ".to_string(),
                "                             ".to_string(),
                "[H] hello !            7d ago".to_string(),
                "    ! Ship the release?      ".to_string(),
                "                             ".to_string(),
                " N  nightly-report *         ".to_string(),
                "    * Working 7d             ".to_string(),
                "                             ".to_string(),
                " A  archive                  ".to_string(),
                "    Run ended 7d ago         ".to_string(),
                "                             ".to_string(),
            ]
        );
    }

    /// On the dark page the shown bot stands on the soft band with its tile bracketed and its name
    /// in bold and its own ink, every other bot stands on the page, and every other tile stays a
    /// quiet letter.
    #[test]
    fn the_shown_bot_stands_on_the_band_in_bold_on_the_dark_page() {
        use ratatui::style::{Color, Modifier};

        let state = mockup_state();
        let look = look_at(Tier::C256, false);
        let lines = sidebar_lines(&state, &look, Some("hello"), 29, 12);
        // Digest asked earlier and so waits longer, and the shown bot stands below it.
        assert_eq!(lines[3].spans[0].content.as_ref(), "[H]");
        assert_eq!(lines[3].spans[2].content.as_ref(), "hello");
        let name = lines[3].spans[2].style;
        assert_eq!(
            name.fg,
            look.role(|roles| roles.row).fg,
            "the name's own ink"
        );
        assert_eq!(name.bg, Some(Color::Indexed(235)), "the band");
        assert!(name.add_modifier.contains(Modifier::BOLD), "the bold name");
        assert!(
            lines[..3]
                .iter()
                .chain(lines[6..].iter())
                .flat_map(|line| line.spans.iter())
                .all(|span| span.style.bg.is_none()),
            "no other bot stands on a band"
        );
        assert_eq!(lines[0].spans[0].style, look.role(|roles| roles.tile));
    }

    /// The first rule: an open item draws its question, more than one draws their count, and the
    /// first line carries the age of the newest of them.
    #[test]
    fn an_open_item_takes_the_second_line() {
        let look = look_at(Tier::C16, true);
        let one = with_open(
            state_of(vec![bot("hello", "ok", Some(run(None, None)))]),
            vec![item(
                "hello",
                "Ship the release?",
                "2026-11-25T21:12:04.000Z",
            )],
        );
        let (first, second) = bot_lines(&one, &look);
        assert_eq!(first, " H  hello !            7d ago");
        assert_eq!(second, "    ! Ship the release?");

        let two = with_open(
            state_of(vec![bot("hello", "ok", Some(run(None, None)))]),
            vec![
                item("hello", "Ship the release?", "2026-11-25T21:12:04.000Z"),
                item("hello", "Which branch?", "2026-11-26T21:20:00.000Z"),
            ],
        );
        let (first, second) = bot_lines(&two, &look);
        assert_eq!(first, " H  hello !            6d ago");
        assert_eq!(second, "    ! 2 need you");

        // The item outranks a working row, because an answer is the reader's move and the read is
        // only news.
        let both = with_working(two, 0, vec!["hello"]);
        let (_, second) = bot_lines(&both, &look);
        assert_eq!(second, "    ! 2 need you");
    }

    /// The second rule: a working row draws its glyph while the Activity read is under half a
    /// minute old, and the first line leaves its age to the second.
    #[test]
    fn a_working_row_counts_only_a_fresh_read() {
        let look = look_at(Tier::C16, true);
        let fresh = with_working(
            state_of(vec![bot("hello", "ok", Some(run(None, None)))]),
            29_000,
            vec!["hello"],
        );
        let (first, second) = bot_lines(&fresh, &look);
        assert_eq!(first, " H  hello *");
        assert_eq!(second, "    * Working");

        let stale = with_working(
            state_of(vec![bot("hello", "ok", Some(run(None, None)))]),
            31_000,
            vec!["hello"],
        );
        let (first, second) = bot_lines(&stale, &look);
        assert_eq!(first, " H  hello");
        assert_eq!(second, "    Run ended 7d ago");
        assert!(!second.contains('*'), "the stale read marks no bot at work");
        assert!(!second.contains("Working"), "the stale read names no work");

        // A working row of another bot says nothing about this one.
        let other = with_working(
            state_of(vec![bot("hello", "ok", Some(run(None, None)))]),
            0,
            vec!["digest"],
        );
        let (_, second) = bot_lines(&other, &look);
        assert_eq!(second, "    Run ended 7d ago");
    }

    /// The same state with the first working row's start and its reason set, as a case names them.
    fn working_since(mut state: State, at: &str, why: Option<&str>) -> State {
        let row = &mut state.activity.rows[0].rows[0];
        row.at = at.to_string();
        row.reason = why.map(str::to_string);
        state
    }

    /// A working bot's second line says how long its run has worked, the age its Activity row
    /// draws, and the first line states no age of its own above it.
    #[test]
    fn a_working_line_names_how_long_the_run_has_worked() {
        let look = look_at(Tier::C16, true);
        let state = with_working(
            state_of(vec![bot("hello", "ok", Some(run(None, None)))]),
            0,
            vec!["hello"],
        );
        let state = working_since(state, "2026-12-02T20:37:00.000Z", None);
        let (first, second) = bot_lines(&state, &look);
        assert_eq!(first, " H  hello *");
        assert_eq!(second, "    * Working 43m");
    }

    /// A working row whose run died while its child holds the bot asks for a look in the warn ink
    /// instead of reading as work, with the run's age on the first line, and with none there when
    /// the run's start does not parse.
    #[test]
    fn a_dead_run_that_holds_its_bot_needs_a_look() {
        let look = look_at(Tier::C16, true);
        let state = with_working(
            state_of(vec![bot("hello", "ok", Some(run(None, None)))]),
            0,
            vec!["hello"],
        );
        let state = working_since(state, "2026-12-02T20:37:00.000Z", Some("leftover-child"));
        let (first, second) = bot_lines(&state, &look);
        assert_eq!(first, " H  hello *               43m");
        assert_eq!(second, "    * Needs a look");
        let lines = sidebar_lines(&state, &look, None, 29, 40);
        let words = lines[1]
            .spans
            .last()
            .expect("the second line holds its words");
        assert_eq!(words.style, look.role(|roles| roles.flag_stale));

        let odd = working_since(state, "not a time", Some("leftover-child"));
        let (first, second) = bot_lines(&odd, &look);
        assert_eq!(first, " H  hello *");
        assert_eq!(second, "    * Needs a look");
    }

    /// The third rule: a status word of its own, which no run line already reads, is drawn alone and
    /// leaves the first line without an age.
    #[test]
    fn a_status_word_of_its_own_takes_the_second_line() {
        let look = look_at(Tier::C16, true);
        for word in ["missing", "blocked", "reinstall-required"] {
            let state = state_of(vec![bot("hello", word, Some(run(None, None)))]);
            let (first, second) = bot_lines(&state, &look);
            assert_eq!(first, " H  hello", "the first line for {word}");
            assert_eq!(second, format!("    {word}"));
        }

        // The four words that say nothing beyond the last run leave the line to the run.
        for word in ["ok", "held", "never-run", "completed"] {
            let state = state_of(vec![bot("hello", word, Some(run(None, None)))]);
            let (_, second) = bot_lines(&state, &look);
            assert_eq!(second, "    Run ended 7d ago", "the second line for {word}");
        }
    }

    /// The fourth rule: a bot that has recorded no run says so, and its first line carries the
    /// idle mark, `.` under ASCII.
    #[test]
    fn a_bot_with_no_run_says_so() {
        let look = look_at(Tier::C16, true);
        let state = state_of(vec![bot("hello", "ok", None)]);
        let (first, second) = bot_lines(&state, &look);
        assert_eq!(first, " H  hello .");
        assert_eq!(second, "    No run yet");
    }

    /// The fifth rule: a failed run names its age, for each class that fails without being asked and
    /// for an operator exit that is not a parked run.
    #[test]
    fn a_failed_run_names_its_age() {
        let look = look_at(Tier::C16, true);
        for (class, reason) in [
            (Some("author"), Some("denied")),
            (Some("environment"), Some("error")),
            (Some("hub"), None),
            (Some("budget"), None),
            (Some("operator"), Some("declined")),
            (Some("operator"), None),
        ] {
            let state = state_of(vec![bot("hello", "ok", Some(run(class, reason)))]);
            let (first, second) = bot_lines(&state, &look);
            assert_eq!(first, " H  hello x", "the first line for {class:?}");
            assert_eq!(
                second, "    x Run failed 7d ago",
                "the second line for {class:?} and {reason:?}"
            );
        }

        let state = state_of(vec![bot("hello", "ok", Some(run(Some("author"), None)))]);
        let lines = sidebar_lines(&state, &look, None, 29, 40);
        assert_eq!(
            lines[1].spans[1].style,
            look.role(|roles| roles.mark_failed)
        );
        assert_eq!(lines[1].spans[3].style, look.role(|roles| roles.row_meta));
    }

    /// The sixth rule: a run that ended reads in the past with its age, for a parked run whose ask
    /// was answered and for a run the payload gives no class.
    #[test]
    fn a_run_that_ended_names_its_age() {
        let look = look_at(Tier::C16, true);
        for (class, reason) in [
            (Some("operator"), Some("awaiting-decision")),
            (None, Some("disabled")),
            (None, None),
        ] {
            let state = state_of(vec![bot("hello", "ok", Some(run(class, reason)))]);
            let (first, second) = bot_lines(&state, &look);
            assert_eq!(first, " H  hello", "the first line for {class:?}");
            assert_eq!(second, "    Run ended 7d ago");
        }
    }

    /// A region too short for two lines a bot keeps every bot, on its first line alone and with no
    /// blank between them.
    #[test]
    fn a_crowded_column_draws_one_line_per_bot() {
        let look = look_at(Tier::C16, true);
        let state = state_of(vec![
            bot("archive", "ok", Some(run(None, Some("disabled")))),
            bot("digest", "ok", Some(run(None, Some("disabled")))),
            bot("hello", "ok", Some(run(None, Some("disabled")))),
            bot("nightly-report", "ok", Some(run(None, Some("disabled")))),
        ]);
        // Four bots in two lines need twelve rows, and ten hold one line for each.
        let column = drawn(&sidebar_lines(&state, &look, None, 29, 10), 29);
        assert_eq!(
            column,
            vec![
                " A  archive                  ".to_string(),
                " D  digest                   ".to_string(),
                " H  hello                    ".to_string(),
                " N  nightly-report           ".to_string(),
            ]
        );
    }

    /// A region too short even for one line a bot draws the bots that fit and counts the rest.
    #[test]
    fn a_column_that_still_overflows_counts_the_bots_it_hides() {
        let look = look_at(Tier::C16, true);
        let state = state_of(vec![
            bot("archive", "ok", Some(run(None, Some("disabled")))),
            bot("digest", "ok", Some(run(None, Some("disabled")))),
            bot("hello", "ok", Some(run(None, Some("disabled")))),
            bot("nightly-report", "ok", Some(run(None, Some("disabled")))),
        ]);
        // Three rows hold two bots and the count of the hidden ones.
        let column = drawn(&sidebar_lines(&state, &look, None, 29, 3), 29);
        assert_eq!(column.len(), 3);
        assert_eq!(column[1], " D  digest                   ");
        assert_eq!(column[2], "    2 more                   ");
    }

    /// A column asked for without tiles drops them in the one-line overflow form alone, so each
    /// hidden bot's name starts one column in and the count of the hidden ones lines up with it,
    /// while the two-line form keeps the tiles that say which bot is which.
    #[test]
    fn a_one_line_overflow_drops_its_tiles_where_the_caller_asks() {
        let look = look_at(Tier::C16, true);
        let state = state_of(vec![
            bot("archive", "ok", Some(run(None, Some("disabled")))),
            bot("digest", "ok", Some(run(None, Some("disabled")))),
            bot("hello", "ok", Some(run(None, Some("disabled")))),
            bot("nightly-report", "ok", Some(run(None, Some("disabled")))),
        ]);
        let with_tiles = drawn(
            &sidebar_lines_with_tiles(&state, &look, None, 29, 3, true),
            29,
        );
        assert_eq!(with_tiles[0], " A  archive                  ");
        assert_eq!(with_tiles[2], "    2 more                   ");

        let without = drawn(
            &sidebar_lines_with_tiles(&state, &look, None, 29, 3, false),
            29,
        );
        assert_eq!(without[0], " archive                     ");
        assert_eq!(without[1], " digest                      ");
        assert_eq!(without[2], " 2 more                      ");

        // The two-line form keeps the tile, because a bot named twice needs the tile more than it
        // needs the column the tile costs.
        let whole = drawn(
            &sidebar_lines_with_tiles(&state, &look, None, 29, 40, false),
            29,
        );
        assert_eq!(whole[0], " A  archive                  ");
    }

    /// A status read that names no bot draws no column at all, so the frame keeps the rows.
    #[test]
    fn no_bots_draw_no_lines() {
        let look = look_at(Tier::C16, true);
        let state = state_of(Vec::new());
        assert!(sidebar_lines(&state, &look, None, 29, 40).is_empty());
    }

    /// The text of one panel line, without its styles.
    fn words(line: &Line<'static>) -> String {
        line.spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect()
    }

    #[test]
    fn two_long_names_stay_apart() {
        let look = look_at(Tier::C256, false);
        let at = "2026-12-02T21:14:00.000Z";
        let state = with_open(
            state_of(vec![
                bot("spec-factory-builder-checkout", "idle", None),
                bot("spec-factory-builder-payments", "idle", None),
            ]),
            vec![item("spec-factory-builder-checkout", "Ship it?", at)],
        );
        let names: Vec<String> = state
            .status
            .rows
            .rows
            .iter()
            .map(|row| {
                words(&panel_name_line(
                    &state,
                    &look,
                    row,
                    group_of(&state, row),
                    false,
                    24,
                ))
            })
            .collect();
        // Twenty cells are left for the name past the mark, and no age shares the line.
        assert_eq!(names[0], "  ? spec-facto\u{2026}-checkout");
        assert_eq!(names[1], "  \u{25cb} spec-facto\u{2026}-payments");

        // The stand-in for the ellipsis is wider, and the name still ends as it ends.
        let ascii = look_at(Tier::C16, true);
        let row = &state.status.rows.rows[1];
        let line = words(&panel_name_line(
            &state,
            &ascii,
            row,
            group_of(&state, row),
            false,
            24,
        ));
        assert!(line.ends_with("...-payments"), "{line}");
        assert_eq!(UnicodeWidthStr::width(line.as_str()), 24, "{line}");
    }

    /// The status read alone still says when the bot asked, so the row opens with that age.
    #[test]
    fn an_unread_question_opens_with_its_age() {
        let look = look_at(Tier::C256, false);
        let mut state = state_of(vec![bot("asks", "idle", None)]);
        state.inbox = Remote {
            error: Some("index locked".to_string()),
            ..Remote::default()
        };
        state.status.rows.rows.push(StatusRow {
            kind: "needs-you".to_string(),
            bot_id: "asks".to_string(),
            state: "needs-you".to_string(),
            created_at: Some("2026-12-02T21:14:00.000Z".to_string()),
            ..StatusRow::default()
        });
        let row = &state.status.rows.rows[0];
        let news = panel_news_line(&state, &look, row, group_of(&state, row), 80);
        assert_eq!(words(&news), "    6m  Open question, text not read");
    }

    #[test]
    fn a_waiting_row_shows_what_is_asked() {
        let look = look_at(Tier::C256, false);
        let at = "2026-12-02T21:14:00.000Z";
        let news_of = |state: &State, id: &str| {
            let row = state
                .status
                .rows
                .rows
                .iter()
                .find(|row| row.bot_id == id)
                .expect("the case lists the bot");
            words(&panel_news_line(
                state,
                &look,
                row,
                group_of(state, row),
                80,
            ))
        };
        let mut state = with_open(
            state_of(vec![
                bot("asks", "idle", None),
                bot("tells", "idle", None),
                bot("works", "idle", Some(run(None, None))),
            ]),
            vec![
                item(
                    "asks",
                    "The plan changes v1.2 of the handler. Should I widen the scope?",
                    at,
                ),
                item("tells", "Choose a provider.\nThe list is in the plan.", at),
            ],
        );
        state = with_working(state, 0, vec!["works"]);
        state.activity.rows[0].rows[0].at = at.to_string();
        state.activity.rows[0].rows[0].progress = Some(RunProgress {
            output_bytes: 2048,
            last_output_at: Some(at.to_string()),
            last_event: Some("assistant".to_string()),
            step: None,
        });
        assert_eq!(news_of(&state, "asks"), "    6m  Should I widen the scope?");
        assert_eq!(news_of(&state, "tells"), "    6m  Choose a provider.");
        assert_eq!(news_of(&state, "works").trim_end(), "    6m");

        // A live bypass stands where the age stood.
        state.grants.rows = vec![StandingGrant {
            bot_id: "asks".to_string(),
            kind: "bypass".to_string(),
            expires_at: "2026-12-02T23:00:00.000Z".to_string(),
            ..StandingGrant::default()
        }];
        assert_eq!(
            news_of(&state, "asks"),
            "    NO QUESTIONS  Should I widen the scope?"
        );
    }

    /// A working bot's line names its current step after the age, in the words the step row uses,
    /// until the run has printed nothing for longer than the quiet bound.
    #[test]
    fn a_working_bots_line_names_its_step() {
        let look = look_at(Tier::Rgb, false);
        let mut state = with_working(state_of(vec![bot("works", "idle", None)]), 0, vec!["works"]);
        state.activity.rows[0].rows[0].at = "2026-12-02T21:08:00.000Z".to_string();
        let mut line = |kind: &str, title: &str, wrote: &str| {
            state.activity.rows[0].rows[0].progress = Some(RunProgress {
                last_output_at: Some(wrote.to_string()),
                step: Some(RunStep {
                    kind: kind.to_string(),
                    title: title.to_string(),
                    since: wrote.to_string(),
                    running: None,
                }),
                ..RunProgress::default()
            });
            let row = &state.status.rows.rows[0];
            words(&panel_news_line(
                &state,
                &look,
                row,
                group_of(&state, row),
                60,
            ))
        };
        let wrote = "2026-12-02T21:19:00.000Z";
        for (kind, title, said) in [
            ("command", "npm run build", "Run npm run build"),
            ("edit", "docs/install.md", "Edit docs/install.md"),
            ("thinking", "Thinking", "Thinking"),
            ("thinking", "The install page", "Think The install page"),
            ("say", "I found the cause.", "Says I found the cause."),
            ("thinking", "**The install page**", "Think The install page"),
            ("thinking", "**The install", "Think The install"),
            ("say", "Read `ms` in *.ts", "Says Read ms in *.ts"),
            ("command", "ls\u{1b}[2J\u{202e}x", "Run ls"),
        ] {
            let drawn = line(kind, title, wrote);
            assert!(drawn.starts_with(&format!("    12m  {said}")), "{drawn:?}");
            assert!(!drawn.contains(['\u{1b}', '\u{202e}']), "{drawn:?}");
        }
        state.activity.rows[0].rows[0].progress = Some(RunProgress {
            step: Some(RunStep {
                kind: "command".to_string(),
                title: "npm test".to_string(),
                running: Some(false),
                ..RunStep::default()
            }),
            ..RunProgress::default()
        });
        let row = &state.status.rows.rows[0];
        let ended = words(&panel_news_line(&state, &look, row, Group::Working, 60));
        assert!(ended.ends_with("  Last: Run npm test"), "{ended:?}");
        let mut line = |kind: &str, title: &str, wrote: &str| {
            state.activity.rows[0].rows[0].progress = Some(RunProgress {
                last_output_at: Some(wrote.to_string()),
                step: Some(RunStep {
                    kind: kind.to_string(),
                    title: title.to_string(),
                    ..RunStep::default()
                }),
                ..RunProgress::default()
            });
            let row = &state.status.rows.rows[0];
            words(&panel_news_line(&state, &look, row, Group::Working, 60))
        };
        assert_eq!(
            line("command", "npm run build", "2026-12-02T21:14:00.000Z"),
            "    12m  No new step for 6m"
        );
    }

    /// The step of a run whose runner is gone is nobody's current step, and a rerun of a failed bot
    /// keeps its own words.
    #[test]
    fn a_run_in_trouble_names_no_step() {
        let look = look_at(Tier::Rgb, false);
        let mut state = with_working(state_of(vec![bot("works", "idle", None)]), 0, vec!["works"]);
        let row = &mut state.activity.rows[0].rows[0];
        row.reason = Some("leftover-child".to_string());
        row.progress = Some(RunProgress {
            step: Some(RunStep {
                kind: "command".to_string(),
                title: "npm run build".to_string(),
                ..RunStep::default()
            }),
            ..RunProgress::default()
        });
        let row = &state.status.rows.rows[0];
        let line = |group| words(&panel_news_line(&state, &look, row, group, 60));
        assert!(line(Group::Working).ends_with("needs a look"));
        state.activity.rows[0].rows[0].reason = None;
        let row = &state.status.rows.rows[0];
        assert_eq!(
            panel_detail(&state, &look, row, Group::Failed, &news(&state, row)).as_deref(),
            Some("rerun working")
        );
    }
}
