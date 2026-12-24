// ───────────────────────────────────────────────────────────────────
// MODULE: Working Line
// ───────────────────────────────────────────────────────────────────

//! The row of the run behind a message that is out: the row of any run, with a mark that moves.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::{Line, Span};
use unicode_width::UnicodeWidthStr;

use crate::components::sidebar::step_words;
use crate::components::status_mark::state_color;
use crate::components::timeline_event::{standing_line, stop_line, StandingLine};
use crate::layout::chat::{page_form, sent_run_works, PageForm};
use crate::model::{parse_utc, RunState};
use crate::state::{
    run_length, run_standing, step_count, working_row, working_run, RunStanding, State,
};
use crate::style::look::Look;
use crate::text::age::short_date;
use crate::text::{clip, printable};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The row of the run a message from this window started. It reads as the row of any run at work:
/// when it began, how long it works, how many steps it took and the key that shows them. While the
/// runtime reports the step the run is on, the words name it in the words the bots list uses, with
/// how long the run has worked beside the name.
///
/// The mark steps through the spinner frames on the screen's clock, so a reader sees that the bot
/// still works. Until the page names the run, the time counts from the send and no key stands
/// there. Once the operator stopped it the row says `stopping`.
pub fn line(state: &State, look: &Look, width: usize) -> Line<'static> {
    let run = working_run(state).filter(|_| sent_run_works(state));
    let sent = state.chat_view.sending_to_chosen();
    let began = run
        .and_then(|run| parse_utc(&run.at))
        .or_else(|| sent.map(|sent| sent.started_at))
        .unwrap_or(state.now);
    let clock = short_date(began, began, state.local_offset);
    if let Some(line) = stop_line(state, look, &clock, width) {
        return line;
    }
    let mut standing = match run {
        Some(run) => run_standing(state, run),
        None => {
            let ms = u64::try_from(state.now.saturating_sub(began)).unwrap_or(0);
            let took = run_length(ms);
            RunStanding {
                state: RunState::Working,
                words: format!("working {took}"),
                took: Some(took),
                reason: None,
                settled: false,
            }
        }
    };
    let held = run.is_some_and(|run| run.run_id == state.steps.run_id);
    let mark = Span::styled(
        look.spinner(state.now),
        state_color(look, &RunState::Working),
    );
    // The name of the work stands in the words while the runtime reports a step, with the run's
    // elapsed time after it, and is cut at its end so the clock, the time and the key stay
    // whole; without a reported step the words stay as they are.
    if let Some(name) = reported_step_words(state) {
        let separator = look.glyph(|glyphs| glyphs.separator);
        let suffix = standing
            .took
            .as_deref()
            .map(|took| format!(" {separator} {took}"));
        let room = name_room(
            state,
            &clock,
            &mark,
            run.is_some(),
            suffix.as_deref(),
            width,
        );
        let name = clip(&name, room, look.glyph(|glyphs| glyphs.ellipsis));
        standing.words = match suffix {
            Some(suffix) => format!("{name}{suffix}"),
            None => name,
        };
    }
    if state.chat_view.stopping {
        standing.words = "stopping".to_string();
    }
    standing_line(
        state,
        look,
        StandingLine {
            clock,
            mark,
            standing,
            steps: if held { step_count(&state.steps) } else { 0 },
            key: run.is_some(),
        },
        width,
    )
}

/// The step the runtime reports for the shown bot's working run, in the words the bots list
/// uses, absent while the runtime reports no step and while it reports the step as ended. The
/// name comes only from the activity row, never from the steps file or the run's output, and
/// goes through `printable` so no control character reaches the terminal.
fn reported_step_words(state: &State) -> Option<String> {
    let bot = state.chat_view.bot.as_ref()?.0.as_str();
    let step = working_row(state, bot)?.progress.as_ref()?.step.as_ref()?;
    // A step the payload marks as ended is no longer the work in progress, so the row says what
    // it says without a reported step rather than naming a step that already finished.
    if step.running == Some(false) {
        return None;
    }
    Some(printable(&step_words(step)))
}

/// The cells the name of the work may take on the row: the width less what the row keeps whole
/// beside it — the clock, the two spaces, the mark and its space, the elapsed time that follows
/// the name, and the gap and key words `standing_line` draws for the page form — so a long name
/// is cut at its end and the clock, the time and the key stay whole. The step count and the
/// reason give way before the key does.
fn name_room(
    state: &State,
    clock: &str,
    mark: &Span,
    key: bool,
    suffix: Option<&str>,
    width: usize,
) -> usize {
    let fixed = UnicodeWidthStr::width(clock) + 2 + mark.width() + 1;
    let key = match (key, page_form(state) == PageForm::Small) {
        (false, _) => 0,
        (true, true) => 2 + UnicodeWidthStr::width("Ctrl+T"),
        (true, false) => 2 + UnicodeWidthStr::width("Ctrl+T Steps"),
    };
    let time = suffix.map_or(0, UnicodeWidthStr::width);
    width.saturating_sub(fixed + key + time)
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::ids::BotId;
    use crate::model::{
        ActivityGroup, ActivityRow, Message, Role, RunEntry, RunProgress, RunStep, TimelineEntry,
        TimelinePayload, Transcript,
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

    /// The same state at 80 columns with the timeline naming the send's run as working, so the
    /// row keeps its key and its words come from the run.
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

    /// A reported step names the work in the words the bots list uses. A command that fits
    /// stands whole; a long command is cut at its end at 80 columns, and the clock and the key
    /// stay whole.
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
        assert!(drawn.contains("Run npm test"), "{drawn}");
        assert!(!drawn.contains(ellipsis), "{drawn}");

        let state = with_reported_step(
            state_with_run(),
            step("npm run build --workspace packages/storefront --configuration release"),
        );
        let line = line(&state, &look, 80);
        let drawn = words(&line);
        assert!(drawn.starts_with("21:14"), "{drawn}");
        assert!(drawn.contains("Run npm run build --workspace"), "{drawn}");
        assert!(!drawn.contains("configuration release"), "{drawn}");
        assert!(drawn.contains(ellipsis), "{drawn}");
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
        assert!(drawn.contains("Run ls"), "{drawn}");
        assert!(!drawn.contains(['\u{1b}', '\u{202e}']), "{drawn}");
    }

    /// Without a reported step the row says what it says today, byte for byte: an activity read
    /// that names a working row but no step changes nothing.
    #[test]
    fn falls_back_to_working_words_when_no_step_is_reported() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let plain = state_with_run();
        let reported = with_reported_step(plain.clone(), None);
        assert_eq!(
            words(&line(&plain, &look, 80)),
            words(&line(&reported, &look, 80))
        );
        let drawn = words(&line(&reported, &look, 80));
        assert!(drawn.contains("working 2s"), "{drawn}");
    }

    /// A long command is cut at its end at 80 columns and at 60, and the time beside the name
    /// and the key stay whole.
    #[test]
    fn a_long_command_keeps_its_time_and_its_key_whole() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let separator = look.glyph(|glyphs| glyphs.separator);
        let title = "npm run build --workspace packages/storefront --configuration release";
        for cols in [80, 60] {
            let mut state = with_reported_step(state_with_run(), command_step(title, None));
            state.size = Size { cols, rows: 24 };
            let width = usize::from(cols);
            let line = line(&state, &look, width);
            let drawn = words(&line);
            assert!(drawn.contains(&format!("{separator} 2s")), "{drawn}");
            assert!(drawn.contains("Ctrl+T"), "{drawn}");
            assert!(line.width() <= width, "{drawn}");
        }
    }

    /// The time beside a reported step is the run's own elapsed time, so two draws a second
    /// apart differ in it.
    #[test]
    fn the_time_beside_a_reported_step_moves_each_second() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let separator = look.glyph(|glyphs| glyphs.separator);
        let state = with_reported_step(state_with_run(), command_step("npm test", None));
        let first = words(&line(&state, &look, 80));
        let mut later = state.clone();
        later.now += 1_000;
        let second = words(&line(&later, &look, 80));
        assert!(first.contains(&format!("{separator} 2s")), "{first}");
        assert!(second.contains(&format!("{separator} 3s")), "{second}");
        assert_ne!(first, second, "a second on draws the same row");
    }

    /// A step the runtime reports as ended is not named: the row says what it says without a
    /// reported step, and while a stop runs it still says so.
    #[test]
    fn an_ended_step_is_not_named() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let state = with_reported_step(state_with_run(), command_step("npm test", Some(false)));
        let drawn = words(&line(&state, &look, 80));
        assert!(!drawn.contains("Run npm test"), "{drawn}");
        assert!(drawn.contains("working 2s"), "{drawn}");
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
        assert!(drawn.contains(" stopping"), "{drawn}");
        assert!(!drawn.contains("Run npm test"), "{drawn}");
    }

    /// A message that is out reads as a run at work from the moment it was sent, with a mark that
    /// moves, and names no key before the page knows the run.
    #[test]
    fn the_working_line_reads_as_a_run_at_work() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let line = line(&state(), &look, 80);
        assert_eq!(
            words(&line),
            format!("21:14  {} working 3s", look.spinner(state().now))
        );
        assert_eq!(line.spans[2].style, look.role(|roles| roles.mark_working));
    }

    /// While a stop runs the row says so. While the operator is asked, the question takes the row.
    #[test]
    fn a_stop_takes_the_words_of_the_row() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let mut state = state();
        state.chat_view.stopping = true;
        assert!(words(&line(&state, &look, 80)).ends_with(" stopping"));
        state.chat_view.stopping = false;
        state.timelines.stop_asks = Some("hello".to_string());
        assert_eq!(
            words(&line(&state, &look, 52)),
            "21:14  Stop hello?  Enter Stop  Esc Keep"
        );
        assert_eq!(words(&line(&state, &look, 30)), "21:14  Stop hello?");
        state.timelines.stop_asks = Some("digest".to_string());
        assert!(words(&line(&state, &look, 80)).ends_with("working 3s"));
    }

    /// The mark steps to the next frame a quarter second on, so a still clock and a moving one
    /// draw differently, and it returns to the same frame once the ten frames wrap.
    #[test]
    fn tx_07_the_working_mark_steps_with_the_clock() {
        let look = Look::new(&SHEET, Tier::C256, false, false);
        let state = state();
        let first = line(&state, &look, 80);

        let mut later = state.clone();
        later.now += 250;
        let second = line(&later, &look, 80);
        assert_ne!(
            first.spans[2].content, second.spans[2].content,
            "a quarter second on draws the same frame"
        );

        let mut wrapped = state.clone();
        wrapped.now += 2_500;
        let third = line(&wrapped, &look, 80);
        assert_eq!(
            first.spans[2].content, third.spans[2].content,
            "ten frames on does not return to the first frame"
        );
    }
}
