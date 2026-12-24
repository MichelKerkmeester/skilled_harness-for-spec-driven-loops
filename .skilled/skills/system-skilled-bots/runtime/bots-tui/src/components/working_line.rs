// ───────────────────────────────────────────────────────────────────
// MODULE: Working Line
// ───────────────────────────────────────────────────────────────────

//! The row of the run behind a message that is out: the row of any run, with a mark that moves.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::{Line, Span};

use crate::components::status_mark::state_color;
use crate::components::timeline_event::{standing_line, stop_line, StandingLine};
use crate::layout::chat::sent_run_works;
use crate::model::{parse_utc, RunState};
use crate::state::{run_length, run_standing, step_count, working_run, RunStanding, State};
use crate::style::look::Look;
use crate::text::age::short_date;

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The row of the run a message from this window started. It reads as the row of any run at work:
/// when it began, how long it works, how many steps it took and the key that shows them.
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
    if state.chat_view.stopping {
        standing.words = "stopping".to_string();
    }
    let held = run.is_some_and(|run| run.run_id == state.steps.run_id);
    let mark = Span::styled(
        look.spinner(state.now),
        state_color(look, &RunState::Working),
    );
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

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::ids::BotId;
    use crate::model::{Message, Role, Transcript};
    use crate::state::{ChatSending, Remote};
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
