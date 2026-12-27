// ───────────────────────────────────────────────────────────────────
// MODULE: Bots Sidebar
// ───────────────────────────────────────────────────────────────────

//! The rows of the bots list: its title with how many bots there are, then the mark, the name,
//! the state words and the newest line of each one, the picked bot on the selection band.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::{Line, Span};
use unicode_width::{UnicodeWidthChar, UnicodeWidthStr};

use crate::components::activity_row::reason;
use crate::components::clip_spans;
use crate::components::status_mark::{marker, state_color};
use crate::ids::BotId;
use crate::layout::live::head_words;
use crate::model::{
    asked_text, calm_state_word, parse_utc, InboxItem, ItemState, RunState, RunStep, StatusRow,
    StepRecord,
};
use crate::state::{
    self, bot_name, bots_by_attention, group_of, last_run_standing, preview, quiet_for,
    reason_headline, run_failed, unseen, waiting_items, working_row, BotMark, Group, State,
};
use crate::style::look::Look;
use crate::text::age::{compact_age, span};
use crate::text::markdown::{self, MdLine};
use crate::text::{clip, printable};

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// What one bot's news says, by the first rule that holds for it.
enum News {
    /// Items wait on an answer, with the words the row draws: the question of the one item, or
    /// the count of the items beyond it.
    NeedsYou(String),
    /// A working row in a fresh Activity read.
    Working,
    /// A working row in a fresh Activity read that carries a reason: its run died and the run's
    /// child still holds the bot, so the work is no longer a live run's.
    NeedsLook,
    /// A status word the last run does not already explain.
    Word(String),
    /// No run has been recorded.
    NoRun,
    /// The last run failed.
    Failed,
    /// The last run ended.
    Ended,
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Every bot row of the status payload in attention order, the order the list draws: the bots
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

/// What one bot's news says, by the first rule that holds: its open items, a working row in
/// a fresh Activity read, a status word of its own, and then what its last run did.
fn news(state: &State, row: &StatusRow) -> News {
    let open = open_items(state, &row.bot_id);
    if let Some(first) = open.first().copied() {
        let text = if open.len() == 1 {
            printable(asked_text(&first.facts, &first.question))
        } else {
            format!("{} need you", open.len())
        };
        return News::NeedsYou(text);
    }
    if let Some(working) = working_row(state, &row.bot_id) {
        if reason(working).is_some() {
            return News::NeedsLook;
        }
        return News::Working;
    }
    if let Some(word) = status_word(row) {
        return News::Word(word);
    }
    let Some(run) = row.last_run.as_ref() else {
        return News::NoRun;
    };
    if run_failed(run) {
        News::Failed
    } else {
        News::Ended
    }
}

/// The list's title for its pane's top rule: how many bots it lists.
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
pub(crate) fn panel_question<'a>(state: &'a State, row: &StatusRow) -> Option<&'a InboxItem> {
    waiting_items(state)
        .into_iter()
        .rfind(|item| item.bot_id == row.bot_id)
}

pub(crate) fn panel_age(state: &State, row: &StatusRow, group: Group) -> Option<String> {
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
    row: &StatusRow,
    group: Group,
    news: &News,
    separator: &str,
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
        News::NeedsYou(text) => Some(text.clone()),
        News::NeedsLook => Some("needs a look".to_string()),
        News::Word(word) => Some(word.clone()),
        News::NoRun => Some("no run yet".to_string()),
        News::Failed => {
            let run = row.last_run.as_ref()?;
            let parts: Vec<String> = [run.exit_reason.as_deref(), run.exit_class.as_deref()]
                .into_iter()
                .flatten()
                .map(str::trim)
                .filter(|part| !part.is_empty())
                .map(|part| printable(&reason_headline(part)))
                .collect();
            let join = format!(" {separator} ");
            (!parts.is_empty()).then(|| parts.join(&join))
        }
        // A bot whose failed run keeps it in Failed while a new run works says the rerun works.
        News::Working if group != Group::Working => Some("rerun working".to_string()),
        News::Working => current_step(state, row),
        News::Ended => None,
    }
}

/// The step a working bot is on in the words its step row uses, or how long no new one came once
/// the run is quiet. Absent while the read names no step, so a run whose steps nobody keeps is
/// never said to lack a new one.
fn current_step(state: &State, row: &StatusRow) -> Option<String> {
    let working = working_row(state, &row.bot_id)?;
    // The steps the chat follows are read more often than the activity read, so the store names
    // the step of now where the read still names the one before: a thought that begins and an
    // answer that grows stand there before the read catches up.
    if let Some(words) = stored_step_words(state, row, working) {
        return Some(words);
    }
    let step = working.progress.as_ref()?.step.as_ref()?;
    if let Some(still) = quiet_for(state.now, working) {
        return Some(format!("No new step for {}", span(still)));
    }
    // A step that has ended must not read as the one the bot is on.
    let lead = match step.running {
        Some(false) => "Last: ",
        _ => "",
    };
    Some(printable(&format!("{lead}{}", step_words(step))))
}

/// The newest step of the run the steps store holds for this bot, in the words the list uses,
/// where it began strictly after the step the activity read names. Absent where the store holds
/// another bot's run, no step of it stands, or the read names the same step or a newer one, so
/// the quiet rule and the lead of the activity read decide those cases.
fn stored_step_words(
    state: &State,
    row: &StatusRow,
    working: &crate::model::ActivityRow,
) -> Option<String> {
    let steps = &state.steps;
    if steps.bot.as_ref() != Some(&BotId(row.bot_id.clone())) {
        return None;
    }
    if let (Some(run), Some(held)) = (&working.run_id, &steps.run_id) {
        if run != held {
            return None;
        }
    }
    let counted = |record: &StepRecord| match record.record.as_str() {
        "say" | "tool" | "plan" => true,
        "thinking" => record
            .text
            .as_ref()
            .is_some_and(|text| !text.trim().is_empty()),
        _ => false,
    };
    let step = steps
        .steps
        .iter()
        .rev()
        .find(|step| counted(&step.record))?;
    // The store keeps when the step began apart from when its newest record landed. Only a step
    // that began after the reported one can be newer than the read that names a step.
    let began = step.since;
    let reported = working
        .progress
        .as_ref()
        .and_then(|progress| progress.step.as_ref())
        .and_then(|reported| parse_utc(&reported.since));
    if let (Some(began), Some(reported)) = (began, reported) {
        if began <= reported {
            return None;
        }
    }
    let record = &step.record;
    let first_line = |text: Option<&String>| {
        text.and_then(|text| text.lines().map(str::trim).find(|line| !line.is_empty()))
            .unwrap_or_default()
            .to_string()
    };
    let words = match record.record.as_str() {
        "thinking" => format!("Think {}", without_marks(&first_line(record.text.as_ref()))),
        "say" => {
            let head = head_words(record, u16::MAX);
            format!(
                "{} {}",
                head.title,
                without_marks(&first_line(record.text.as_ref()))
            )
        }
        _ => {
            let head = head_words(record, u16::MAX);
            let title = match head.title.is_empty() {
                true => head.verb.to_string(),
                false => format!("{} {}", head.verb, head.title).trim().to_string(),
            };
            let lead = match record.state.as_deref() {
                Some("running") | None => "",
                _ => "Last: ",
            };
            format!("{lead}{title}")
        }
    };
    let words = printable(words.trim());
    (!words.is_empty()).then_some(words)
}

/// The words of a step the runtime reports: the verb its kind asks for before its title, the
/// bare word for an older runtime's thought, and the title without its markdown marks. Each
/// surface adds the lead that says what the step means to it and makes the words printable.
pub(crate) fn step_words(step: &RunStep) -> String {
    let record = StepRecord {
        record: match step.kind.as_str() {
            "thinking" | "say" => step.kind.clone(),
            _ => "tool".to_string(),
        },
        kind: Some(step.kind.clone()),
        title: Some(step.title.clone()),
        ..StepRecord::default()
    };
    // The line is cut to its width, so the words are asked for at full width.
    let words = head_words(&record, u16::MAX);
    match step.kind.as_str() {
        // An older runtime names a thought by the bare word, which needs no verb before it.
        "thinking" if step.title == "Thinking" => step.title.clone(),
        "thinking" => format!("Think {}", without_marks(&step.title)),
        "say" => format!("{} {}", words.title, without_marks(&step.title)),
        _ => format!("{} {}", words.verb, words.title),
    }
}

/// The first line of a thought or a speech as a reader sees it, without its markdown marks. A title
/// that still grows has no closing mark yet, so an opening one that stands alone goes too.
fn without_marks(title: &str) -> String {
    let lines = markdown::render(title, usize::MAX);
    let text = lines.first().map(MdLine::text).unwrap_or_default();
    text.trim_start_matches("**").to_string()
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

/// What a bot's row says beyond its group, absent when there is nothing to add.
fn news_words(state: &State, row: &StatusRow, group: Group, separator: &str) -> Option<String> {
    match group {
        // A bot can wait with no question to show, when only the status read says it was asked.
        Group::NeedsYou => Some(panel_question(state, row).map_or_else(
            || "Open question, text not read".to_string(),
            |item| printable(asking_sentence(asked_text(&item.facts, &item.question))),
        )),
        Group::Failed | Group::Done => panel_result(state, row, group),
        Group::Idle => idle_words(state, row),
        Group::Scheduled | Group::Working => asked_line(state, row, group)
            .map(str::to_string)
            .or_else(|| panel_detail(state, row, group, &news(state, row), separator)),
        // No bot of this checkout stands in another repository.
        Group::Elsewhere => None,
    }
}

/// The welcome screen keeps the full status description.
pub(crate) fn panel_news_text(state: &State, look: &Look, row: &StatusRow) -> Option<String> {
    let news = news(state, row);
    let group = group_of(state, row);
    let separator = look.glyph(|glyphs| glyphs.separator);
    asked_line(state, row, group)
        .map(str::to_string)
        .or_else(|| panel_detail(state, row, group, &news, separator))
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

// ───────────────────────────────────────────────────────────────────
// LIST LAYER HELPERS
// ───────────────────────────────────────────────────────────────────

/// The status of a bot in whole words for its main row in the full-width list: the group's title,
/// or a more specific word where the bot's own state says more than the group does.
pub fn list_status_words(row: &StatusRow, group: Group) -> String {
    let words = match group {
        Group::NeedsYou => "Needs you",
        Group::Working => "Working",
        Group::Failed if state::bot_mark(row, group) == BotMark::Stopped => "Stopped",
        Group::Failed => "Run failed",
        Group::Done => "Done",
        Group::Scheduled => "Scheduled",
        Group::Idle if row.last_run.is_none() => "No run yet",
        Group::Idle => "Idle",
        Group::Elsewhere => "Elsewhere",
    };
    words.to_string()
}

/// The status word and the news behind it, kept apart. News that opens with the status word
/// keeps the word at its head, so the rows the news wraps to still read as one sentence; a
/// detail that is the word alone carries no news beyond it. The news carries no opening
/// separator: the main row adds it where the news stands, and the rows under the bot draw the
/// news without it.
fn split_status(status: String, detail: &str) -> (String, String, bool) {
    match detail.get(..status.len()) {
        Some(head) if head.eq_ignore_ascii_case(&status) => {
            let news = if detail[status.len()..].is_empty() {
                String::new()
            } else {
                detail.to_string()
            };
            (head.to_string(), news, true)
        }
        _ => (status, detail.to_string(), false),
    }
}

/// The words of a bot's main row in the full-width list as its status word, the news behind it
/// and whether that news opens with the word. Kept apart so a narrow row moves the news to the
/// rows under the bot while the status stays whole. What became of a question stands alone,
/// because the group's word beside it says less.
fn list_news_parts(
    state: &State,
    row: &StatusRow,
    group: Group,
    separator: &str,
) -> (String, String, bool) {
    // An answered filter is the answered list, so the row says what was answered.
    if let Some(filter) = state.panel_filter.filter(|filter| filter.answered()) {
        return match crate::state::answered_items(state, &row.bot_id, filter).first() {
            Some(item) => (
                "Answered".to_string(),
                printable(&format!(
                    "{} {separator} {}",
                    answer_words(item),
                    asked_text(&item.facts, &item.question)
                )),
                false,
            ),
            None => ("Answered".to_string(), String::new(), false),
        };
    }
    if let Some(words) = asked_line(state, row, group) {
        return (words.to_string(), String::new(), false);
    }
    let status = list_status_words(row, group);
    let detail = match group {
        // The question itself stands on the rows under the bot.
        Group::NeedsYou if panel_question(state, row).is_some() => None,
        _ => news_words(state, row, group, separator),
    };
    match detail {
        Some(detail) => split_status(status, &detail),
        None => (status, String::new(), false),
    }
}

/// The cells a bot's main row takes before its name: the pick mark, a blank, the state mark, a
/// blank.
pub const LIST_MARK_COLUMNS: usize = 4;

/// The narrowest list that keeps a blank column at its left. A narrower one gives that column to
/// the names, which it would cut otherwise.
const LIST_LEAD_FROM: usize = 40;

/// The blank columns in front of the list's headings and marks at a width: they put both in the
/// column the title and the words of the page stand in.
pub fn list_lead(width: usize) -> usize {
    usize::from(width >= LIST_LEAD_FROM)
}

/// The separator the rows under a bot are counted with where no look is at hand: a click reads
/// the list's rows without one. Every look's separator glyph is one cell, so the wrapped rows
/// count the same whatever glyph the drawing later uses.
pub(crate) const COUNT_SEPARATOR: &str = "-";

/// A bot's main row in the full-width list: the pick mark, the state mark, the name, the status
/// in whole words with the news behind it, and the age at the right edge, with the word `new`
/// before the age while the bot's last run ended unseen.
/// The parts of a bot's main row at `width` columns, before styling. The main row and the rows
/// under the bot both read this, so the news stands exactly once: on the main row while it fits
/// there, wrapped under the bot when it does not. It reads a separator string rather than a look
/// because a click counts the rows under a bot with no look at hand; every look's separator
/// glyph is one cell, so the reading is the same whatever glyph the draw uses.
struct MainRowParts {
    /// The bot's name, uncut.
    name: String,
    /// The room the name and the words share, past the marks, the bypass flag and the right edge.
    free: usize,
    /// The status word the main row draws.
    word: String,
    /// The news behind the word, whole, without the separator that opens it on the main row.
    news: String,
    /// Whether the news opens with the status word, so the main row draws the news whole.
    joined: bool,
    /// Whether the news fits the main row at this width.
    fits: bool,
    /// The bypass flag, before anything else about the bot.
    bypass: &'static str,
    /// The right edge: the age, with `new` before it while the last run ended unseen.
    right: String,
}

/// The parts of a bot's main row at `width` columns, read the same way for the drawing and for
/// the count of the rows under the bot.
fn main_row_parts(
    state: &State,
    row: &StatusRow,
    group: Group,
    width: usize,
    separator: &str,
) -> MainRowParts {
    let name = printable(&bot_name(state, &row.bot_id));
    let (word, news_text, joined) = list_news_parts(state, row, group, separator);
    // A bot that acts unasked says so before anything else about it.
    let bypass = match crate::state::bypass_until(state, &row.bot_id) {
        Some(_) => "NO QUESTIONS  ",
        None => "",
    };
    // An old run's age beside what became of a question would read as the age of the answer.
    let age = match asked_line(state, row, group) {
        Some(_) => String::new(),
        None => panel_age(state, row, group).unwrap_or_default(),
    };
    // A run that ended since the operator last showed this bot says so before its age, until the
    // bot is shown. A bot at work or waiting on an answer shows no `new`: its row already asks
    // for the look.
    let fresh = unseen(state, row)
        && !matches!(
            news(state, row),
            News::NeedsYou(_) | News::Working | News::NeedsLook
        );
    // The word stands right before the age at the right edge, in the quiet ink the age draws in.
    let right = match (fresh, age.is_empty()) {
        (true, false) => format!("new {age}"),
        (true, true) => "new".to_string(),
        (false, _) => age,
    };
    let fixed = list_lead(width) + LIST_MARK_COLUMNS + 2 + bypass.width() + right.width() + 1;
    let free = width.saturating_sub(fixed);
    // The name yields to the status word alone, so the status and the right edge stay whole, and
    // the news takes what the name leaves. The row cuts the name to that same room and never
    // wider, so the room read here is never smaller than the row draws with.
    let name_room = free.saturating_sub(word.width());
    let room = free.saturating_sub(name.width().min(name_room));
    // The words the main row draws: the news whole where it opens with the word, else the word
    // with the separator before the news.
    let words = if news_text.is_empty() {
        word.width()
    } else if joined {
        news_text.width()
    } else {
        word.width() + separator.width() + 2 + news_text.width()
    };
    let fits = news_text.is_empty() || words <= room;
    MainRowParts {
        name,
        free,
        word,
        news: news_text,
        joined,
        fits,
        bypass,
        right,
    }
}

/// A bot's main row in the full-width list: the pick mark, the state mark, the name, the status
/// in whole words with the news behind it while that news fits, and the age at the right edge,
/// with the word `new` before the age while the bot's last run ended unseen. News that does not
/// fit stays off the row whole, to wrap on the rows under the bot instead of cutting here.
pub fn list_bot_line(
    state: &State,
    look: &Look,
    row: &StatusRow,
    group: Group,
    picked: bool,
    width: usize,
) -> Line<'static> {
    let (glyph, ink) = bot_mark(look, row, group);
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let meta = look.role(|roles| roles.row_meta);
    let main = main_row_parts(state, row, group, width, separator);
    let mark = if picked {
        look.glyph(|glyphs| glyphs.focus_mark)
    } else {
        " "
    };
    let name_style = match picked {
        true => look
            .role(|roles| roles.row)
            .patch(look.role(|roles| roles.row_picked)),
        false => look.role(|roles| roles.row),
    };
    // A long name is cut in its middle, yielding to the status word alone.
    let name = cut_middle(
        &main.name,
        main.free.saturating_sub(main.word.width()),
        ellipsis,
    );
    // The news stands on the main row only whole and only while it fits there; where it does
    // not, the row keeps the status word alone and the news wraps under the bot, so no row cuts
    // it with an ellipsis.
    let words = match (main.fits, main.news.is_empty(), main.joined) {
        (_, true, _) => main.word.clone(),
        (true, false, true) => main.news.clone(),
        (true, false, false) => format!("{} {separator} {}", main.word, main.news),
        (false, false, _) => main.word.clone(),
    };
    let gap = width
        .saturating_sub(
            list_lead(width)
                + LIST_MARK_COLUMNS
                + 2
                + main.bypass.width()
                + main.right.width()
                + name.width()
                + words.width(),
        )
        .max(1);
    let spans = vec![
        Span::raw(" ".repeat(list_lead(width))),
        Span::styled(mark, name_style),
        Span::raw(" "),
        Span::styled(glyph, ink),
        Span::raw(" "),
        Span::styled(name, name_style),
        Span::raw("  "),
        Span::styled(main.bypass, look.role(|roles| roles.flag_bypass)),
        Span::styled(words, meta),
        Span::styled(format!("{}{}", " ".repeat(gap), main.right), meta),
    ];
    clip_spans(spans, width, ellipsis)
}

/// The wrapped rows under a bot's main row at `width` columns, without styling: the question of
/// a waiting bot, or the news behind its status word where that news does not fit the main row.
/// Both wrap rather than cut, so a long text stands whole at any width the list draws. The
/// separator is a string, not a look, because a click counts these rows with no look at hand:
/// every look's separator glyph is one cell, so the rows count the same whatever glyph the
/// drawing later uses.
pub fn wrap_under_rows(
    state: &State,
    row: &StatusRow,
    group: Group,
    width: usize,
    separator: &str,
) -> Vec<String> {
    let room = width.saturating_sub(list_lead(width) + LIST_MARK_COLUMNS);
    if room == 0 {
        return Vec::new();
    }
    // A waiting bot's question stands under its row whatever the width.
    if let Some(item) = panel_question(state, row) {
        return crate::text::wrap(&printable(asked_text(&item.facts, &item.question)), room);
    }
    // The news wraps under the row only where it does not fit the main row, so a bot never
    // shows its news twice.
    let main = main_row_parts(state, row, group, width, separator);
    if main.fits || main.news.is_empty() {
        return Vec::new();
    }
    crate::text::wrap(&main.news, room)
}

/// The wrapped rows under a bot's main row in the full-width list, indented to stand under the
/// bot's name. Every row belongs to the bot, so a click on any of them means the same bot.
pub fn list_under_lines(
    state: &State,
    look: &Look,
    row: &StatusRow,
    group: Group,
    width: usize,
) -> Vec<Line<'static>> {
    let ink = look.role(|roles| roles.tile);
    let separator = look.glyph(|glyphs| glyphs.separator);
    wrap_under_rows(state, row, group, width, separator)
        .into_iter()
        .map(|line| {
            Line::from(vec![
                Span::raw(" ".repeat(list_lead(width) + LIST_MARK_COLUMNS)),
                Span::styled(line, ink),
            ])
        })
        .collect()
}

/// The key legend row of the full-width list: the keys that move, open and close. `Esc` takes a
/// filter off before it closes the list, and says so while one is on.
pub fn list_keys_line(state: &State, look: &Look, width: usize) -> Line<'static> {
    let meta = look.role(|roles| roles.row_meta);
    let up = look.glyph(|glyphs| glyphs.arrow_up);
    let down = look.glyph(|glyphs| glyphs.arrow_down);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let esc = match state.panel_filter {
        Some(_) => "Esc Clear filter",
        None => "Esc close",
    };
    let text = format!(" {up}{down} move {separator} Enter open {separator} {esc}");
    clip_spans(
        vec![Span::styled(text, meta)],
        width,
        look.glyph(|glyphs| glyphs.ellipsis),
    )
}

/// The title row of the full-width list: how many bots there are, the filter and how many bots it
/// hides while one is on, whether the groups may be out of date, and how many bots wait on an
/// answer at the right edge.
pub fn list_title_line(state: &State, look: &Look, width: usize) -> Line<'static> {
    let bots = bots_by_attention(state);
    let waiting = bots
        .iter()
        .filter(|row| group_of(state, row) == Group::NeedsYou)
        .count();
    let title = look
        .role(|roles| roles.pane_title)
        .patch(look.role(|roles| roles.row_band));
    let meta = look.role(|roles| roles.row_meta);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let mut spans = vec![
        Span::styled(" Bots".to_string(), title),
        Span::styled(format!(" {separator} {}", bots.len()), meta),
    ];
    if let Some(filter) = state.panel_filter {
        let hidden = bots.len() - crate::state::panel_bots(state).len();
        spans.push(Span::styled(format!(" {separator} "), meta));
        spans.push(Span::styled(
            filter.word(),
            look.role(|roles| roles.footer_key),
        ));
        spans.push(Span::styled(format!(" {separator} {hidden} hidden"), meta));
    }
    if state.board.error.is_some() {
        spans.push(Span::styled(
            format!(" {separator} stale"),
            look.role(|roles| roles.flag_stale),
        ));
    }
    if waiting > 0 {
        let noun = if waiting == 1 {
            "needs you"
        } else {
            "need you"
        };
        let note = format!("? {waiting} {noun} ");
        let used: usize = spans.iter().map(Span::width).sum();
        let gap = width.saturating_sub(used + UnicodeWidthStr::width(note.as_str()));
        spans.push(Span::styled(
            format!("{}{note}", " ".repeat(gap)),
            look.role(|roles| roles.mark_needs_you),
        ));
    }
    clip_spans(spans, width, look.glyph(|glyphs| glyphs.ellipsis))
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::ids::EpochMs;
    use crate::model::{
        parse_utc, ActivityGroup, ActivityRow, RunProgress, RunStep, StandingGrant, StatusLastRun,
        StatusPayload,
    };
    use crate::state::Remote;
    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;

    /// The instant the mockups are drawn at, so a case reads the age the design shows.
    fn mockup_now() -> EpochMs {
        parse_utc("2026-12-02T21:20:00.000Z").expect("the case writes a parseable instant")
    }

    /// A look over the sheet at one tier, in the drawing mode the case reads.
    fn look_at(tier: Tier, ascii: bool) -> Look {
        Look::new(&SHEET, tier, false, ascii)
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

    /// A last run with the id a case names, dispatched seven days before the mockups' clock.
    fn run_with_id(id: &str, exit_class: Option<&str>, exit_reason: Option<&str>) -> StatusLastRun {
        StatusLastRun {
            run_id: Some(id.to_string()),
            ..run(exit_class, exit_reason)
        }
    }

    /// The same state with the run its bot was last seen at set to the id a case names.
    fn seen_run(mut state: State, bot: &str, run_id: &str) -> State {
        state.seen_runs = vec![(bot.to_string(), run_id.to_string())];
        state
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

    /// The same state with the first working row's start and its reason set, as a case names them.
    fn working_since(mut state: State, at: &str, why: Option<&str>) -> State {
        let row = &mut state.activity.rows[0].rows[0];
        row.at = at.to_string();
        row.reason = why.map(str::to_string);
        state
    }

    /// The text of one list row, without its styles.
    fn words(line: &Line<'static>) -> String {
        line.spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect()
    }

    /// The main row of one bot in the full-width list, as its text.
    fn main_row(state: &State, look: &Look, id: &str, width: usize) -> String {
        let row = state
            .status
            .rows
            .rows
            .iter()
            .find(|row| row.bot_id == id)
            .expect("the case lists the bot");
        let group = group_of(state, row);
        words(&list_bot_line(state, look, row, group, false, width))
    }

    /// An open item draws its question on the rows under the bot's own row, the main row carries
    /// the waiting item's age, and an item outranks a working row, because an answer is the
    /// reader's move and the read is only news.
    #[test]
    fn an_open_item_draws_its_question_on_the_list() {
        let look = look_at(Tier::C16, true);
        let one = with_open(
            state_of(vec![bot("hello", "ok", Some(run(None, None)))]),
            vec![item(
                "hello",
                "Ship the release?",
                "2026-11-25T21:12:04.000Z",
            )],
        );
        let row = &one.status.rows.rows[0];
        let group = group_of(&one, row);
        assert_eq!(group, Group::NeedsYou);
        let main = words(&list_bot_line(&one, &look, row, group, false, 80));
        assert!(main.contains("hello"), "{main}");
        assert!(
            main.contains("7d"),
            "the main row carries the waiting item's age: {main}"
        );
        // The question itself wraps on the rows under the bot.
        let joined = list_under_lines(&one, &look, row, group, 80)
            .iter()
            .map(words)
            .collect::<Vec<_>>()
            .join(" ");
        assert!(joined.contains("Ship the release?"), "{joined}");

        // The item outranks a working row, because an answer is the reader's move and the read is
        // only news.
        let both = with_working(one, 0, vec!["hello"]);
        let row = &both.status.rows.rows[0];
        let group = group_of(&both, row);
        assert_eq!(group, Group::NeedsYou);
        let main = words(&list_bot_line(&both, &look, row, group, false, 80));
        assert!(!main.contains("Working"), "{main}");
    }

    /// A working row marks the bot at work only while the Activity read is under half a minute
    /// old; a stale read marks nothing, and another bot's row says nothing about this one.
    #[test]
    fn a_working_row_counts_only_a_fresh_read() {
        let look = look_at(Tier::C16, true);
        let fresh = with_working(
            state_of(vec![bot("hello", "ok", Some(run(None, None)))]),
            29_000,
            vec!["hello"],
        );
        let row = &fresh.status.rows.rows[0];
        let group = group_of(&fresh, row);
        assert_eq!(group, Group::Working);
        let main = words(&list_bot_line(&fresh, &look, row, group, false, 80));
        assert!(main.contains("Working"), "{main}");

        let stale = with_working(
            state_of(vec![bot("hello", "ok", Some(run(None, None)))]),
            31_000,
            vec!["hello"],
        );
        let row = &stale.status.rows.rows[0];
        let group = group_of(&stale, row);
        assert_ne!(group, Group::Working);
        let main = words(&list_bot_line(&stale, &look, row, group, false, 80));
        assert!(
            !main.contains("Working"),
            "the stale read marks no bot at work: {main}"
        );

        // A working row of another bot says nothing about this one.
        let other = with_working(
            state_of(vec![bot("hello", "ok", Some(run(None, None)))]),
            0,
            vec!["digest"],
        );
        let row = &other.status.rows.rows[0];
        let group = group_of(&other, row);
        assert_ne!(group, Group::Working);
        let main = words(&list_bot_line(&other, &look, row, group, false, 80));
        assert!(!main.contains("Working"), "{main}");
    }

    /// A working bot's row names how long its run has worked, the age its Activity row draws, at
    /// the row's right edge.
    #[test]
    fn a_working_line_names_how_long_the_run_has_worked() {
        let look = look_at(Tier::C16, true);
        let state = with_working(
            state_of(vec![bot("hello", "ok", Some(run(None, None)))]),
            0,
            vec!["hello"],
        );
        let state = working_since(state, "2026-12-02T20:37:00.000Z", None);
        let row = &state.status.rows.rows[0];
        let group = group_of(&state, row);
        assert_eq!(group, Group::Working);
        let main = words(&list_bot_line(&state, &look, row, group, false, 80));
        assert!(main.contains("Working"), "{main}");
        assert!(
            main.contains("43m"),
            "the row names how long the run has worked: {main}"
        );
    }

    /// A working row whose run died while its child holds the bot asks for a look instead of
    /// reading as work, with or without a parseable start.
    #[test]
    fn a_dead_run_that_holds_its_bot_needs_a_look() {
        let look = look_at(Tier::C16, true);
        let state = with_working(
            state_of(vec![bot("hello", "ok", Some(run(None, None)))]),
            0,
            vec!["hello"],
        );
        let state = working_since(state, "2026-12-02T20:37:00.000Z", Some("leftover-child"));
        let main = main_row(&state, &look, "hello", 80);
        assert!(main.contains("needs a look"), "{main}");

        let odd = working_since(state, "not a time", Some("leftover-child"));
        let main = main_row(&odd, &look, "hello", 80);
        assert!(main.contains("needs a look"), "{main}");
    }

    /// A status word of its own, which no run line already reads, is drawn on the bot's row; the
    /// calm words leave the row to what the bot has done.
    #[test]
    fn a_status_word_of_its_own_is_drawn_on_the_list() {
        let look = look_at(Tier::C16, true);
        for word in ["missing", "blocked", "reinstall-required"] {
            let state = state_of(vec![bot("hello", word, None)]);
            let row = &state.status.rows.rows[0];
            let group = group_of(&state, row);
            assert_eq!(group, Group::Idle);
            let main = words(&list_bot_line(&state, &look, row, group, false, 80));
            assert!(
                main.contains(word),
                "the row draws the bot's own word for {word}: {main}"
            );
        }

        // The words that say nothing beyond what the bot has done leave the row to it.
        for word in ["ok", "held", "never-run", "completed"] {
            let state = state_of(vec![bot("hello", word, None)]);
            let main = main_row(&state, &look, "hello", 80);
            assert!(
                main.contains("No run yet") && !main.contains(word),
                "the calm word {word} leaves the row to the bot: {main}"
            );
        }
    }

    /// A bot that has recorded no run says so on its row, with the idle mark beside its name, `.`
    /// under ASCII.
    #[test]
    fn a_bot_with_no_run_says_so() {
        let look = look_at(Tier::C16, true);
        let state = state_of(vec![bot("hello", "ok", None)]);
        let row = &state.status.rows.rows[0];
        let group = group_of(&state, row);
        assert_eq!(group, Group::Idle);
        let main = words(&list_bot_line(&state, &look, row, group, false, 80));
        assert!(main.contains("No run yet"), "{main}");
        assert!(
            main.contains('.'),
            "the idle mark stands beside the name: {main}"
        );
    }

    /// A failed run names its age on the row, for each class that fails without being asked and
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
            let row = &state.status.rows.rows[0];
            let group = group_of(&state, row);
            assert_eq!(group, Group::Failed, "the exit {class:?} {reason:?} fails");
            let main = words(&list_bot_line(&state, &look, row, group, false, 80));
            assert!(
                main.contains("7d"),
                "the row names the failed run's age for {class:?} {reason:?}: {main}"
            );
        }
    }

    /// A run that ended reads in the past with its age on the row, for a parked run whose ask was
    /// answered and for a run the payload gives no class.
    #[test]
    fn a_run_that_ended_names_its_age() {
        let look = look_at(Tier::C16, true);
        for (class, reason) in [
            (Some("operator"), Some("awaiting-decision")),
            (None, Some("disabled")),
            (None, None),
        ] {
            let state = state_of(vec![bot("hello", "ok", Some(run(class, reason)))]);
            let main = main_row(&state, &look, "hello", 80);
            assert!(
                main.contains("7d"),
                "the row names the ended run's age for {class:?} {reason:?}: {main}"
            );
        }
    }

    /// A run that ended since the operator last showed its bot says `new` on the row, right
    /// before the age at the right edge, and the word leaves once the run was shown.
    #[test]
    fn an_unseen_run_says_new_until_the_run_is_shown() {
        let look = look_at(Tier::C16, true);
        let row = || {
            bot(
                "hello",
                "ok",
                Some(run_with_id("20261202T010000Z-b", None, Some("done"))),
            )
        };
        let unseen = seen_run(state_of(vec![row()]), "hello", "20261125T010000Z-a");
        let main = main_row(&unseen, &look, "hello", 80);
        assert!(main.contains("new"), "the unseen run says new: {main}");
        assert!(
            main.contains("7d"),
            "the age stands right after the word: {main}"
        );

        let shown = seen_run(state_of(vec![row()]), "hello", "20261202T010000Z-b");
        let main = main_row(&shown, &look, "hello", 80);
        assert!(!main.contains("new"), "a shown run says no new: {main}");
        assert!(main.contains("7d"), "the age stays on the row: {main}");
    }

    /// A bot at work or waiting on an answer shows no `new` even while its last run ended
    /// unseen, because its row already asks for the look.
    #[test]
    fn a_working_or_waiting_bot_shows_no_new() {
        let look = look_at(Tier::C16, true);
        let ended = || run_with_id("20261202T010000Z-b", None, Some("done"));

        let working = seen_run(
            with_working(
                state_of(vec![bot("hello", "ok", Some(ended()))]),
                0,
                vec!["hello"],
            ),
            "hello",
            "20261125T010000Z-a",
        );
        let row = &working.status.rows.rows[0];
        let group = group_of(&working, row);
        assert_eq!(group, Group::Working);
        let main = words(&list_bot_line(&working, &look, row, group, false, 80));
        assert!(main.contains("Working"), "{main}");
        assert!(!main.contains("new"), "a working bot shows no new: {main}");

        let waiting = seen_run(
            with_open(
                state_of(vec![bot("hello", "ok", Some(ended()))]),
                vec![item(
                    "hello",
                    "Ship the release?",
                    "2026-12-02T21:12:04.000Z",
                )],
            ),
            "hello",
            "20261125T010000Z-a",
        );
        let row = &waiting.status.rows.rows[0];
        let group = group_of(&waiting, row);
        assert_eq!(group, Group::NeedsYou);
        let main = words(&list_bot_line(&waiting, &look, row, group, false, 80));
        assert!(main.contains("Needs you"), "{main}");
        assert!(!main.contains("new"), "a waiting bot shows no new: {main}");
    }

    /// The word `new` and the status word stay whole at every width the list draws: the news
    /// behind the status gives way first and a long name is cut in its middle.
    #[test]
    fn new_and_the_status_stay_whole_at_narrow_widths() {
        let look = look_at(Tier::C256, false);
        for (id, last_run, status) in [
            (
                "spec-factory-builder-checkout",
                run_with_id("20261202T010000Z-b", None, Some("done")),
                "Done",
            ),
            (
                "spec-factory-builder-payments",
                run_with_id("20261202T010000Z-c", Some("environment"), Some("error")),
                "Run failed",
            ),
        ] {
            for width in [24usize, 40, 80] {
                let state = seen_run(
                    state_of(vec![bot(id, "ok", Some(last_run.clone()))]),
                    id,
                    "20261125T010000Z-a",
                );
                let main = main_row(&state, &look, id, width);
                assert!(main.contains("new"), "width {width} keeps new: {main}");
                assert!(
                    main.contains(status),
                    "width {width} keeps the status {status} whole: {main}"
                );
            }
        }
    }

    /// News that opens with the status word keeps the word at its head, so the rows it wraps to
    /// read as one sentence, and a detail that is the word alone carries no news beyond it.
    #[test]
    fn news_that_opens_with_the_status_word_is_still_news() {
        let split = |status: &str, detail| split_status(status.to_string(), detail);
        let parts =
            |word: &str, news: &str, joined: bool| (word.to_string(), news.to_string(), joined);
        assert_eq!(
            split("Run failed", "run failed: no space left"),
            parts("run failed", "run failed: no space left", true)
        );
        assert_eq!(split("Done", "Done"), parts("Done", "", true));
        assert_eq!(split("Done", "Wrote it"), parts("Done", "Wrote it", false));
        assert_eq!(
            split("Done", "\u{e9}\u{e9}\u{e9}"),
            parts("Done", "\u{e9}\u{e9}\u{e9}", false)
        );
    }

    /// News that does not fit the main row moves whole to the rows under the bot: the main row
    /// keeps the name, the status word and the age with no ellipsis, and the rows under the bot
    /// carry every word. News that fits stays on the main row and wraps to nothing.
    #[test]
    fn news_that_does_not_fit_wraps_under_the_bot() {
        let look = look_at(Tier::C256, false);
        let separator = look.glyph(|glyphs| glyphs.separator);
        let reason = "The run could not write the summary because the disk filled up while the report was rendering.";
        let state = state_of(vec![bot(
            "nightly",
            "ok",
            Some(run(Some("environment"), Some(reason))),
        )]);
        let row = &state.status.rows.rows[0];
        let group = group_of(&state, row);
        assert_eq!(group, Group::Failed);

        // Narrow: the news does not fit, so the main row keeps the status word and the age alone.
        let main = main_row(&state, &look, "nightly", 40);
        assert!(main.contains("Run failed"), "{main}");
        assert!(main.contains("7d"), "{main}");
        assert!(
            !main.contains("disk"),
            "the news leaves the main row: {main}"
        );
        assert!(
            !main.contains('…') && !main.contains("..."),
            "no row cuts the news: {main}"
        );
        let under = wrap_under_rows(&state, row, group, 40, separator);
        assert!(
            under.len() > 1,
            "the long reason wraps to several rows: {under:?}"
        );
        let joined = under.join(" ");
        for word in ["could", "disk", "filled", "rendering"] {
            assert!(
                joined.contains(word),
                "the word {word} stands whole: {joined}"
            );
        }

        // Wide: the news fits, so it stays on the main row and no row wraps under the bot.
        let main = main_row(&state, &look, "nightly", 140);
        assert!(
            main.contains("disk"),
            "the fitting news stays on the main row: {main}"
        );
        assert!(wrap_under_rows(&state, row, group, 140, separator).is_empty());
    }

    /// A status read that names no bot draws no bot row, so the list keeps its rows for the title
    /// and the keys.
    #[test]
    fn no_bots_draw_no_bot_rows() {
        let state = state_of(Vec::new());
        let window = crate::screens::bot_panel::list_window(&state, 80, 40);
        assert!(
            !window
                .iter()
                .any(|entry| matches!(entry, crate::screens::bot_panel::ListEntry::Bot(_))),
            "no bot row is drawn: {window:?}"
        );
    }

    /// A name too long for its row keeps both ends on the list, because the bots of one family
    /// differ in their endings, so two long names that share a start still read apart.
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
        let rows: Vec<String> = state
            .status
            .rows
            .rows
            .iter()
            .map(|row| {
                let group = group_of(&state, row);
                words(&list_bot_line(&state, &look, row, group, false, 40))
            })
            .collect();
        assert!(rows[0].contains("checkout"), "{rows:?}");
        assert!(rows[1].contains("payments"), "{rows:?}");
        assert_ne!(rows[0], rows[1], "two long names read apart: {rows:?}");

        // The stand-in for the ellipsis is wider, and the name still ends as it ends.
        let ascii = look_at(Tier::C16, true);
        let rows: Vec<String> = state
            .status
            .rows
            .rows
            .iter()
            .map(|row| {
                let group = group_of(&state, row);
                words(&list_bot_line(&state, &ascii, row, group, false, 40))
            })
            .collect();
        assert!(rows[0].contains("checkout"), "{rows:?}");
        assert!(rows[1].contains("payments"), "{rows:?}");
    }

    /// The status read alone still says when the bot asked, so the list row names that age and
    /// says the question's text was not read.
    #[test]
    fn an_unread_question_names_its_age_on_the_list() {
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
        let group = group_of(&state, row);
        assert_eq!(group, Group::NeedsYou);
        let main = words(&list_bot_line(&state, &look, row, group, false, 80));
        assert!(main.contains("Open question, text not read"), "{main}");
        assert!(
            main.contains("6m"),
            "the row names the age the status read gives: {main}"
        );
    }

    /// A live bypass stands on the bot's main row before anything else about it, and the row
    /// keeps the waiting item's age at its right edge.
    #[test]
    fn a_waiting_row_shows_the_bypass_and_its_age() {
        let look = look_at(Tier::C256, false);
        let at = "2026-12-02T21:14:00.000Z";
        let mut state = with_open(
            state_of(vec![bot("asks", "idle", None)]),
            vec![item(
                "asks",
                "The plan changes v1.2 of the handler. Should I widen the scope?",
                at,
            )],
        );
        let main = main_row(&state, &look, "asks", 80);
        assert!(
            main.contains("6m"),
            "the row carries the waiting item's age: {main}"
        );

        // A live bypass stands where the age stood.
        state.grants.rows = vec![StandingGrant {
            bot_id: "asks".to_string(),
            kind: "bypass".to_string(),
            expires_at: "2026-12-02T23:00:00.000Z".to_string(),
            ..StandingGrant::default()
        }];
        let main = main_row(&state, &look, "asks", 80);
        assert!(main.contains("NO QUESTIONS"), "{main}");
    }

    /// A working bot's row names its current step in the words the step row uses, until the run
    /// has printed nothing for longer than the quiet bound, and the words are printable text.
    #[test]
    fn a_working_bots_row_names_its_step() {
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
            main_row(&state, &look, "works", 80)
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
            assert!(drawn.contains(said), "{drawn:?}");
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
        let ended = main_row(&state, &look, "works", 80);
        assert!(ended.contains("Last: Run npm test"), "{ended:?}");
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
            main_row(&state, &look, "works", 80)
        };
        let drawn = line("command", "npm run build", "2026-12-02T21:14:00.000Z");
        assert!(drawn.contains("No new step for 6m"), "{drawn:?}");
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
        let main = main_row(&state, &look, "works", 80);
        assert!(main.contains("needs a look"), "{main}");
        assert!(
            !main.contains("Run npm run build"),
            "no step is named: {main}"
        );
        state.activity.rows[0].rows[0].reason = None;
        let row = &state.status.rows.rows[0];
        let separator = look.glyph(|glyphs| glyphs.separator);
        assert_eq!(
            panel_detail(&state, row, Group::Failed, &news(&state, row), separator).as_deref(),
            Some("rerun working")
        );
    }

    /// The list title's waiting count takes the attention colour the waiting bot rows take, not a
    /// failure's, and its separator is the look's own glyph, so an ASCII look stays ASCII.
    #[test]
    fn the_waiting_count_takes_the_attention_colour() {
        let at = "2026-12-02T21:14:00.000Z";
        let state = with_open(
            state_of(vec![
                bot("hello", "ok", Some(run(None, None))),
                bot("digest", "ok", Some(run(None, None))),
            ]),
            vec![
                item("hello", "Ship the release?", at),
                item("digest", "Which channel?", at),
            ],
        );
        let look = look_at(Tier::C256, false);
        let line = list_title_line(&state, &look, 80);
        let note = line
            .spans
            .iter()
            .find(|span| span.content.contains("need you"))
            .expect("the waiting count draws");
        assert_eq!(note.content.trim(), "? 2 need you");
        assert_eq!(note.style, look.role(|roles| roles.mark_needs_you));
        assert_ne!(note.style, look.role(|roles| roles.mark_failed));

        // The separator is the look's glyph: an ASCII look draws its own stand-in, never the
        // Unicode dot.
        let ascii = look_at(Tier::C16, true);
        let separator = ascii.glyph(|glyphs| glyphs.separator);
        let line = list_title_line(&state, &ascii, 80);
        let text: String = line
            .spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect();
        assert!(
            text.contains(&format!(" Bots {separator} 2")),
            "the count follows the look's separator: {text:?}"
        );
        assert!(
            !text.contains('\u{b7}'),
            "an ASCII look draws no Unicode dot: {text:?}"
        );
    }
}
