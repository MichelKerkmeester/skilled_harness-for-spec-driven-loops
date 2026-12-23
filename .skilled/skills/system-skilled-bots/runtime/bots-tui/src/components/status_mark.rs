// ───────────────────────────────────────────────────────────────────
// MODULE: Status Mark
// ───────────────────────────────────────────────────────────────────

//! The marker glyph a run state draws and the style it draws in.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::style::Style;
use ratatui::text::Span;

use crate::model::RunState;
use crate::state::RunStanding;
use crate::style::look::Look;

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The one place a row state becomes a character.
pub fn marker(state: &RunState, look: &Look) -> &'static str {
    look.glyph(|glyphs| match state {
        RunState::Working => glyphs.working,
        RunState::Done => glyphs.done,
        RunState::Failed => glyphs.failed,
        RunState::NeedsYou => glyphs.needs_you,
        RunState::Stopped => glyphs.stopped,
        RunState::Scheduled => glyphs.scheduled,
        RunState::Recurring => glyphs.recurring,
        RunState::Unknown(_) => glyphs.unknown,
    })
}

/// The style a row state draws in, the mark role the sheet names for it.
pub fn state_color(look: &Look, state: &RunState) -> Style {
    match state {
        RunState::NeedsYou => look.role(|roles| roles.mark_needs_you),
        RunState::Working => look.role(|roles| roles.mark_working),
        RunState::Scheduled => look.role(|roles| roles.mark_scheduled),
        RunState::Done => look.role(|roles| roles.mark_done),
        RunState::Stopped => look.role(|roles| roles.mark_stopped),
        RunState::Failed => look.role(|roles| roles.mark_failed),
        RunState::Recurring => look.role(|roles| roles.mark_recurring),
        RunState::Unknown(_) => look.role(|roles| roles.mark_unknown),
    }
}

/// The mark of a run. A question that waits no more is quiet, since orange asks for an answer.
pub fn standing_mark(standing: &RunStanding, look: &Look) -> Span<'static> {
    let ink = match standing.settled {
        true => look.role(|roles| roles.hint),
        false => state_color(look, &standing.state),
    };
    Span::styled(marker(&standing.state, look), ink)
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;

    /// Every row state the screen can draw, so a sweep covers the whole table.
    fn every_state() -> [RunState; 8] {
        [
            RunState::NeedsYou,
            RunState::Working,
            RunState::Scheduled,
            RunState::Done,
            RunState::Stopped,
            RunState::Failed,
            RunState::Recurring,
            RunState::Unknown("some-new-state".to_string()),
        ]
    }

    /// The Unicode look and the ASCII look, so one case reads both glyph columns.
    fn looks() -> [Look; 2] {
        [
            Look::new(&SHEET, Tier::C16, false, false),
            Look::new(&SHEET, Tier::C16, false, true),
        ]
    }

    /// Each state draws exactly one glyph, and the pair is the one the sheet names.
    #[test]
    fn marker_draws_one_glyph_per_state() {
        let [unicode, ascii] = looks();
        for state in every_state() {
            assert_eq!(marker(&state, &unicode).chars().count(), 1);
            assert_eq!(marker(&state, &ascii).chars().count(), 1);
            assert!(marker(&state, &ascii).is_ascii());
        }
        assert_eq!(marker(&RunState::Working, &unicode), "\u{25d0}");
        assert_eq!(marker(&RunState::Working, &ascii), "*");
        assert_eq!(marker(&RunState::Done, &unicode), "\u{2713}");
        assert_eq!(marker(&RunState::Done, &ascii), "+");
        assert_eq!(marker(&RunState::Failed, &unicode), "\u{d7}");
        assert_eq!(marker(&RunState::Failed, &ascii), "x");
        assert_eq!(marker(&RunState::NeedsYou, &unicode), "?");
        assert_eq!(marker(&RunState::NeedsYou, &ascii), "!");
        assert_eq!(marker(&RunState::Stopped, &unicode), "\u{2298}");
        assert_eq!(marker(&RunState::Stopped, &ascii), "-");
        assert_eq!(marker(&RunState::Scheduled, &unicode), "\u{25cc}");
        assert_eq!(marker(&RunState::Scheduled, &ascii), "o");
        assert_eq!(marker(&RunState::Recurring, &unicode), "\u{21bb}");
        assert_eq!(marker(&RunState::Recurring, &ascii), "r");
        assert_eq!(
            marker(&RunState::Unknown("some-new-state".to_string()), &unicode),
            "\u{25c7}"
        );
        assert_eq!(
            marker(&RunState::Unknown("some-new-state".to_string()), &ascii),
            "?"
        );
    }
}
