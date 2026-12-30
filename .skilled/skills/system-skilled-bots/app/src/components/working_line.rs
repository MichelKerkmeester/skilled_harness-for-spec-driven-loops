// ───────────────────────────────────────────────────────────────────
// MODULE: Working Line
// ───────────────────────────────────────────────────────────────────

//! The row of the run at work, docked directly above the input: any working run of the shown
//! bot, not only one a send from this app started, with a star that moves.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::{Line, Span};
use unicode_width::UnicodeWidthStr;

use crate::components::clip_spans;
use crate::components::footer_keys::compact_tokens;
use crate::components::status_mark::state_color;
use crate::components::timeline_event::stop_line;
use crate::layout::chat::working_began;
use crate::model::RunState;
use crate::state::{run_length, step_count, working_row, working_run, State};
use crate::style::look::Look;
use crate::text::age::short_date;
use crate::text::{clip, count, printable};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The fewest cells the name of the work keeps before the facts give way, so a cut name still
/// says what the run does.
const NAME_FLOOR: usize = 8;

/// The cells the lead takes: one blank, the star and one blank.
const LEAD_CELLS: usize = 3;

/// The narrowest row that counts the steps and says what the key does in words. A row of 80 cells
/// keeps the shorter form.
const COUNT_FROM: usize = 81;

/// The row of the run at work above the input. It reads as the row of any run at work of the
/// shown bot: the star moves on the screen's clock, the words name the step the runtime reports
/// or say only that the bot works, and the facts stand in brackets: the time from the run's own
/// start, with the send that is out as the fallback, the tokens out, the steps and the key that
/// shows them, while the page names the run. Once the operator asked to stop the run, the stop
/// question takes the row. Once a stop runs, the row says only that it stops.
pub fn line(state: &State, look: &Look, width: usize) -> Line<'static> {
    let began = working_began(state);
    let clock = short_date(began, began, state.local_offset);
    if let Some(line) = stop_line(state, look, &clock, width) {
        return line;
    }
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let working = state_color(look, &RunState::Working);
    let quiet = look.role(|roles| roles.row_meta);
    // The words of the work. A stop says only that it stops and keeps no time, since the run
    // works no more.
    let stopping = state.chat_view.stopping;
    let name = match stopping {
        true => format!("Stopping{ellipsis}"),
        false => {
            reported_step_words(state, ellipsis).unwrap_or_else(|| format!("Working{ellipsis}"))
        }
    };
    let brackets = match stopping {
        true => Vec::new(),
        false => bracket_forms(state, look, began, width),
    };
    // The name is cut at its end so the facts stay whole. The form that counts the steps draws
    // only beside a whole name, and the last form always cuts the name to fit.
    let name_width = UnicodeWidthStr::width(name.as_str());
    let mut fitted = name.clone();
    let mut bracket = String::new();
    for (index, (form, whole)) in brackets.iter().enumerate() {
        let room = width.saturating_sub(LEAD_CELLS + UnicodeWidthStr::width(form.as_str()));
        let last = index + 1 == brackets.len();
        if name_width <= room || (!whole && room >= NAME_FLOOR) || last {
            if name_width > room {
                fitted = clip(&name, room, ellipsis);
            }
            bracket.clone_from(form);
            break;
        }
    }
    let spans = vec![
        Span::styled(format!(" {} ", look.star_spinner(state.now)), working),
        Span::styled(fitted, working),
        Span::styled(bracket, quiet),
    ];
    clip_spans(spans, width, ellipsis)
}

/// The bracketed facts of the row, the fullest first, each with whether it draws only beside a
/// whole name. A narrow row drops the count of steps, then the tokens, then the key's word.
fn bracket_forms(state: &State, look: &Look, began: i64, width: usize) -> Vec<(String, bool)> {
    let separator = look.glyph(|glyphs| glyphs.separator);
    let ms = u64::try_from(state.now.saturating_sub(began)).unwrap_or(0);
    let time = run_length(ms);
    let steps = &state.steps;
    // The steps held say something of this row only while they are the working run's.
    let run = working_run(state);
    let held =
        run.is_some_and(|run| run.run_id == steps.run_id) && steps.bot == state.chat_view.bot;
    let tokens = steps.usage().tokens_out.filter(|_| held).map(|tokens| {
        let down = look.glyph(|glyphs| glyphs.arrow_down);
        let noun = if tokens == 1 { "token" } else { "tokens" };
        format!("{down} {} {noun}", compact_tokens(tokens))
    });
    let counted = Some(step_count(steps))
        .filter(|steps| held && *steps > 0)
        .map(|steps| count(steps, "step", "steps"));
    let form = |facts: &[Option<&str>]| {
        let facts: Vec<&str> = facts.iter().copied().flatten().collect();
        format!(" ({})", facts.join(&format!(" {separator} ")))
    };
    let time = Some(time.as_str());
    let tokens = tokens.as_deref();
    // The key stands while the page names the run.
    if run.is_none() {
        return vec![(form(&[time, tokens]), false), (form(&[time]), false)];
    }
    let mut forms = Vec::new();
    if width >= COUNT_FROM {
        // "them" are the steps, so the long words stand only beside their count.
        let key = Some(match counted {
            Some(_) => "Ctrl+T shows them",
            None => "Ctrl+T steps",
        });
        forms.push((form(&[time, tokens, counted.as_deref(), key]), true));
    }
    forms.push((form(&[time, tokens, Some("Ctrl+T steps")]), false));
    forms.push((form(&[time, Some("Ctrl+T")]), false));
    forms.push((form(&[time]), false));
    forms
}

/// The step the runtime reports for the shown bot's working run, in the words this row uses:
/// the verb its kind asks for before its title, with the row's ellipsis after it. Absent while
/// the runtime reports no step, reports the step as ended, or names a kind this row has no verb
/// for. The name comes only from the activity row, never from the steps file or the run's
/// output, and goes through `printable` so no control character reaches the terminal.
fn reported_step_words(state: &State, ellipsis: &str) -> Option<String> {
    let bot = state.chat_view.bot.as_ref()?.0.as_str();
    let step = working_row(state, bot)?.progress.as_ref()?.step.as_ref()?;
    // A step the payload marks as ended is no longer the work in progress, so the row says what
    // it says without a reported step rather than naming a step that already finished.
    if step.running == Some(false) {
        return None;
    }
    let doing = match step.kind.as_str() {
        "command" => "Running",
        "read" => "Reading",
        "edit" => "Editing",
        "search" => "Searching",
        _ => return None,
    };
    let title = printable(step.title.trim());
    if title.is_empty() {
        return None;
    }
    Some(format!("{doing} {title}{ellipsis}"))
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::ids::BotId;
    use crate::model::{
        parse_utc, ActivityGroup, ActivityRow, Message, Role, RunEntry, RunProgress, RunStep,
        TimelineEntry, TimelinePayload, Transcript,
    };
    use crate::state::{ChatSending, Remote, Shown, Size};
    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;

    /// The fixture instant.
    const NOW: &str = "2026-11-25T21:14:04.000Z";

    /// The words of a line, every span joined.
    fn words(line: &Line<'static>) -> String {
        line.spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect()
    }

    /// A chat state whose send to the hello bot has been out for three seconds.
    fn state() -> State {
        let now = parse_utc(NOW).expect("the fixture instant parses");
        let mut state = State {
            now,
            ..State::default()
        };
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.chat_view.sending = Some(ChatSending {
            bot: BotId("hello".to_string()),
            text: "is the release ready?".to_string(),
            removed: 0,
            started_at: now - 3_000,
        });
        state.chat = Remote {
            rows: Transcript {
                messages: vec![Message {
                    role: Role::Human,
                    bot_id: "hello".to_string(),
                    text: "is the release ready?".to_string(),
                    at: NOW.to_string(),
                    by: "ada".to_string(),
                    ..Message::default()
                }],
                ..Transcript::default()
            },
            ..Remote::default()
        };
        state
    }

    /// The same state at 80 columns with the timeline naming a run of the bot as working, so
    /// the row keeps its key and counts its time from the run's own start.
    fn state_with_run() -> State {
        let mut state = state();
        state.size = Size { cols: 80, rows: 24 };
        state.timelines.by_bot.insert(
            "hello".to_string(),
            Shown {
                payload: Some(TimelinePayload {
                    bot_id: "hello".to_string(),
                    entries: vec![TimelineEntry::Run(RunEntry {
                        at: "2026-11-25T21:14:02.000Z".to_string(),
                        run_id: Some("r1".to_string()),
                        state: "working".to_string(),
                        ..RunEntry::default()
                    })],
                    ..TimelinePayload::default()
                }),
                error: None,
            },
        );
        state
    }

    /// A run at work that no send from this app started: the send is gone and the timeline
    /// still names the run as working.
    fn state_with_un_sent_run() -> State {
        let mut state = state_with_run();
        state.chat_view.sending = None;
        state
    }

    /// The same state with a fresh activity read whose working row reports the step a case
    /// gives, or no step while it gives none.
    fn with_reported_step(mut state: State, step: Option<RunStep>) -> State {
        state.activity = Remote {
            rows: vec![ActivityGroup {
                id: "working".to_string(),
                title: "Working".to_string(),
                rows: vec![ActivityRow {
                    bot_id: "hello".to_string(),
                    state: RunState::Working,
                    at: "2026-11-25T21:14:02.000Z".to_string(),
                    progress: Some(RunProgress {
                        step,
                        ..RunProgress::default()
                    }),
                    ..ActivityRow::default()
                }],
            }],
            last_ok_at: Some(state.now),
            ..Remote::default()
        };
        state
    }

    /// A reported command step with the title and the running flag a case gives.
    fn command_step(title: &str, running: Option<bool>) -> Option<RunStep> {
        Some(RunStep {
            kind: "command".to_string(),
            title: title.to_string(),
            since: "2026-11-25T21:14:02.000Z".to_string(),
            running,
        })
    }

    /// A send that went out while the page still names the run before it counts from its own start,
    /// and from the start of its own run once the page names that one.
    #[test]
    fn a_new_send_does_not_count_the_run_before_it() {
        let mut state = state_with_run();
        let run = working_began(&state);
        let sent = state.chat_view.sending.as_mut().expect("a send is out");
        sent.started_at = run + 1_000;
        assert_eq!(working_began(&state), run + 1_000, "the run before it");
        let sent = state.chat_view.sending.as_mut().expect("a send is out");
        sent.started_at = run - 1_000;
        assert_eq!(working_began(&state), run, "its own run");
    }

    /// A run at work that no send from this app started still gets the row above the input: the
    /// line stands, counts its time from the run's own start and keeps its key, and no clock
    /// stands in front of the star.
    #[test]
    fn a_run_nobody_sent_from_here_has_its_line() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
        let state = state_with_un_sent_run();
        assert!(crate::layout::chat::working_line_stands(&state));
        let drawn = words(&line(&state, &look, 80));
        assert!(
            drawn.starts_with(&format!(" {} ", look.star_spinner(state.now))),
            "{drawn}"
        );
        assert!(
            drawn.contains(&format!("Working{ellipsis} (2s · ")),
            "{drawn}"
        );
        assert!(drawn.contains("Ctrl+T"), "{drawn}");
    }

    /// The line names the command the runtime reports, with its time in brackets beside the
    /// name, counted from the run's own start.
    #[test]
    fn the_line_names_the_command_and_its_time() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
        let state = with_reported_step(state_with_run(), command_step("npm test", None));
        let drawn = words(&line(&state, &look, 80));
        assert!(
            drawn.contains(&format!("Running npm test{ellipsis} (2s · ")),
            "{drawn}"
        );
    }

    /// A reported step names the work in the words this row uses. A command that fits stands
    /// whole; a long command is cut at its end at 80 columns, and the time and the key stay
    /// whole.
    #[test]
    fn names_the_step_the_runtime_reports() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
        let step = |title: &str| {
            Some(RunStep {
                kind: "command".to_string(),
                title: title.to_string(),
                since: "2026-11-25T21:14:02.000Z".to_string(),
                running: None,
            })
        };

        let state = with_reported_step(state_with_run(), step("npm test"));
        let drawn = words(&line(&state, &look, 80));
        assert!(
            drawn.contains(&format!("Running npm test{ellipsis}")),
            "{drawn}"
        );

        let state = with_reported_step(
            state_with_run(),
            step("npm run build --workspace packages/storefront --configuration release"),
        );
        let line = line(&state, &look, 80);
        let drawn = words(&line);
        assert!(
            drawn.starts_with(&format!(" {} ", look.star_spinner(state.now))),
            "{drawn}"
        );
        assert!(
            drawn.contains("Running npm run build --workspace"),
            "{drawn}"
        );
        assert!(!drawn.contains("configuration release"), "{drawn}");
        assert!(drawn.contains(ellipsis), "{drawn}");
        assert!(drawn.contains("(2s · "), "{drawn}");
        assert!(drawn.contains("Ctrl+T"), "{drawn}");
        assert!(line.width() <= 80, "{drawn}");
    }

    /// A reported title carries no control character to the terminal: the name goes through
    /// `printable`, so an escape and a bidi override reach the row as question marks.
    #[test]
    fn no_control_character_of_a_reported_title_reaches_the_row() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let state = with_reported_step(
            state_with_run(),
            Some(RunStep {
                kind: "command".to_string(),
                title: "ls\u{1b}[2J\u{202e}x".to_string(),
                since: "2026-11-25T21:14:02.000Z".to_string(),
                running: None,
            }),
        );
        let drawn = words(&line(&state, &look, 80));
        assert!(drawn.contains("Running ls"), "{drawn}");
        assert!(!drawn.contains(['\u{1b}', '\u{202e}']), "{drawn}");
    }

    /// Without a reported step the row says what it says without one, byte for byte: an
    /// activity read that names a working row but no step changes nothing.
    #[test]
    fn falls_back_to_working_words_when_no_step_is_reported() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
        let plain = state_with_run();
        let reported = with_reported_step(plain.clone(), None);
        assert_eq!(
            words(&line(&plain, &look, 80)),
            words(&line(&reported, &look, 80))
        );
        let drawn = words(&line(&reported, &look, 80));
        assert!(
            drawn.contains(&format!("Working{ellipsis} (2s · ")),
            "{drawn}"
        );
    }

    /// A long name is cut at its end at 80 columns and at 60, and the time in brackets and the
    /// key stay whole.
    #[test]
    fn a_long_name_keeps_time_and_key() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let title = "npm run build --workspace packages/storefront --configuration release";
        for cols in [80, 60] {
            let mut state = with_reported_step(state_with_run(), command_step(title, None));
            state.size = Size { cols, rows: 24 };
            let width = usize::from(cols);
            let line = line(&state, &look, width);
            let drawn = words(&line);
            assert!(drawn.contains("(2s · "), "{drawn}");
            assert!(drawn.contains("Ctrl+T"), "{drawn}");
            assert!(!drawn.contains("configuration release"), "{drawn}");
            assert!(line.width() <= width, "{drawn}");
        }
    }

    /// The time beside a reported step is the run's own elapsed time, so two draws a second
    /// apart differ in it.
    #[test]
    fn the_time_beside_a_reported_step_moves_each_second() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let state = with_reported_step(state_with_run(), command_step("npm test", None));
        let first = words(&line(&state, &look, 80));
        let mut later = state.clone();
        later.now += 1_000;
        let second = words(&line(&later, &look, 80));
        assert!(first.contains("(2s · "), "{first}");
        assert!(second.contains("(3s · "), "{second}");
        assert_ne!(first, second, "a second on draws the same row");
    }

    /// A step the runtime reports as ended is not named: the row says what it says without a
    /// reported step, and while a stop runs it still says so.
    #[test]
    fn an_ended_step_is_not_named() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
        let state = with_reported_step(state_with_run(), command_step("npm test", Some(false)));
        let drawn = words(&line(&state, &look, 80));
        assert!(!drawn.contains("Running npm test"), "{drawn}");
        assert!(
            drawn.contains(&format!("Working{ellipsis} (2s · ")),
            "{drawn}"
        );
        assert_eq!(
            drawn,
            words(&line(
                &with_reported_step(state_with_run(), None),
                &look,
                80
            ))
        );
        let mut stopping = state.clone();
        stopping.chat_view.stopping = true;
        let drawn = words(&line(&stopping, &look, 80));
        assert!(drawn.contains(&format!("Stopping{ellipsis}")), "{drawn}");
        assert!(!drawn.contains("Running npm test"), "{drawn}");
    }

    /// A message that is out reads as a run at work from the moment it was sent, with a star
    /// that moves, and names no key before the page knows the run.
    #[test]
    fn the_working_line_reads_as_a_run_at_work() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
        let line = line(&state(), &look, 80);
        assert_eq!(
            words(&line),
            format!(" {} Working{ellipsis} (3s)", look.star_spinner(state().now))
        );
        assert_eq!(line.spans[0].style, look.role(|roles| roles.mark_working));
    }

    /// While a stop runs the row says so. While the operator is asked, the question takes the
    /// row.
    #[test]
    fn a_stop_takes_the_words_of_the_row() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
        let mut state = state();
        state.chat_view.stopping = true;
        assert!(words(&line(&state, &look, 80)).ends_with(&format!("Stopping{ellipsis}")));
        state.chat_view.stopping = false;
        state.timelines.stop_asks = Some("hello".to_string());
        assert_eq!(
            words(&line(&state, &look, 52)),
            "21:14  Stop hello?  Enter Stop  Esc Keep"
        );
        assert_eq!(words(&line(&state, &look, 30)), "21:14  Stop hello?");
        state.timelines.stop_asks = Some("digest".to_string());
        assert!(words(&line(&state, &look, 80)).ends_with(&format!("Working{ellipsis} (3s)")));
    }

    /// The star steps to the next frame a quarter second on, so a still clock and a moving one
    /// draw differently, and it returns to the same frame once the four frames wrap.
    #[test]
    fn tx_07_the_working_mark_steps_with_the_clock() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let state = state();
        let first = line(&state, &look, 80);

        let mut later = state.clone();
        later.now += 250;
        let second = line(&later, &look, 80);
        assert_ne!(
            first.spans[0].content, second.spans[0].content,
            "a quarter second on draws the same frame"
        );

        let mut wrapped = state.clone();
        wrapped.now += 1_000;
        let third = line(&wrapped, &look, 80);
        assert_eq!(
            first.spans[0].content, third.spans[0].content,
            "four frames on does not return to the first frame"
        );
    }
}
