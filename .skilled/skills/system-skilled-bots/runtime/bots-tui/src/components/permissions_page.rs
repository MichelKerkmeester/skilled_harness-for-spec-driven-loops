// ───────────────────────────────────────────────────────────────────
// MODULE: Permissions Page
// ───────────────────────────────────────────────────────────────────

//! The page of standing permissions, drawn in the place of the page: a title, what a permission
//! does and one block for each, with the ones that ended below.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::text::{Line, Span};
use ratatui::widgets::{Clear, Paragraph};
use ratatui::Frame;

use crate::components::clip_spans;
use crate::components::pane_frame::band;
use crate::components::schedule_line::right_aligned;
use crate::ids::EpochMs;
use crate::keys::Action;
use crate::layout::frame::split_body;
use crate::layout::frame::state_bands;
use crate::layout::pane::{inset, RULED_FROM_ROWS};
use crate::model::{parse_utc, StandingGrant};
use crate::state::permissions::{
    commands, is_active, is_pass, waiting_there, PermissionsPage, TakenBack,
};
use crate::state::{bot_name, State};
use crate::style::look::{Look, Surface, Tier};
use crate::style::sheet::{ARROWS_MOVE, SHEET};
use crate::text::age::short_date;
use crate::text::shown::{self, Args, Role};
use crate::text::{count, printable};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

const TITLE: &str = "Permissions";
const WHAT_IT_DOES: &str =
    "A permission skips a question. It does not check what the bot then does.";
const NONE: &str = "None. A question offers one when it can be skipped safely.";
const READING: &str = "Reading the permissions.";
const NOT_READ: &str = "The permissions could not be read. Nothing here is proof that none stands.";
const PLACE_NOTE: &str = "You do not see the text first.";
const PASS_NOTE: &str = "Pay, send, merge, deploy, secrets and questions without a yes still ask.";

/// The cells in front of a name, where the mark of the picked row stands.
const MARK_CELLS: usize = 2;

/// The cells in front of the rows under a name.
const UNDER_CELLS: usize = 4;

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────
/// What the footer names while one of the two pages is open.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PageKeys {
    /// The chip.
    pub chip: &'static str,
    /// The keys in their long words with what each one does, the one that is needed most first.
    pub keys: Vec<(&'static str, Action)>,
}

/// One drawn row with the place of the permission it belongs to.
struct PageRow {
    line: Line<'static>,
    of: Option<usize>,
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The keys of the open page as they stand now, absent while neither page is open. A key that
/// would do nothing is not named.
pub fn page_keys(state: &State) -> Option<PageKeys> {
    if let Some(page) = state.permissions.as_ref() {
        let mut keys = Vec::new();
        if page.asking.is_some() {
            keys.push(("Enter Take back", Action::ConfirmTakeBack));
            keys.push(("Esc Keep", Action::KeepPermission));
        } else {
            let picked = page.picked(state.now);
            if page.taking.is_none() {
                if picked.is_some_and(|grant| is_active(grant, state.now)) {
                    keys.push(("x Take back", Action::AskTakeBack));
                }
                if picked
                    .is_some_and(|grant| grant.last_run_id.is_some() || grant.item_id.is_some())
                {
                    keys.push(("Enter Last use", Action::OpenLastUse));
                }
            }
            if page.listed(state.now).len() > 1 {
                keys.push((ARROWS_MOVE, Action::MoveDown));
            }
            keys.push(("Esc Back", Action::Close));
        }
        return Some(PageKeys {
            chip: "PERMISSIONS",
            keys,
        });
    }
    let page = state.elsewhere.as_ref()?;
    let mut keys = Vec::new();
    if waiting_there(state, page).and_then(commands).is_some() {
        keys.push(("c Copy", Action::CopyCommands));
    }
    keys.push(("Esc Bots", Action::Close));
    Some(PageKeys { chip: "READ", keys })
}

/// The rectangle both pages draw into: the pane beside the bots list, or the window between the
/// header and the footer where the list and the page do not fit side by side.
pub fn page_rect(state: &State) -> Rect {
    let main = split_body(state_bands(state).body, state.column_width()).main;
    let titled = state.title_row();
    if titled && state.column_width() == 0 {
        // No tabs stand over the page here, so it starts right under the frame's rule.
        return Rect {
            height: main.height.saturating_sub(1),
            ..main
        };
    }
    inset(main, titled && main.height > RULED_FROM_ROWS)
}

/// The permission drawn at one screen cell, by its id.
pub fn permission_at(state: &State, column: u16, row: u16) -> Option<String> {
    let area = page_rect(state);
    if !area.contains((column, row).into()) {
        return None;
    }
    let page = state.permissions.as_ref()?;
    // Where a row stands never depends on a color or a mark.
    let look = Look::new(&SHEET, Tier::C16, false, false);
    let laid = lay_out(state, page, area, &look);
    let at = usize::from(row - area.y).checked_sub(1)?;
    let place = laid.shown.get(at)?.of?;
    page.listed(state.now)
        .get(place)
        .map(|grant| grant.grant_id.clone())
}

/// Draws the page of permissions into `area`, whatever stood there before.
pub fn draw(frame: &mut Frame, area: Rect, state: &State, look: &Look) {
    let Some(page) = state.permissions.as_ref() else {
        return;
    };
    frame.render_widget(Clear, area);
    let laid = lay_out(state, page, area, look);
    let mut lines = vec![title(state, page, usize::from(area.width), look)];
    lines.extend(laid.shown.into_iter().map(|row| row.line));
    band(frame, area, &lines, look);
    frame.render_widget(Paragraph::new(lines), area);
    let height = u16::try_from(laid.foot.len()).unwrap_or(u16::MAX);
    if height > 0 {
        let foot = Rect {
            y: area.bottom().saturating_sub(height).max(area.y),
            height: height.min(area.height),
            ..area
        };
        frame.render_widget(Paragraph::new(laid.foot), foot);
    }
}

/// The rows of a frame under the title.
struct Laid {
    shown: Vec<PageRow>,
    foot: Vec<Line<'static>>,
}

/// Lays the rows out so that the picked permission is in view, with its question when the page
/// asks one. Nobody then takes back a permission whose name is off the screen.
fn lay_out(state: &State, page: &PermissionsPage, area: Rect, look: &Look) -> Laid {
    let width = usize::from(area.width);
    let mut rows = rows(state, page, width, look);
    let foot = foot(page, width, look);
    let gap = usize::from(!foot.is_empty());
    let room = usize::from(area.height)
        .saturating_sub(1)
        .saturating_sub(foot.len() + gap);
    if rows.len() <= room {
        return Laid { shown: rows, foot };
    }
    let at = page.listed(state.now).position(page.picked.as_deref());
    let first = rows.iter().position(|row| row.of == Some(at)).unwrap_or(0);
    let end = rows
        .iter()
        .rposition(|row| row.of == Some(at))
        .map_or(0, |last| last + 1);
    // The last row says how much is below, so it holds no row of a page that goes on.
    let kept = match end == rows.len() {
        true => room,
        false => room.saturating_sub(1),
    };
    let mut start = end.saturating_sub(kept);
    if page.asking.is_none() {
        start = start.min(first);
    }
    let mut shown: Vec<PageRow> = rows.drain(start..).collect();
    if shown.len() > room {
        let below = shown.split_off(room.saturating_sub(1));
        let left = below.iter().filter(|row| row.line.width() > 0).count();
        if room > 0 {
            shown.push(PageRow {
                line: Line::styled(
                    format!(
                        "  {} {}",
                        look.glyph(|glyphs| glyphs.arrow_down),
                        count(left, "more line", "more lines")
                    ),
                    look.role(|roles| roles.hint),
                ),
                of: None,
            });
        }
    }
    Laid { shown, foot }
}

/// The title with how many stand, which only a list that was read can say.
fn title(state: &State, page: &PermissionsPage, width: usize, look: &Look) -> Line<'static> {
    let name = Span::styled(TITLE, look.role(|roles| roles.pane_title_focus));
    if page.list.last_ok_at.is_none() || page.list.error.is_some() {
        return Line::from(name);
    }
    let active = page.listed(state.now).active.len();
    let count = Span::styled(
        format!("{active} active"),
        look.role(|roles| roles.row_meta),
    );
    right_aligned(vec![name.clone()], vec![count], width).unwrap_or_else(|| Line::from(name))
}

/// Every row under the title, before any of them is left out.
fn rows(state: &State, page: &PermissionsPage, width: usize, look: &Look) -> Vec<PageRow> {
    let hint = look.role(|roles| roles.hint);
    let plain = look.role(|roles| roles.row);
    let say = |text: &str, style| {
        wrap(text, width)
            .into_iter()
            .map(move |line| loose(Line::styled(line, style)))
    };
    let mut out: Vec<PageRow> = say(WHAT_IT_DOES, hint).collect();
    out.push(loose(Line::default()));
    if page.list.error.is_some() {
        out.extend(say(NOT_READ, look.role(|roles| roles.flag_failed)));
        if page.list.last_ok_at.is_none() {
            return out;
        }
        out.push(loose(Line::default()));
    } else if page.list.last_ok_at.is_none() {
        out.extend(say(READING, hint));
        return out;
    }
    let listed = page.listed(state.now);
    let picked = listed.position(page.picked.as_deref());
    if listed.active.is_empty() {
        // After a read that failed the old list proves nothing about what stands now.
        if page.list.error.is_none() {
            out.extend(say(NONE, plain));
        }
    }
    for (at, grant) in listed.active.iter().enumerate() {
        if at > 0 {
            out.push(loose(Line::default()));
        }
        let lines = active_lines(state, page, grant, at == picked, width, look);
        out.extend(lines.into_iter().map(|line| PageRow { line, of: Some(at) }));
    }
    if !listed.ended.is_empty() {
        if out.last().is_some_and(|row| row.line.width() > 0) {
            out.push(loose(Line::default()));
        }
        out.push(loose(Line::styled(
            "Ended",
            look.role(|roles| roles.group_heading),
        )));
    }
    for (index, grant) in listed.ended.iter().enumerate() {
        let at = listed.active.len() + index;
        let lines = head(
            state,
            grant,
            reason(state, grant),
            false,
            at == picked,
            width,
            look,
        );
        out.extend(lines.into_iter().map(|line| PageRow { line, of: Some(at) }));
    }
    out
}

/// A row that belongs to no permission.
fn loose(line: Line<'static>) -> PageRow {
    PageRow { line, of: None }
}

/// The block of a permission that stands: what it is and until when, what it covers, how often it
/// was used and the question whether to take it back.
fn active_lines(
    state: &State,
    page: &PermissionsPage,
    grant: &StandingGrant,
    picked: bool,
    width: usize,
    look: &Look,
) -> Vec<Line<'static>> {
    let until = match parse_utc(&grant.expires_at) {
        Some(end) => format!("until {}", day(state, end)),
        None => "end not known".to_string(),
    };
    let mut lines = head(state, grant, until, true, picked, width, look);
    let band = look.on(Surface::Selection);
    let look = if picked { &band } else { look };
    let hint = look.role(|roles| roles.hint);
    let room = width.saturating_sub(UNDER_CELLS);
    let under = |text: &str, style| {
        wrap(text, room).into_iter().map(move |line| {
            Line::from(vec![
                Span::raw(" ".repeat(UNDER_CELLS)),
                Span::styled(line, style),
            ])
        })
    };
    if is_pass(grant) {
        lines.extend(under(PASS_NOTE, hint));
    } else if grant.target.is_some() {
        lines.extend(under(PLACE_NOTE, hint));
    } else if let Some(action) = grant.action.as_deref() {
        let mut spans = vec![Span::raw(" ".repeat(UNDER_CELLS))];
        spans.extend(action_row(action, look));
        let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
        lines.push(clip_spans(spans, width, ellipsis));
    }
    if let Some(used) = used(state, grant) {
        lines.extend(under(&used, hint));
    }
    let id = Some(grant.grant_id.as_str());
    let words = look.role(|roles| roles.row);
    if page.taking.as_deref() == id {
        lines.extend(under("Taking it back.", words));
    } else if page.asking.as_deref() == id {
        let bot = printable(&bot_name(state, &grant.bot_id));
        let question = format!("Take this back? {bot} asks again next time.");
        lines.extend(under(&question, words));
    }
    lines
}

/// The first row of a permission with its fact at the right edge, or under it where both do not
/// fit in one row.
fn head(
    state: &State,
    grant: &StandingGrant,
    fact: String,
    active: bool,
    picked: bool,
    width: usize,
    look: &Look,
) -> Vec<Line<'static>> {
    let band = look.on(Surface::Selection);
    let look = if picked { &band } else { look };
    let ink = match active {
        true => look.role(|roles| roles.row),
        false => look.role(|roles| roles.row_meta),
    };
    let name = match picked {
        true => ink.patch(look.role(|roles| roles.row_picked)),
        false => ink,
    };
    let mark = match picked {
        true => format!("{} ", look.glyph(|glyphs| glyphs.focus_mark)),
        false => " ".repeat(MARK_CELLS),
    };
    let separator = look.glyph(|glyphs| glyphs.separator);
    let words = format!(
        "{} {separator} {}",
        printable(&bot_name(state, &grant.bot_id)),
        reach(grant)
    );
    let left = vec![
        Span::styled(mark, look.role(|roles| roles.pane_title_focus)),
        Span::styled(words, name),
    ];
    let right = vec![Span::styled(fact.clone(), ink)];
    if let Some(line) = right_aligned(left.clone(), right, width) {
        return vec![line];
    }
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let mut lines = vec![clip_spans(left, width, ellipsis)];
    lines.extend(
        wrap(&fact, width.saturating_sub(UNDER_CELLS))
            .into_iter()
            .map(|line| {
                Line::from(vec![
                    Span::raw(" ".repeat(UNDER_CELLS)),
                    Span::styled(line, ink),
                ])
            }),
    );
    lines
}

/// What a permission covers, in the words of the card that gave it.
fn reach(grant: &StandingGrant) -> String {
    if is_pass(grant) {
        return "every question".to_string();
    }
    if let Some(target) = grant.target.as_ref() {
        let place = plain(&target.value);
        return match grant.kind.as_str() {
            "share" => format!("share with {place}"),
            "send" => format!("send to {place}"),
            "post" => format!("post to {place}"),
            _ => format!("only {place}"),
        };
    }
    match grant.action.is_some() {
        true => "this exact command".to_string(),
        false => "an older permission".to_string(),
    }
}

/// Why a permission ended. A word of the runtime this app does not know is not shown.
fn reason(state: &State, grant: &StandingGrant) -> String {
    let bot = || printable(&bot_name(state, &grant.bot_id));
    match grant.ended_because.as_deref() {
        // The clock ended it since the last read.
        None | Some("expired") => "time was up".to_string(),
        Some("used-up") => match grant.max_uses.or(grant.uses) {
            Some(most) => format!("used {most} times"),
            None => "used up".to_string(),
        },
        Some("taken-back") => "taken back".to_string(),
        Some("bot-changed") => format!("{} changed", bot()),
        Some("other-checkout") => "another checkout".to_string(),
        Some("full-access") => format!("{} has full access", bot()),
        Some("unsafe-state-folder") => format!("{} could change it here", bot()),
        Some(_) => "ended".to_string(),
    }
}

/// How often a permission answered, absent when the runtime does not say.
fn used(state: &State, grant: &StandingGrant) -> Option<String> {
    let uses = grant.uses?;
    if uses == 0 {
        return Some("Not used yet".to_string());
    }
    let mut words = match grant.max_uses {
        Some(most) => format!("Used {uses} of {most} times"),
        None => format!("Used {}", count(uses as usize, "time", "times")),
    };
    if let Some(at) = grant.last_used_at.as_deref().and_then(parse_utc) {
        words.push_str(&format!(", last {}", day(state, at)));
    }
    Some(words)
}

/// The action in one row. What does not draw as itself stands there by name, and a further line
/// or field ends the row on the mark that more follows.
fn action_row(action: &str, look: &Look) -> Vec<Span<'static>> {
    let ink = look.role(|roles| roles.hint);
    let stale = look.role(|roles| roles.flag_stale);
    let value = serde_json::from_str(action).unwrap_or(serde_json::Value::Null);
    let (text, more) = match shown::args(&value) {
        Some(Args::Command { command, rest }) => (command, !rest.is_empty()),
        Some(Args::Plan(steps)) => {
            let more = steps.len() > 1;
            (steps.into_iter().next().unwrap_or_default(), more)
        }
        Some(Args::Details(leaves)) => (
            leaves
                .iter()
                .map(|leaf| format!("{} {}", leaf.name, leaf.value))
                .collect::<Vec<_>>()
                .join(", "),
            false,
        ),
        None => (action.to_string(), false),
    };
    let lines = shown::lines(&text, Role::Code);
    let more = more || lines.len() > 1;
    let mut spans: Vec<Span<'static>> = lines
        .into_iter()
        .next()
        .unwrap_or_default()
        .into_iter()
        .map(|piece| Span::styled(piece.text, if piece.stale { stale } else { ink }))
        .collect();
    if more {
        let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
        spans.push(Span::styled(format!(" {ellipsis}"), ink));
    }
    spans
}

/// What the last permission taken back did.
fn foot(page: &PermissionsPage, width: usize, look: &Look) -> Vec<Line<'static>> {
    let Some(outcome) = page.outcome.as_ref() else {
        return Vec::new();
    };
    let words = look.role(|roles| roles.row);
    let mark = match outcome {
        TakenBack::Failed | TakenBack::Unknown => Span::styled(
            look.glyph(|glyphs| glyphs.failed),
            look.role(|roles| roles.mark_failed),
        ),
        _ => Span::styled(
            look.glyph(|glyphs| glyphs.done),
            look.role(|roles| roles.mark_done),
        ),
    };
    let room = width.saturating_sub(MARK_CELLS);
    outcome
        .lines()
        .iter()
        .flat_map(|line| wrap(line, room))
        .enumerate()
        .map(|(at, line)| {
            let lead = match at {
                0 => vec![mark.clone(), Span::raw(" ")],
                _ => vec![Span::raw(" ".repeat(MARK_CELLS))],
            };
            let mut spans = lead;
            spans.push(Span::styled(line, words));
            Line::from(spans)
        })
        .collect()
}

/// An instant inside a sentence: the clock alone today, else the day in front of it.
fn day(state: &State, at: EpochMs) -> String {
    let words = short_date(state.now, at, state.local_offset);
    if let Some(time) = words.strip_prefix("Tomorrow ") {
        return format!("tomorrow {time}");
    }
    // Seen from the instant itself, now is tomorrow exactly when the instant was yesterday.
    if short_date(at, state.now, state.local_offset).starts_with("Tomorrow ") {
        let time = short_date(at, at, state.local_offset);
        return format!("yesterday {time}");
    }
    words
}

/// A short text from a bot in one row, with each character that would not show drawn by name.
fn plain(text: &str) -> String {
    shown::lines(text, Role::Code)
        .into_iter()
        .map(|pieces| pieces.into_iter().map(|piece| piece.text).collect())
        .collect::<Vec<String>>()
        .join(" ")
}

/// Words of the app in rows of `width` cells.
pub(super) fn wrap(text: &str, width: usize) -> Vec<String> {
    shown::rows(text, Role::Prose, width)
        .into_iter()
        .map(|row| row.pieces.into_iter().map(|piece| piece.text).collect())
        .collect()
}
