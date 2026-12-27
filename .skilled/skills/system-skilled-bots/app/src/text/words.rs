// ───────────────────────────────────────────────────────────────────
// MODULE: Words
// ───────────────────────────────────────────────────────────────────

//! The one wording for each thing the page says about what it does not show. Every site that
//! draws such a row, or copies such a line, takes its words from here, so one idea is worded in
//! one place however many places draw it.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::model::StepCut;

// ───────────────────────────────────────────────────────────────────
// 2. TYPES AND CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// What stands under the live lines of a command that printed more than they show.
pub const MORE_CAME: &str = "Older output was not kept";

/// The one wording for a run whose work was not kept.
pub const NOT_KEPT: &str = "The work of this run was not kept.";

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The one wording for the rows above a window or a cut, with the count.
///
/// A site that draws an arrow before the words takes the glyph from its own look, so each tier
/// keeps the arrow it draws today. A site that names a key adds it after the words.
pub fn lines_above(n: usize) -> String {
    match n {
        1 => "1 line above".to_string(),
        n => format!("{} lines above", grouped(n)),
    }
}

/// The one wording for the lines folded away under a step, with the count.
pub fn more_lines(n: usize) -> String {
    match n {
        1 => "1 more line".to_string(),
        n => format!("{} more lines", grouped(n)),
    }
}

/// The one wording for the steps the store let go, with the count.
pub fn not_shown(n: usize) -> String {
    match n {
        1 => "1 step not shown".to_string(),
        n => format!("{} steps not shown", grouped(n)),
    }
}

/// The one wording for text that was cut, from the cut a record carries: by the CLI, by output that
/// went on past what was kept, or out of the middle. A cut that took nothing has no words.
pub fn cut_words(cut: &StepCut) -> Option<String> {
    let text = match (cut.lines, cut.chars) {
        _ if cut.by_cli => "The rest was not kept".to_string(),
        _ if cut.more => MORE_CAME.to_string(),
        (0, 0) => return None,
        (0, 1) => "1 character cut here".to_string(),
        (0, chars) => format!("{} characters cut here", grouped(chars)),
        (1, _) => "1 line cut here".to_string(),
        (lines, _) => format!("{} lines cut here", grouped(lines)),
    };
    Some(text)
}

/// A number with a comma between its thousands.
pub fn grouped(number: usize) -> String {
    let digits = number.to_string();
    let mut text = String::new();
    for (at, digit) in digits.chars().enumerate() {
        if at > 0 && (digits.len() - at).is_multiple_of(3) {
            text.push(',');
        }
        text.push(digit);
    }
    text
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    /// Each idea has one wording, in the words the page draws everywhere it draws it.
    #[test]
    fn each_idea_has_one_wording() {
        assert_eq!(lines_above(1), "1 line above");
        assert_eq!(lines_above(19), "19 lines above");
        assert_eq!(lines_above(1_205), "1,205 lines above");
        assert_eq!(more_lines(1), "1 more line");
        assert_eq!(more_lines(25), "25 more lines");
        assert_eq!(more_lines(1_205), "1,205 more lines");
        assert_eq!(not_shown(1), "1 step not shown");
        assert_eq!(not_shown(33), "33 steps not shown");
        assert_eq!(NOT_KEPT, "The work of this run was not kept.");
        assert_eq!(MORE_CAME, "Older output was not kept");
    }

    /// A cut words itself by what took it: the CLI, the middle, more output than was kept, or
    /// nothing at all.
    #[test]
    fn a_cut_words_itself_by_what_took_it() {
        let cut = |lines: usize, chars: usize| StepCut {
            lines,
            chars,
            ..StepCut::default()
        };
        let by_cli = StepCut {
            by_cli: true,
            ..cut(9, 90)
        };
        assert_eq!(cut_words(&by_cli).as_deref(), Some("The rest was not kept"));
        assert_eq!(cut_words(&cut(0, 0)), None);
        assert_eq!(
            cut_words(&cut(0, 1)).as_deref(),
            Some("1 character cut here")
        );
        assert_eq!(
            cut_words(&cut(0, 12)).as_deref(),
            Some("12 characters cut here")
        );
        assert_eq!(cut_words(&cut(1, 90)).as_deref(), Some("1 line cut here"));
        assert_eq!(
            cut_words(&cut(1_204, 98_304)).as_deref(),
            Some("1,204 lines cut here")
        );
        let more = StepCut {
            more: true,
            ..cut(0, 0)
        };
        assert_eq!(cut_words(&more).as_deref(), Some(MORE_CAME));
    }
}
