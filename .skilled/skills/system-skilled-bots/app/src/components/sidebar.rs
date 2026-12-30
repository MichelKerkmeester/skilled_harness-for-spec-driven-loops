// ───────────────────────────────────────────────────────────────────
// MODULE: Bots Sidebar
// ───────────────────────────────────────────────────────────────────

//! The rows of the bots list, which the health list shares: the mark, the name, the state words
//! and what they are about, the time at the right edge and the picked row on the selection band.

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
use crate::layout::palette::LIST_NAME_COLUMN;
use crate::model::{
    asked_text, calm_state_word, parse_utc, InboxItem, ItemState, RunState, RunStep, StatusRow,
    StepRecord,
};
use crate::state::{
    self, bot_name, bots_by_attention, group_of, last_run_standing, preview, quiet_for,
    reason_headline, run_failed, unseen, waiting_items, working_row, BotMark, Group, PaneState,
    State,
};
use crate::style::look::Look;
use crate::style::sheet::END_ON;
use crate::text::age::{age_label, span};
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
/// endings. A room too narrow for both ends gives the start its first cells before the ending,
/// so the name still reads from its first letters.
fn cut_middle(name: &str, width: usize, ellipsis: &str) -> String {
    if UnicodeWidthStr::width(name) <= width {
        return name.to_string();
    }
    let Some(room) = width.checked_sub(UnicodeWidthStr::width(ellipsis)) else {
        return clip(name, width, ellipsis);
    };
    // The cells the ending takes from the back of the name, up to the room it is held to.
    let tail = |held: usize| {
        let mut used = 0;
        let mut start = name.len();
        for (at, c) in name.char_indices().rev() {
            let step = UnicodeWidthChar::width(c).unwrap_or(0);
            if used + step > held {
                break;
            }
            used += step;
            start = at;
        }
        (start, used)
    };
    // The ending is the last hyphenated word with its hyphen, held to about half the room so the
    // start still reads.
    let last = name.rsplit('-').next().unwrap_or(name);
    let wanted = (UnicodeWidthStr::width(last) + 1)
        .min(room / 2 + 2)
        .min(room);
    let (mut start, mut used) = tail(wanted);
    if room - used < NAME_HEAD_LEAST && room > NAME_HEAD_LEAST {
        (start, used) = tail(room - NAME_HEAD_LEAST);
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

/// The cells a bot's row takes before its name: the pick mark, a blank, the state mark, a blank.
pub const LIST_MARK_COLUMNS: usize = LIST_NAME_COLUMN;

/// The narrowest list that keeps a blank column at its left. A narrower one gives that column to
/// the names, which it would cut otherwise.
const LIST_LEAD_FROM: usize = 40;

/// The blank columns in front of the list's headings and marks at a width: they put both in the
/// column the title and the words of the page stand in.
pub fn list_lead(width: usize) -> usize {
    usize::from(width >= LIST_LEAD_FROM)
}

/// The cells left behind the state words under which what they are about is left off: a
/// separator and an ellipsis alone would say nothing.
const NEWS_LEAST: usize = 6;

/// The fewest cells the time column takes.
const TIME_COLUMN_LEAST: usize = 7;

/// The fewest cells a bot's name keeps on its row. What stands behind it gives way first, so a
/// narrow row still says which bot it is.
const NAME_ROOM_LEAST: usize = 8;

/// The fewest cells of its start a cut name keeps, so the first letters still read.
const NAME_HEAD_LEAST: usize = 4;

/// The title of the bots list: how many bots there are, whether their rows may be out of date,
/// and how many wait on an answer at the right.
pub fn list_title_line(state: &State, look: &Look, width: usize) -> Line<'static> {
    let meta = look.role(|roles| roles.row_meta);
    let mut spans = vec![
        Span::styled("Bots", look.role(|roles| roles.md_bold)),
        Span::styled(format!(" ({})", bot_rows(state).len()), meta),
    ];
    if state.board.error.is_some() || state.status.pane_state() == PaneState::Stale {
        let separator = look.glyph(|glyphs| glyphs.separator);
        spans.push(Span::styled(
            format!(" {separator} stale"),
            look.role(|roles| roles.flag_stale),
        ));
    }
    let waiting = state::bots_waiting(state);
    if waiting > 0 {
        // While the questions were not read, the bots are counted from the status read alone, so
        // they only may wait.
        let noun = match (state::questions_unread(state), waiting) {
            (true, _) => "may need you",
            (false, 1) => "needs you",
            (false, _) => "need you",
        };
        let mark = look.glyph(|glyphs| glyphs.needs_you);
        let note = format!("{mark} {waiting} {noun}");
        let used: usize = spans.iter().map(Span::width).sum();
        let gap = width.saturating_sub(used + note.width() + 1).max(1);
        spans.push(Span::raw(" ".repeat(gap)));
        spans.push(Span::styled(note, look.role(|roles| roles.mark_needs_you)));
    }
    clip_spans(spans, width, look.glyph(|glyphs| glyphs.ellipsis))
}

/// The keys of the bots list. A narrow row drops whole hints: the arrows first, which every list
/// shares, then the key that reaches the next question, then the others from the last one. The way
/// out never goes. `Esc` takes a search off before it closes the list, and says so while one is
/// typed.
pub fn list_keys_line(state: &State, look: &Look, width: usize) -> Line<'static> {
    let up = look.glyph(|glyphs| glyphs.arrow_up);
    let down = look.glyph(|glyphs| glyphs.arrow_down);
    let joint = format!(" {} ", look.glyph(|glyphs| glyphs.separator));
    let moves = format!("{up}{down} move");
    let esc = match state.bots_search.is_empty() {
        true => "Esc close",
        false => "Esc clear",
    };
    let mut keys = vec![
        "type to search",
        moves.as_str(),
        "Enter open",
        "/ actions",
        esc,
    ];
    if state::bots_waiting(state) > 0 {
        keys.push("Ctrl+N next question");
    }
    if keys.join(&joint).width() > width {
        keys.remove(1);
    }
    if keys.join(&joint).width() > width {
        keys.retain(|key| *key != "Ctrl+N next question");
    }
    while keys.join(&joint).width() > width {
        let Some(at) = keys.iter().rposition(|key| *key != esc) else {
            break;
        };
        keys.remove(at);
    }
    clip_spans(
        vec![Span::styled(
            keys.join(&joint),
            look.role(|roles| roles.row_meta),
        )],
        width,
        look.glyph(|glyphs| glyphs.ellipsis),
    )
}

/// The word a bot's row draws and the news behind it. What became of a question stands alone,
/// because the group's word beside it says less, and a question that could not be read says the
/// bot only may wait.
fn row_words(state: &State, row: &StatusRow, group: Group, separator: &str) -> (String, String) {
    if let Some(words) = asked_line(state, row, group) {
        return (words.to_string(), String::new());
    }
    let status = match group {
        Group::NeedsYou if state::questions_unread(state) => "May need you".to_string(),
        _ => list_status_words(row, group),
    };
    let Some(detail) = news_words(state, row, group, separator) else {
        return (status, String::new());
    };
    match split_status(status, &detail) {
        (_, news, true) if !news.is_empty() => (news, String::new()),
        (word, news, joined) => (word, if joined { String::new() } else { news }),
    }
}

/// When what a row says happened, in words that say what the time is: how long a run has worked,
/// else how long ago the question was asked or the run began. Empty where no time is held, or
/// where the age of a run would read as the age of an answer.
fn row_time(state: &State, row: &StatusRow, group: Group) -> String {
    if asked_line(state, row, group).is_some() {
        return String::new();
    }
    let at = match group {
        Group::NeedsYou => match panel_question(state, row) {
            Some(item) => Some(item.at.as_str()),
            None => state::unread_question_at(state, &row.bot_id).map(String::as_str),
        },
        Group::Working => working_row(state, &row.bot_id).map(|row| row.at.as_str()),
        _ => row
            .last_run
            .as_ref()
            .and_then(|run| run.dispatched_at.as_deref()),
    };
    let Some(at) = at.and_then(parse_utc) else {
        return String::new();
    };
    let time = match group {
        Group::Working => format!("for {}", span(state.now.saturating_sub(at).max(0))),
        _ => age_label(state.now, at),
    };
    // A run that ended since the operator last showed this bot says so before its age, until the
    // bot is shown. A bot at work or waiting on an answer already asks for the look.
    let fresh = unseen(state, row)
        && !matches!(
            news(state, row),
            News::NeedsYou(_) | News::Working | News::NeedsLook
        );
    match fresh {
        true => format!("new {time}"),
        false => time,
    }
}

/// The columns the bot rows of one list share: the names line up and every time ends at the edge.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct ListColumns {
    /// The width of the name column.
    pub name: usize,
    /// The width of the time column, with no gap counted.
    pub time: usize,
}

/// The time column of a list: room for the longest time of its bots, and never less than a time of
/// a few seconds takes, so the words do not move as the seconds pass.
pub fn time_column<'a>(state: &State, bots: impl Iterator<Item = &'a str>) -> usize {
    bots.filter_map(|bot| state.status.rows.rows.iter().find(|row| row.bot_id == bot))
        .map(|row| row_time(state, row, group_of(state, row)).width())
        .max()
        .unwrap_or(0)
        .max(TIME_COLUMN_LEAST)
}

/// The mark in front of a list's row and the style it and the picked row's name draw in: the
/// accent in bold, reversed where no band can draw. A row that is not picked keeps the column.
pub fn pick_mark(look: &Look, picked: bool) -> (&'static str, ratatui::style::Style) {
    let mark = match picked {
        true => look.glyph(|_| END_ON),
        false => " ",
    };
    let style = look
        .role(|roles| roles.md_bullet)
        .patch(look.role(|roles| roles.row_picked));
    (mark, style)
}

/// The front of a bot's row: the pick mark, the state mark and the name in its column. A long name
/// is cut in its middle and yields to the `after` cells the row needs behind it. The caller holds
/// `after` to what still leaves the name its floor of cells, so the mark is never cut.
fn row_front(
    look: &Look,
    mark: Option<BotMark>,
    name: &str,
    picked: bool,
    column: usize,
    after: usize,
    width: usize,
) -> Vec<Span<'static>> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let (glyph, ink) = match mark {
        // A run at work wears the reply's dot, which stays apart from every other mark.
        Some(BotMark::Group(Group::Working)) => (
            look.glyph(|glyphs| glyphs.reply),
            state_color(look, &RunState::Working),
        ),
        Some(mark) => mark_sign(look, mark),
        None => (" ", look.role(|roles| roles.row)),
    };
    let (pick, pick_style) = pick_mark(look, picked);
    let named = match picked {
        true => pick_style,
        false => look.role(|roles| roles.row),
    };
    let room = column.min(width.saturating_sub(LIST_NAME_COLUMN + 2 + after + 1));
    let name = cut_middle(name, room, ellipsis);
    let pad = room.saturating_sub(name.width()) + 2;
    vec![
        Span::styled(pick, pick_style),
        Span::raw(" "),
        Span::styled(glyph, ink),
        Span::raw(" "),
        Span::styled(name, named),
        Span::styled(" ".repeat(pad), named),
    ]
}

/// One bot's row in a list: the pick mark, the state mark, the name, the state in whole words
/// with what it is about, and the time one cell in from the right edge. The name keeps its floor
/// of cells before anything behind it: the time leaves the row first, then the state words are
/// cut with the ellipsis, and the mark never is. `NO QUESTIONS` stays whole longer than the
/// state words.
pub fn bot_line(
    state: &State,
    look: &Look,
    row: &StatusRow,
    picked: bool,
    columns: ListColumns,
    width: usize,
) -> Line<'static> {
    let group = group_of(state, row);
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let separator = look.glyph(|glyphs| glyphs.separator);
    let meta = look.role(|roles| roles.row_meta);
    let (word, news) = row_words(state, row, group, separator);
    // A bot that acts unasked says so before anything else about it.
    let mut bypass = match state::bypass_until(state, &row.bot_id) {
        Some(_) => "NO QUESTIONS  ".to_string(),
        None => String::new(),
    };
    let ink = match group {
        Group::Idle => meta,
        group => group_mark(look, group).1,
    };
    let name = printable(&bot_name(state, &row.bot_id));
    let time = row_time(state, row, group);
    // The cells the words behind the name may take before the name goes under its floor.
    let need = NAME_ROOM_LEAST.min(name.width());
    let budget = width.saturating_sub(LIST_NAME_COLUMN + 3 + need);
    let mut word = word;
    let mut time_stays = !time.is_empty();
    // A row with a time keeps the time's column and the gap in front of it.
    let mut kept = match time_stays {
        true => columns.time + 2,
        false => 0,
    };
    let mut after = bypass.width() + word.width() + kept;
    if after > budget && time_stays {
        // The time leaves the row first.
        time_stays = false;
        kept = 0;
        after = bypass.width() + word.width();
    }
    if after > budget {
        // The state words give way before the bypass words, which stay whole longer.
        word = clip(
            &word,
            budget.saturating_sub(bypass.width() + kept),
            ellipsis,
        );
        after = bypass.width() + word.width() + kept;
    }
    if after > budget {
        bypass = clip(
            &bypass,
            budget.saturating_sub(word.width() + kept),
            ellipsis,
        );
        after = bypass.width() + word.width() + kept;
    }
    let mut spans = row_front(
        look,
        Some(state::bot_mark(row, group)),
        &name,
        picked,
        columns.name,
        after,
        width,
    );
    spans.push(Span::styled(bypass, look.role(|roles| roles.flag_bypass)));
    spans.push(Span::styled(word, ink));
    // The time keeps the edge, so the words stop two cells before its column.
    let end = width.saturating_sub(1);
    let room = match time_stays {
        true => end.saturating_sub(columns.time + 2),
        false => width,
    };
    let mut line = clip_spans(spans, room, ellipsis);
    // What the words are about takes the rest and is the part that is cut. With too little left
    // for a word of it, it stays off, so no ellipsis eats into the state.
    let left = room.saturating_sub(line.width());
    if !news.is_empty() && left > NEWS_LEAST {
        let news = Span::styled(format!(" {separator} {news}"), meta);
        line.spans
            .extend(clip_spans(vec![news], left, ellipsis).spans);
    }
    if time_stays {
        let gap = end.saturating_sub(line.width() + time.width()).max(1);
        line.spans
            .push(Span::styled(format!("{}{time}", " ".repeat(gap)), meta));
    }
    clip_spans(line.spans, width, ellipsis)
}

/// A bot's row that says a fault of its setup in the place of its state.
pub fn fault_line(
    look: &Look,
    mark: Option<BotMark>,
    name: &str,
    said: &str,
    picked: bool,
    columns: ListColumns,
    width: usize,
) -> Line<'static> {
    let mut spans = row_front(look, mark, name, picked, columns.name, 0, width);
    spans.push(Span::styled(said.to_string(), look.role(|roles| roles.row)));
    clip_spans(spans, width, look.glyph(|glyphs| glyphs.ellipsis))
}

/// The search line of a list and the column its caret stands on. A search longer than the row
/// shows its end, where the typing lands.
pub fn search_line(look: &Look, search: &str, width: usize) -> (Line<'static>, usize) {
    let text = printable(search);
    let room = width.saturating_sub(3);
    let mut from = 0;
    while text[from..].width() > room {
        from += text[from..].chars().next().map_or(1, char::len_utf8);
    }
    let shown = text[from..].to_string();
    let caret = 2 + shown.width();
    let plain = look.role(|roles| roles.composer);
    (
        Line::from(vec![Span::styled("> ", plain), Span::styled(shown, plain)]),
        caret,
    )
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use ratatui::layout::Rect;

    use crate::components::health_page::{health_columns, health_row_line};
    use crate::ids::EpochMs;
    use crate::layout::palette::health_list;
    use crate::model::{
        parse_utc, ActivityGroup, ActivityRow, CheckoutScope, ListenerRow, RunProgress, RunStep,
        StandingGrant, StatusLastRun, StatusPayload, WaitingElsewhere,
    };
    use crate::state::permissions::ElsewherePage;
    use crate::state::{ChatMode, Health, HealthPick, HealthRow, Remote, Zone};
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

    /// The list's row of one bot, unpicked, in a name column of sixteen cells.
    fn list_bot_line(state: &State, look: &Look, row: &StatusRow, width: usize) -> Line<'static> {
        let columns = ListColumns {
            name: 16,
            time: time_column(state, std::iter::once(row.bot_id.as_str())),
        };
        bot_line(state, look, row, false, columns, width)
    }

    /// The row of one bot in the list, as its text.
    fn main_row(state: &State, look: &Look, id: &str, width: usize) -> String {
        let row = state
            .status
            .rows
            .rows
            .iter()
            .find(|row| row.bot_id == id)
            .expect("the case lists the bot");
        words(&list_bot_line(state, look, row, width))
    }

    /// An open item draws its question and its age on the bot's row, and an item outranks a
    /// working row, because an answer is the reader's move and the read is only news.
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
        let main = main_row(&one, &look, "hello", 80);
        assert!(main.contains("Needs you - Ship the release?"), "{main}");
        assert!(main.ends_with("7d ago"), "{main}");

        let both = with_working(one, 0, vec!["hello"]);
        let main = main_row(&both, &look, "hello", 80);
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
        let main = words(&list_bot_line(&fresh, &look, row, 80));
        assert!(main.contains("Working"), "{main}");

        let stale = with_working(
            state_of(vec![bot("hello", "ok", Some(run(None, None)))]),
            31_000,
            vec!["hello"],
        );
        let row = &stale.status.rows.rows[0];
        let group = group_of(&stale, row);
        assert_ne!(group, Group::Working);
        let main = words(&list_bot_line(&stale, &look, row, 80));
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
        let main = words(&list_bot_line(&other, &look, row, 80));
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
        let main = words(&list_bot_line(&state, &look, row, 80));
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
            let main = words(&list_bot_line(&state, &look, row, 80));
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
        let main = words(&list_bot_line(&state, &look, row, 80));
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
            let main = words(&list_bot_line(&state, &look, row, 80));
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
        let main = words(&list_bot_line(&working, &look, row, 80));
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
        let main = words(&list_bot_line(&waiting, &look, row, 80));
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
            for width in [40usize, 80] {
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

    /// News longer than the row is cut with the ellipsis, and the state words and the time one
    /// cell in from the edge stay whole.
    #[test]
    fn long_news_is_cut_before_the_time() {
        let look = look_at(Tier::C256, false);
        let reason = "The run could not write the summary because the disk filled up while the report was rendering.";
        let state = state_of(vec![bot(
            "nightly",
            "ok",
            Some(run(Some("environment"), Some(reason))),
        )]);
        for width in [40usize, 80] {
            let main = main_row(&state, &look, "nightly", width);
            assert!(main.contains("Run failed"), "{main}");
            assert!(main.ends_with("7d ago"), "{main}");
            assert_eq!(main.width(), width - 1, "{main}");
        }
        assert!(main_row(&state, &look, "nightly", 80).contains('…'));
        assert!(!main_row(&state, &look, "nightly", 40).contains('…'));
    }

    /// A status read that names no bot draws no bot row, so the list keeps its rows for the title
    /// and the keys.
    #[test]
    fn no_bots_draw_no_bot_rows() {
        let state = state_of(Vec::new());
        let window = crate::screens::bot_panel::list_window(&state, 40);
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
            .map(|row| words(&list_bot_line(&state, &look, row, 40)))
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
            .map(|row| words(&list_bot_line(&state, &ascii, row, 40)))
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
        let main = words(&list_bot_line(&state, &look, row, 80));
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
    /// failure's, and its mark is the look's own glyph, so an ASCII look stays ASCII.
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

        // An ASCII look draws its own mark in front of the count.
        let ascii = look_at(Tier::C16, true);
        let text = words(&list_title_line(&state, &ascii, 80));
        assert!(text.ends_with("! 2 need you"), "{text}");
    }

    /// A narrow keys row drops whole hints and never the way out.
    #[test]
    fn the_keys_of_the_bots_list_keep_the_way_out() {
        let look = Look::new(
            &crate::style::sheet::SHEET,
            crate::style::look::Tier::C16,
            false,
            false,
        );
        for (search, esc) in [("", "Esc close"), ("di", "Esc clear")] {
            let state = State {
                bots_search: search.to_string(),
                ..State::default()
            };
            for width in [12, 24, 40, 50, 80] {
                let line: String = list_keys_line(&state, &look, width)
                    .spans
                    .iter()
                    .map(|span| span.content.to_string())
                    .collect();
                assert!(line.ends_with(esc), "{width}: {line:?}");
            }
        }
    }

    /// The start of a name that every width keeps on its row: the whole name while it is
    /// shorter than four characters, its first four characters otherwise.
    fn name_start(name: &str) -> &str {
        match name.char_indices().nth(4) {
            Some((at, _)) => &name[..at],
            None => name,
        }
    }

    /// The looks a list draws in: colour, mono and ASCII.
    fn row_looks() -> [Look; 3] {
        [
            Look::new(&SHEET, Tier::C256, false, false),
            Look::new(&SHEET, Tier::C16, true, false),
            Look::new(&SHEET, Tier::C16, false, true),
        ]
    }

    /// A bot row with a repair command, so the health list lists the bot in every state.
    fn fixed_bot(id: &str, state: &str, last_run: Option<StatusLastRun>) -> StatusRow {
        StatusRow {
            fix: Some(format!("bots retry {id}")),
            ..bot(id, state, last_run)
        }
    }

    /// The states a bot's row draws, each with the state that draws it and the bot it names.
    fn name_states() -> Vec<(&'static str, State, &'static str)> {
        let asked = "2026-12-02T21:18:00.000Z";
        let mut cases = vec![
            (
                "needs you",
                with_open(
                    state_of(vec![fixed_bot("shop-helper", "ok", Some(run(None, None)))]),
                    vec![item("shop-helper", "Ship it?", asked)],
                ),
                "shop-helper",
            ),
            (
                "working",
                working_since(
                    with_working(
                        state_of(vec![fixed_bot(
                            "release-notes",
                            "ok",
                            Some(run(None, None)),
                        )]),
                        0,
                        vec!["release-notes"],
                    ),
                    asked,
                    None,
                ),
                "release-notes",
            ),
            (
                "failed",
                state_of(vec![fixed_bot(
                    "price-watch",
                    "ok",
                    Some(run(Some("environment"), Some("error"))),
                )]),
                "price-watch",
            ),
            (
                "done",
                state_of(vec![fixed_bot(
                    "nightly-report",
                    "ok",
                    Some(run(None, None)),
                )]),
                "nightly-report",
            ),
            (
                "no run yet",
                state_of(vec![fixed_bot("digest", "ok", None)]),
                "digest",
            ),
            (
                "off",
                state_of(vec![fixed_bot(
                    "old-backup",
                    "ok",
                    Some(run(None, Some("disabled"))),
                )]),
                "old-backup",
            ),
            (
                "a fault row",
                state_of(vec![bot("price-watch", "needs-reinstall", None)]),
                "price-watch",
            ),
        ];
        // The questions read failed, so the status read alone says the bot may wait.
        let mut unread = state_of(vec![fixed_bot("shop-helper", "ok", None)]);
        unread.inbox = Remote {
            error: Some("index locked".to_string()),
            ..Remote::default()
        };
        unread.status.rows.rows.push(StatusRow {
            kind: "needs-you".to_string(),
            bot_id: "shop-helper".to_string(),
            state: "needs-you".to_string(),
            created_at: Some(asked.to_string()),
            ..StatusRow::default()
        });
        cases.push(("may need you", unread, "shop-helper"));
        // A live bypass lets the bot act unasked while its question waits.
        let mut bypass = with_open(
            state_of(vec![fixed_bot("shop-helper", "ok", Some(run(None, None)))]),
            vec![item("shop-helper", "Ship it?", asked)],
        );
        bypass.grants.rows = vec![StandingGrant {
            bot_id: "shop-helper".to_string(),
            kind: "bypass".to_string(),
            expires_at: "2026-12-02T23:00:00.000Z".to_string(),
            ..StandingGrant::default()
        }];
        cases.push(("a waiting NO QUESTIONS bot", bypass, "shop-helper"));
        cases
    }

    /// A bot's row keeps the start of its name at every narrow width, on the bots list and on
    /// the health list, picked or not, in colour, in mono and in ASCII. The time leaves the
    /// row first, then the state words are cut with the ellipsis, and the mark is never cut.
    #[test]
    fn a_narrow_row_keeps_the_start_of_the_name() {
        for (case, state, bot) in name_states() {
            for width in 24..=60usize {
                for look in row_looks() {
                    for picked in [false, true] {
                        // The bots list draws the row with the columns it decides for the list.
                        let columns = crate::screens::bot_panel::columns(&state, width);
                        let row = state
                            .status
                            .rows
                            .rows
                            .iter()
                            .find(|row| row.kind == "bot" && row.bot_id == bot)
                            .expect("the case lists the bot");
                        let drawn = words(&bot_line(&state, &look, row, picked, columns, width));
                        assert!(
                            drawn.contains(name_start(bot)),
                            "{case} at {width} picked {picked} on the bots list: {drawn:?}"
                        );
                        // The health list draws the same row through the columns it decides.
                        // A down listener gives the unpicked case a pick that is not this bot.
                        let mut health_state = state.clone();
                        health_state.status.rows.listeners.push(ListenerRow {
                            identity: "skilled-scratch/hello".to_string(),
                            channel: "telegram".to_string(),
                            state: "down".to_string(),
                            since: None,
                        });
                        let pick = match picked {
                            true => HealthPick::Bot(bot.to_string()),
                            false => HealthPick::Listener(0),
                        };
                        health_state.health = Some(Health {
                            pick: Some(pick),
                            ..Health::default()
                        });
                        let list = health_list(&health_state, Rect::new(0, 0, width as u16, 24));
                        let index = list
                            .rows
                            .iter()
                            .position(
                                |row| matches!(row, HealthRow::Bot { bot_id, .. } if bot_id == bot),
                            )
                            .expect("the health list lists the bot");
                        let columns = health_columns(&health_state, &list);
                        let line =
                            health_row_line(&health_state, &look, &list, columns, index, width);
                        let drawn = words(&line);
                        assert!(
                            drawn.contains(name_start(bot)),
                            "{case} at {width} picked {picked} on the health list: {drawn:?}"
                        );
                    }
                }
            }
        }
        // Another repository's row stands on the bots list alone and keeps its name too.
        let mut state = state_of(vec![fixed_bot("digest", "ok", Some(run(None, None)))]);
        state.status.rows.checkout = Some(CheckoutScope {
            waiting_elsewhere: vec![WaitingElsewhere {
                identity: "acme/shop".to_string(),
                waiting: 2,
                checkout: None,
            }],
            ..CheckoutScope::default()
        });
        for width in 24..=60usize {
            for look in row_looks() {
                for picked in [false, true] {
                    let mut drawn_state = state.clone();
                    drawn_state.zone = Zone::Panel;
                    drawn_state.chat_view.mode = ChatMode::Main;
                    if picked {
                        drawn_state.panel_elsewhere = Some(ElsewherePage {
                            identity: "acme/shop".to_string(),
                            home: None,
                        });
                    }
                    let window = crate::screens::bot_panel::list_window(&drawn_state, 24);
                    let lines =
                        crate::screens::bot_panel::list_lines(&drawn_state, &look, width, 24);
                    let line = window
                        .iter()
                        .zip(lines.iter())
                        .find(|(entry, _)| {
                            matches!(
                                entry,
                                crate::screens::bot_panel::ListEntry::Elsewhere(id)
                                    if id == "acme/shop"
                            )
                        })
                        .map(|(_, line)| line)
                        .expect("the list draws the elsewhere row");
                    let drawn = words(line);
                    assert!(
                        drawn.contains("acme"),
                        "elsewhere at {width} picked {picked}: {drawn:?}"
                    );
                }
            }
        }
    }
}
