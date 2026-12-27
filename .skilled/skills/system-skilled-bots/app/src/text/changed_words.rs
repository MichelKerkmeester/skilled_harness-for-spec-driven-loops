// ───────────────────────────────────────────────────────────────────
// MODULE: Changed Words
// ───────────────────────────────────────────────────────────────────

//! Which words differ between two versions of one line.
//!
//! The rule is Pi's, from `renderIntraLineDiff` in its `diff.ts`, and the limit above which
//! nothing is compared is Pi-Bolt's. `THIRD-PARTY-NOTICES.md` holds both licences.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::ops::Range;

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The most letters of both lines together that are compared.
const MOST_LETTERS: usize = 4_096;

/// The most pairs of words that are compared, since the page may ask for every frame.
const MOST_PAIRS: usize = 100_000;

/// The parts of each line the other one does not hold, as byte ranges that open and end on a
/// character that is not blank. Two changed words in a row are one part with the blank between
/// them. Lines that are too long to compare have none.
pub fn changed_words(old: &str, new: &str) -> (Vec<Range<usize>>, Vec<Range<usize>>) {
    if old.chars().count() + new.chars().count() > MOST_LETTERS {
        return (Vec::new(), Vec::new());
    }
    let (old_words, new_words) = (words(old), words(new));
    let same = |(a, b): &(&Range<usize>, &Range<usize>)| old[(*a).clone()] == new[(*b).clone()];
    let head = old_words.iter().zip(&new_words).take_while(same).count();
    let (old_left, new_left) = (&old_words[head..], &new_words[head..]);
    let tail = old_left.iter().rev().zip(new_left.iter().rev());
    let tail = tail.take_while(same).count();
    let old_left = &old_left[..old_left.len() - tail];
    let new_left = &new_left[..new_left.len() - tail];
    if old_left.len() * new_left.len() > MOST_PAIRS {
        return (Vec::new(), Vec::new());
    }
    let (old_kept, new_kept) = kept(old, old_left, new, new_left);
    (joined(old_left, &old_kept), joined(new_left, &new_kept))
}

/// The words of a line and its signs, each sign on its own. Blanks belong to none.
fn words(line: &str) -> Vec<Range<usize>> {
    let mut words: Vec<Range<usize>> = Vec::new();
    let mut in_word = false;
    for (at, c) in line.char_indices() {
        let end = at + c.len_utf8();
        let letter = c.is_alphanumeric() || c == '_';
        match words.last_mut() {
            Some(word) if letter && in_word => word.end = end,
            _ if c.is_whitespace() => {}
            _ => words.push(at..end),
        }
        in_word = letter;
    }
    words
}

/// Which words of each line stand in the longest run of words both lines share in order.
fn kept(
    old: &str,
    old_words: &[Range<usize>],
    new: &str,
    new_words: &[Range<usize>],
) -> (Vec<bool>, Vec<bool>) {
    let columns = new_words.len() + 1;
    let same = |a: usize, b: usize| old[old_words[a].clone()] == new[new_words[b].clone()];
    // How long that run is from word `a` of the old line and word `b` of the new one on.
    let mut length = vec![0_u16; (old_words.len() + 1) * columns];
    for a in (0..old_words.len()).rev() {
        for b in (0..new_words.len()).rev() {
            length[a * columns + b] = match same(a, b) {
                true => length[(a + 1) * columns + b + 1] + 1,
                false => length[(a + 1) * columns + b].max(length[a * columns + b + 1]),
            };
        }
    }
    let mut old_kept = vec![false; old_words.len()];
    let mut new_kept = vec![false; new_words.len()];
    let (mut a, mut b) = (0, 0);
    while a < old_words.len() && b < new_words.len() {
        if same(a, b) {
            (old_kept[a], new_kept[b]) = (true, true);
            (a, b) = (a + 1, b + 1);
        } else if length[(a + 1) * columns + b] >= length[a * columns + b + 1] {
            a += 1;
        } else {
            b += 1;
        }
    }
    (old_kept, new_kept)
}

/// The words that were not kept, neighbours as one part.
fn joined(words: &[Range<usize>], kept: &[bool]) -> Vec<Range<usize>> {
    let mut parts: Vec<Range<usize>> = Vec::new();
    let mut open = false;
    for (word, kept) in words.iter().zip(kept) {
        match parts.last_mut() {
            _ if *kept => {}
            Some(part) if open => part.end = word.end,
            _ => parts.push(word.clone()),
        }
        open = !kept;
    }
    parts
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    /// Each line with its changed parts in brackets.
    fn marked(old: &str, new: &str) -> [String; 2] {
        let (old_parts, new_parts) = changed_words(old, new);
        [(old, old_parts), (new, new_parts)].map(|(line, parts)| {
            let mut text = line.to_string();
            for part in parts.into_iter().rev() {
                text.insert(part.end, ']');
                text.insert(part.start, '[');
            }
            text
        })
    }

    /// Only what differs is marked: a word in the middle, an added one, a sign, words in a row and
    /// words of any alphabet, and never the indent.
    #[test]
    fn changed_words_mark_only_what_differs() {
        for (old, new, want) in [
            (
                "  const retries = 0;",
                "  const attempts = 0;",
                ["  const [retries] = 0;", "  const [attempts] = 0;"],
            ),
            ("call(a)", "call(a, b)", ["call(a)", "call(a[, b])"]),
            (
                "one two three",
                "one 2 3 three",
                ["one [two] three", "one [2 3] three"],
            ),
            ("a_b c", "a_c c", ["[a_b] c", "[a_c] c"]),
            ("a x b y c", "a b c", ["a [x] b [y] c", "a b c"]),
            ("naïve 宽 x", "naïve 字 x", ["naïve [宽] x", "naïve [字] x"]),
            ("    deep", "deep", ["    deep", "deep"]),
            ("same", "same", ["same", "same"]),
            ("", "new line", ["", "[new line]"]),
        ] {
            assert_eq!(marked(old, new), want.map(str::to_string), "{old:?}");
        }
    }

    /// Up to the limit two lines are compared, and one letter above it nothing is marked.
    #[test]
    fn changed_words_leave_a_very_long_line_alone() {
        let old = format!("{}b", " ".repeat(MOST_LETTERS / 2 - 1));
        let new = old.replace('b', "c");
        assert_eq!(changed_words(&old, &new).0.len(), 1);
        let new = format!("{new} ");
        assert_eq!(changed_words(&old, &new), (Vec::new(), Vec::new()));
    }

    /// Two lines of many unlike words cost too much to compare for every frame, and so have no
    /// mark. The words both lines open and end on count for nothing.
    #[test]
    fn changed_words_leave_too_many_words_alone() {
        let line =
            |word: &str, times: usize| format!("{}{}end", "same ".repeat(100), word.repeat(times));
        let most = MOST_PAIRS.isqrt();
        let parts = changed_words(&line("a ", most), &line("b ", most));
        assert_eq!((parts.0.len(), parts.1.len()), (1, 1));
        let parts = changed_words(&line("a ", most + 1), &line("b ", most + 1));
        assert_eq!(parts, (Vec::new(), Vec::new()));
    }
}
