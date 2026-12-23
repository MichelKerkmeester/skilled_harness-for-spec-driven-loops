// ───────────────────────────────────────────────────────────────────
// MODULE: Key Line Fitting
// ───────────────────────────────────────────────────────────────────

//! The one rule that fits a footer's keys into the width, so no screen shortens or drops a key in
//! its own way. A caller names its keys in their long words and in order of need; what gives way,
//! and in which order, is decided here.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use unicode_width::UnicodeWidthStr;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// From this width two keys stand four cells apart, below it two.
const WIDE_FROM: usize = 40;

/// Below this width a yes or a no is sent in two words.
const TINY_BELOW: usize = 28;

/// The cell left of the chip.
const MARGIN: usize = 1;

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// What one footer row holds after fitting.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Fitted {
    /// The chip that says where the keys act, gone when the first key and `Esc` need its room.
    pub chip: Option<String>,
    /// Each key that stands, as the index the caller gave it and the words it is drawn with.
    pub keys: Vec<(usize, String)>,
    /// The cells between two of them, and between the chip and the first key.
    pub gap: usize,
}

impl Fitted {
    /// The row as plain text, with its left margin.
    pub fn text(&self) -> String {
        let mut parts: Vec<&str> = self.chip.iter().map(String::as_str).collect();
        parts.extend(self.keys.iter().map(|(_, words)| words.as_str()));
        format!(
            "{}{}",
            " ".repeat(MARGIN),
            parts.join(&" ".repeat(self.gap))
        )
    }
}

struct Hint {
    /// Longest first.
    forms: Vec<String>,
    /// The index in `forms` that is drawn now.
    form: usize,
    shown: bool,
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Fit `keys` beside `chip` into `width` cells. The keys come in their long words, the one that is
/// needed most first.
pub fn fit_keys(chip: &str, keys: &[&str], width: usize) -> Fitted {
    let gap = if width < WIDE_FROM { 2 } else { 4 };
    let mut hints: Vec<Hint> = keys
        .iter()
        .map(|key| Hint {
            forms: forms(key, width),
            form: 0,
            shown: true,
        })
        .collect();
    let mut chipped = true;
    let fits = |hints: &[Hint], chipped: bool| {
        let mut cells = MARGIN;
        let mut parts = 0_usize;
        if chipped {
            cells += chip.width();
            parts += 1;
        }
        for hint in hints.iter().filter(|hint| hint.shown) {
            cells += hint.forms[hint.form].width();
            parts += 1;
        }
        cells + gap * parts.saturating_sub(1) <= width
    };

    if !fits(&hints, chipped) {
        // The arrows that only move or scroll are the keys a reader tries without being told.
        for hint in &mut hints {
            let words = hint.forms[0].split_once(' ').map(|(_, words)| words);
            if matches!(words, Some("Move" | "Scroll")) {
                hint.shown = false;
            }
        }
        let units = units(&hints);
        // The first key and `Esc` never go. `Esc` refuses in other tools and only leaves here, so
        // its word matters as much as the key that acts.
        let stays = |at: usize, unit: &[usize], hints: &[Hint]| {
            at == 0 || unit.iter().any(|&i| key_of(&hints[i].forms[0]) == "Esc")
        };
        for (at, unit) in units.iter().enumerate() {
            for &i in unit {
                let keeps_word = stays(at, unit, &hints);
                let shortest = hints[i]
                    .forms
                    .iter()
                    .rposition(|form| !keeps_word || form.contains(' '))
                    .unwrap_or(0);
                hints[i].form = shortest;
            }
        }
        let mut dropped = Vec::new();
        for at in (0..units.len()).rev() {
            if fits(&hints, chipped) {
                break;
            }
            if stays(at, &units[at], &hints) {
                continue;
            }
            units[at].iter().for_each(|&i| hints[i].shown = false);
            dropped.push(at);
        }
        // The chip goes for the first key and `Esc`, and for a refusal: a card that cannot say
        // yes yet must still show how to say no.
        let lost_no = dropped
            .iter()
            .any(|&at| units[at].iter().any(|&i| is_answer(&hints[i].forms[0])));
        if !fits(&hints, chipped) || lost_no {
            chipped = false;
            for &at in dropped.iter().rev() {
                units[at].iter().for_each(|&i| hints[i].shown = true);
                if !fits(&hints, chipped) {
                    units[at].iter().for_each(|&i| hints[i].shown = false);
                    break;
                }
            }
        }
        if fits(&hints, chipped) {
            for i in 0..hints.len() {
                let now = hints[i].form;
                if !hints[i].shown {
                    continue;
                }
                for longer in 0..now {
                    hints[i].form = longer;
                    if fits(&hints, chipped) {
                        break;
                    }
                    hints[i].form = now;
                }
            }
        } else if let Some(hint) = hints
            .iter_mut()
            .skip(1)
            .find(|hint| hint.shown && key_of(&hint.forms[0]) == "Esc")
        {
            // Only here does `Esc` stand without its word: the words of the first key say what is
            // about to be sent and may not be cut instead.
            hint.forms = vec!["Esc".to_string()];
            hint.form = 0;
        }
    }

    Fitted {
        chip: chipped.then(|| chip.to_string()),
        keys: hints
            .iter()
            .enumerate()
            .filter(|(_, hint)| hint.shown)
            .map(|(i, hint)| (i, hint.forms[hint.form].clone()))
            .collect(),
        gap,
    }
}

/// The key that stands in front of a hint's words.
fn key_of(words: &str) -> &str {
    words.split(' ').next().unwrap_or(words)
}

/// A number that answers the card.
fn is_answer(words: &str) -> bool {
    words.ends_with(" Yes") && words.starts_with('1')
        || words.ends_with(" No") && words.starts_with(['2', '3'])
}

/// The shown hints as the units that stay or go together: yes and no by number are one key.
fn units(hints: &[Hint]) -> Vec<Vec<usize>> {
    let mut units: Vec<Vec<usize>> = Vec::new();
    for (i, hint) in hints.iter().enumerate().filter(|(_, hint)| hint.shown) {
        let words = hint.forms[0].as_str();
        match units.last_mut() {
            Some(unit) if words == "3 No" && hints[unit[0]].forms[0] == "1 Yes" => unit.push(i),
            _ => units.push(vec![i]),
        }
    }
    units
}

/// Every way to write one key at this width, longest first.
fn forms(long: &str, width: usize) -> Vec<String> {
    let long = match long {
        "Enter Send Yes" if width < TINY_BELOW => "Enter Yes",
        "Enter Send No" if width < TINY_BELOW => "Enter No",
        "Enter Send Yes again" if width < TINY_BELOW => "Enter Yes",
        "Enter Send No again" if width < TINY_BELOW => "Enter No",
        _ => long,
    };
    let mut forms = vec![long.to_string()];
    let shorter: &[&str] = match long {
        "Ctrl+N Next question" => &["Ctrl+N Next"],
        "Ctrl+O Open all" => &["Ctrl+O Open"],
        "Ctrl+O Fold all" => &["Ctrl+O Fold"],
        "i Show ids" => &["i Ids"],
        "i Run detail" => &["i Detail"],
        "Enter Send your words" => &["Enter Send words"],
        "Enter Read on" => &["Enter Read"],
        "Enter Send Yes again" => &["Enter Yes again"],
        "Enter Send No again" => &["Enter No again"],
        _ => &[],
    };
    forms.extend(shorter.iter().map(|form| form.to_string()));
    if let Some(end) = long.strip_prefix("Enter Send Yes for ") {
        forms.push(format!("Enter Yes for {end}"));
    }
    // A `Ctrl` key is known well enough to stand alone, except where its word is the warning.
    let key = key_of(long);
    if key.starts_with("Ctrl+") && key != long && long != "Ctrl+C Leave" {
        forms.push(key.to_string());
    }
    forms
}

// ───────────────────────────────────────────────────────────────────
// 5. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    /// The widths of the columns in `CASES`.
    const WIDTHS: [usize; 5] = [80, 60, 46, 32, 24];

    type Case = (
        &'static str,
        &'static [&'static str],
        [&'static str; WIDTHS.len()],
    );

    /// Every footer the app has, as its full keys and the row it draws at each width.
    #[rustfmt::skip]
    const CASES: &[Case] = &[
        ("BOTS", &["Enter Open", "↑↓ Move", "Tab Page", "e Edit", "p Pause", "? Help"], [
            " BOTS    Enter Open    ↑↓ Move    Tab Page    e Edit    p Pause    ? Help",
            " BOTS    Enter Open    Tab Page    e Edit    p Pause",
            " BOTS    Enter Open    Tab Page    e Edit",
            " BOTS  Enter Open  Tab Page",
            " BOTS  Enter Open",
        ]),
        ("READ", &["Enter Type", "Esc Bots", "↑↓ Scroll", "/ Commands"], [
            " READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands",
            " READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands",
            " READ    Enter Type    Esc Bots    / Commands",
            " READ  Enter Type  Esc Bots",
            " Enter Type  Esc Bots",
        ]),
        ("WRITE", &["Enter Send", "Esc Read", "Tab Bots", "/ Commands"], [
            " WRITE    Enter Send    Esc Read    Tab Bots    / Commands",
            " WRITE    Enter Send    Esc Read    Tab Bots    / Commands",
            " WRITE    Enter Send    Esc Read    Tab Bots",
            " WRITE  Enter Send  Esc Read",
            " Enter Send  Esc Read",
        ]),
        ("READ", &["Enter Type", "Esc Bots", "Ctrl+C Stop", "↑↓ Scroll", "/ Commands"], [
            " READ    Enter Type    Esc Bots    Ctrl+C Stop    ↑↓ Scroll    / Commands",
            " READ    Enter Type    Esc Bots    Ctrl+C Stop    / Commands",
            " READ    Enter Type    Esc Bots    Ctrl+C Stop",
            " READ  Enter Type  Esc Bots",
            " Enter Type  Esc Bots",
        ]),
        ("WRITE", &["Enter Queue", "Esc Read", "Ctrl+C Stop", "Tab Bots", "/ Commands"], [
            " WRITE    Enter Queue    Esc Read    Ctrl+C Stop    Tab Bots    / Commands",
            " WRITE    Enter Queue    Esc Read    Ctrl+C Stop    Tab Bots",
            " WRITE    Enter Queue    Esc Read    Ctrl+C",
            " WRITE  Enter Queue  Esc Read",
            " Enter Queue  Esc Read",
        ]),
        ("WRITE", &["Enter Answer", "Esc Read", "Tab Bots"], [
            " WRITE    Enter Answer    Esc Read    Tab Bots",
            " WRITE    Enter Answer    Esc Read    Tab Bots",
            " WRITE    Enter Answer    Esc Read    Tab Bots",
            " WRITE  Enter Answer  Esc Read",
            " Enter Answer  Esc Read",
        ]),
        ("MENU", &["Enter Run", "↑↓ Move", "Esc Back"], [
            " MENU    Enter Run    ↑↓ Move    Esc Back",
            " MENU    Enter Run    ↑↓ Move    Esc Back",
            " MENU    Enter Run    ↑↓ Move    Esc Back",
            " MENU  Enter Run  Esc Back",
            " Enter Run  Esc Back",
        ]),
        ("MENU", &["Enter Yes", "Esc Back"], [
            " MENU    Enter Yes    Esc Back",
            " MENU    Enter Yes    Esc Back",
            " MENU    Enter Yes    Esc Back",
            " MENU  Enter Yes  Esc Back",
            " Enter Yes  Esc Back",
        ]),
        ("HEALTH", &["↑↓ Scroll", "i Show ids", "Esc Back"], [
            " HEALTH    ↑↓ Scroll    i Show ids    Esc Back",
            " HEALTH    ↑↓ Scroll    i Show ids    Esc Back",
            " HEALTH    ↑↓ Scroll    i Show ids    Esc Back",
            " HEALTH  i Show ids  Esc Back",
            " HEALTH  i Ids  Esc Back",
        ]),
        ("SETTINGS", &["↑↓ Scroll", "Esc Back"], [
            " SETTINGS    ↑↓ Scroll    Esc Back",
            " SETTINGS    ↑↓ Scroll    Esc Back",
            " SETTINGS    ↑↓ Scroll    Esc Back",
            " SETTINGS  ↑↓ Scroll  Esc Back",
            " SETTINGS  Esc Back",
        ]),
        ("RUN", &["Esc Back", "Ctrl+T Steps", "↑↓ Scroll", "a Ask why"], [
            " RUN    Esc Back    Ctrl+T Steps    ↑↓ Scroll    a Ask why",
            " RUN    Esc Back    Ctrl+T Steps    ↑↓ Scroll    a Ask why",
            " RUN    Esc Back    Ctrl+T Steps    a Ask why",
            " RUN  Esc Back  Ctrl+T Steps",
            " RUN  Esc Back  Ctrl+T",
        ]),
        ("HELP", &["↑↓ Scroll", "Esc Back"], [
            " HELP    ↑↓ Scroll    Esc Back",
            " HELP    ↑↓ Scroll    Esc Back",
            " HELP    ↑↓ Scroll    Esc Back",
            " HELP  ↑↓ Scroll  Esc Back",
            " HELP  Esc Back",
        ]),
        ("READ", &["c Copy", "Esc Bots"], [
            " READ    c Copy    Esc Bots",
            " READ    c Copy    Esc Bots",
            " READ    c Copy    Esc Bots",
            " READ  c Copy  Esc Bots",
            " READ  c Copy  Esc Bots",
        ]),
        ("WRITE", &["Enter Stop", "Esc Keep", "Ctrl+C Leave"], [
            " WRITE    Enter Stop    Esc Keep    Ctrl+C Leave",
            " WRITE    Enter Stop    Esc Keep    Ctrl+C Leave",
            " WRITE    Enter Stop    Esc Keep",
            " WRITE  Enter Stop  Esc Keep",
            " Enter Stop  Esc Keep",
        ]),
        ("LIVE", &["Enter Stop", "Esc Keep", "Ctrl+C Leave"], [
            " LIVE    Enter Stop    Esc Keep    Ctrl+C Leave",
            " LIVE    Enter Stop    Esc Keep    Ctrl+C Leave",
            " LIVE    Enter Stop    Esc Keep",
            " LIVE  Enter Stop  Esc Keep",
            " Enter Stop  Esc Keep",
        ]),
        ("PERMISSIONS", &["x Take back", "Enter Last use", "↑↓ Move", "Esc Back"], [
            " PERMISSIONS    x Take back    Enter Last use    ↑↓ Move    Esc Back",
            " PERMISSIONS    x Take back    Enter Last use    Esc Back",
            " PERMISSIONS    x Take back    Esc Back",
            " x Take back  Esc Back",
            " x Take back  Esc Back",
        ]),
        ("PERMISSIONS", &["Enter Take back", "Esc Keep"], [
            " PERMISSIONS    Enter Take back    Esc Keep",
            " PERMISSIONS    Enter Take back    Esc Keep",
            " PERMISSIONS    Enter Take back    Esc Keep",
            " Enter Take back  Esc Keep",
            " Enter Take back  Esc",
        ]),
        ("LIVE", &["Enter Open", "↑↓ Move", "Esc Back", "Ctrl+C Stop", "Ctrl+O Open all"], [
            " LIVE    Enter Open    ↑↓ Move    Esc Back    Ctrl+C Stop    Ctrl+O Open all",
            " LIVE    Enter Open    Esc Back    Ctrl+C Stop    Ctrl+O",
            " LIVE    Enter Open    Esc Back    Ctrl+C Stop",
            " LIVE  Enter Open  Esc Back",
            " Enter Open  Esc Back",
        ]),
        ("LIVE", &["Enter Fold", "↑↓ Move", "Esc Back", "Ctrl+C Stop", "Ctrl+O Fold all"], [
            " LIVE    Enter Fold    ↑↓ Move    Esc Back    Ctrl+C Stop    Ctrl+O Fold all",
            " LIVE    Enter Fold    Esc Back    Ctrl+C Stop    Ctrl+O",
            " LIVE    Enter Fold    Esc Back    Ctrl+C Stop",
            " LIVE  Enter Fold  Esc Back",
            " Enter Fold  Esc Back",
        ]),
        ("STEPS", &["Enter Open", "↑↓ Move", "Ctrl+O Open all", "i Run detail", "Esc Back"], [
            " STEPS    Enter Open    ↑↓ Move    Ctrl+O Open all    i Run detail    Esc Back",
            " STEPS    Enter Open    Ctrl+O Open    i Detail    Esc Back",
            " STEPS    Enter Open    Ctrl+O    Esc Back",
            " STEPS  Enter Open  Esc Back",
            " Enter Open  Esc Back",
        ]),
        ("STEPS", &["i Run detail", "Esc Back"], [
            " STEPS    i Run detail    Esc Back",
            " STEPS    i Run detail    Esc Back",
            " STEPS    i Run detail    Esc Back",
            " STEPS  i Run detail  Esc Back",
            " i Run detail  Esc Back",
        ]),
        ("STEPS", &["Ctrl+N Answer", "Enter Open", "↑↓ Move", "Esc Back"], [
            " STEPS    Ctrl+N Answer    Enter Open    ↑↓ Move    Esc Back",
            " STEPS    Ctrl+N Answer    Enter Open    ↑↓ Move    Esc Back",
            " STEPS    Ctrl+N Answer    Esc Back",
            " STEPS  Ctrl+N Answer  Esc Back",
            " Ctrl+N Answer  Esc Back",
        ]),
        ("ANSWER", &["↑↓ Choose", "Esc Later", "Ctrl+T Steps", "Tab Bots"], [
            " ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps    Tab Bots",
            " ANSWER    ↑↓ Choose    Esc Later    Ctrl+T    Tab Bots",
            " ANSWER    ↑↓ Choose    Esc Later    Ctrl+T",
            " ANSWER  ↑↓ Choose  Esc Later",
            " ↑↓ Choose  Esc Later",
        ]),
        ("ANSWER", &["↑↓ Choose", "Ctrl+O Open all", "Esc Later", "Tab Bots"], [
            " ANSWER    ↑↓ Choose    Ctrl+O Open all    Esc Later    Tab Bots",
            " ANSWER    ↑↓ Choose    Ctrl+O Open    Esc Later    Tab Bots",
            " ANSWER    ↑↓ Choose    Ctrl+O    Esc Later",
            " ANSWER  ↑↓ Choose  Esc Later",
            " ↑↓ Choose  Esc Later",
        ]),
        ("ANSWER", &["↑↓ Choose", "Esc Later", "Tab Bots"], [
            " ANSWER    ↑↓ Choose    Esc Later    Tab Bots",
            " ANSWER    ↑↓ Choose    Esc Later    Tab Bots",
            " ANSWER    ↑↓ Choose    Esc Later    Tab Bots",
            " ANSWER  ↑↓ Choose  Esc Later",
            " ↑↓ Choose  Esc Later",
        ]),
        ("ANSWER", &["1-3 Choose", "Esc Later", "Ctrl+T Steps", "Tab Bots"], [
            " ANSWER    1-3 Choose    Esc Later    Ctrl+T Steps    Tab Bots",
            " ANSWER    1-3 Choose    Esc Later    Ctrl+T    Tab Bots",
            " ANSWER    1-3 Choose    Esc Later    Ctrl+T",
            " ANSWER  1-3 Choose  Esc Later",
            " 1-3 Choose  Esc Later",
        ]),
        ("ANSWER", &["1-3 Choose", "↑↓ Scroll", "Esc Later", "Ctrl+T Steps", "Tab Bots"], [
            " ANSWER    1-3 Choose    ↑↓ Scroll    Esc Later    Ctrl+T Steps    Tab Bots",
            " ANSWER    1-3 Choose    Esc Later    Ctrl+T    Tab Bots",
            " ANSWER    1-3 Choose    Esc Later    Ctrl+T",
            " ANSWER  1-3 Choose  Esc Later",
            " 1-3 Choose  Esc Later",
        ]),
        ("ANSWER", &["1-3 Choose", "↑↓ Scroll", "Esc Fold", "Tab Bots"], [
            " ANSWER    1-3 Choose    ↑↓ Scroll    Esc Fold    Tab Bots",
            " ANSWER    1-3 Choose    ↑↓ Scroll    Esc Fold    Tab Bots",
            " ANSWER    1-3 Choose    Esc Fold    Tab Bots",
            " ANSWER  1-3 Choose  Esc Fold",
            " 1-3 Choose  Esc Fold",
        ]),
        ("ANSWER", &["1 Your answer", "Esc Later", "Ctrl+T Steps", "Tab Bots"], [
            " ANSWER    1 Your answer    Esc Later    Ctrl+T Steps    Tab Bots",
            " ANSWER    1 Your answer    Esc Later    Ctrl+T    Tab Bots",
            " ANSWER    1 Your answer    Esc Later",
            " 1 Your answer  Esc Later",
            " 1 Your answer  Esc",
        ]),
        ("ANSWER", &["Type your answer", "Esc Later", "Ctrl+T Steps", "Tab Bots"], [
            " ANSWER    Type your answer    Esc Later    Ctrl+T Steps    Tab Bots",
            " ANSWER    Type your answer    Esc Later    Ctrl+T Steps",
            " ANSWER    Type your answer    Esc Later",
            " Type your answer  Esc Later",
            " Type your answer  Esc",
        ]),
        ("ANSWER", &["Enter Choose Yes", "Esc Change", "Tab Bots"], [
            " ANSWER    Enter Choose Yes    Esc Change    Tab Bots",
            " ANSWER    Enter Choose Yes    Esc Change    Tab Bots",
            " ANSWER    Enter Choose Yes    Esc Change",
            " Enter Choose Yes  Esc Change",
            " Enter Choose Yes  Esc",
        ]),
        ("ANSWER", &["Enter Choose 2", "Esc Change", "Tab Bots"], [
            " ANSWER    Enter Choose 2    Esc Change    Tab Bots",
            " ANSWER    Enter Choose 2    Esc Change    Tab Bots",
            " ANSWER    Enter Choose 2    Esc Change",
            " Enter Choose 2  Esc Change",
            " Enter Choose 2  Esc",
        ]),
        ("ANSWER", &["Enter Send Yes", "Esc Change", "Tab Bots"], [
            " ANSWER    Enter Send Yes    Esc Change    Tab Bots",
            " ANSWER    Enter Send Yes    Esc Change    Tab Bots",
            " ANSWER    Enter Send Yes    Esc Change",
            " Enter Send Yes  Esc Change",
            " Enter Yes  Esc Change",
        ]),
        ("ANSWER", &["Enter Send Yes", "Esc Change", "Ctrl+O Open all", "Tab Bots"], [
            " ANSWER    Enter Send Yes    Esc Change    Ctrl+O Open all    Tab Bots",
            " ANSWER    Enter Send Yes    Esc Change    Ctrl+O Open all",
            " ANSWER    Enter Send Yes    Esc Change",
            " Enter Send Yes  Esc Change",
            " Enter Yes  Esc Change",
        ]),
        ("ANSWER", &["Enter Send Yes", "Esc Change", "Ctrl+O Fold all", "Tab Bots"], [
            " ANSWER    Enter Send Yes    Esc Change    Ctrl+O Fold all    Tab Bots",
            " ANSWER    Enter Send Yes    Esc Change    Ctrl+O Fold all",
            " ANSWER    Enter Send Yes    Esc Change",
            " Enter Send Yes  Esc Change",
            " Enter Yes  Esc Change",
        ]),
        ("ANSWER", &["Enter Send No", "Esc Change", "Tab Bots", "Ctrl+J New line"], [
            " ANSWER    Enter Send No    Esc Change    Tab Bots    Ctrl+J New line",
            " ANSWER    Enter Send No    Esc Change    Tab Bots    Ctrl+J",
            " ANSWER    Enter Send No    Esc Change",
            " Enter Send No  Esc Change",
            " Enter No  Esc Change",
        ]),
        ("ANSWER", &["Enter Send Yes for 24 h", "←→ Until", "Esc Change", "Tab Bots"], [
            " ANSWER    Enter Send Yes for 24 h    ←→ Until    Esc Change    Tab Bots",
            " ANSWER    Enter Send Yes for 24 h    ←→ Until    Esc Change",
            " ANSWER    Enter Yes for 24 h    Esc Change",
            " Enter Yes for 24 h  Esc Change",
            " Enter Yes for 24 h  Esc",
        ]),
        ("ANSWER", &["Enter Send 2", "Esc Change", "Tab Bots"], [
            " ANSWER    Enter Send 2    Esc Change    Tab Bots",
            " ANSWER    Enter Send 2    Esc Change    Tab Bots",
            " ANSWER    Enter Send 2    Esc Change",
            " Enter Send 2  Esc Change",
            " Enter Send 2  Esc",
        ]),
        ("ANSWER", &["Enter Send your words", "Esc Change", "Tab Bots", "Ctrl+J New line"], [
            " ANSWER    Enter Send your words    Esc Change    Tab Bots    Ctrl+J New line",
            " ANSWER    Enter Send your words    Esc Change    Tab Bots",
            " ANSWER    Enter Send your words    Esc Change",
            " Enter Send words  Esc Change",
            " Enter Send words  Esc",
        ]),
        ("ANSWER", &["Enter Send your words", "Esc Later", "Tab Bots", "Ctrl+J New line"], [
            " ANSWER    Enter Send your words    Esc Later    Tab Bots    Ctrl+J New line",
            " ANSWER    Enter Send your words    Esc Later    Tab Bots",
            " ANSWER    Enter Send your words    Esc Later",
            " Enter Send words  Esc Later",
            " Enter Send words  Esc",
        ]),
        ("ANSWER", &["Enter Send Yes again", "Esc Change", "Tab Bots"], [
            " ANSWER    Enter Send Yes again    Esc Change    Tab Bots",
            " ANSWER    Enter Send Yes again    Esc Change    Tab Bots",
            " ANSWER    Enter Send Yes again    Esc Change",
            " Enter Yes again  Esc Change",
            " Enter Yes  Esc Change",
        ]),
        ("ANSWER", &["Enter Read on", "2 No", "↑↓ Scroll", "Ctrl+O Open all", "Esc Later"], [
            " ANSWER    Enter Read on    2 No    ↑↓ Scroll    Ctrl+O Open all    Esc Later",
            " ANSWER    Enter Read on    2 No    Ctrl+O Open    Esc Later",
            " ANSWER    Enter Read on    2 No    Esc Later",
            " Enter Read on  2 No  Esc Later",
            " Enter Read  Esc Later",
        ]),
        ("ANSWER", &["Enter Read on", "3 No", "↑↓ Scroll", "Ctrl+O Open all", "Esc Later"], [
            " ANSWER    Enter Read on    3 No    ↑↓ Scroll    Ctrl+O Open all    Esc Later",
            " ANSWER    Enter Read on    3 No    Ctrl+O Open    Esc Later",
            " ANSWER    Enter Read on    3 No    Esc Later",
            " Enter Read on  3 No  Esc Later",
            " Enter Read  Esc Later",
        ]),
        ("ANSWER", &["1 Yes", "3 No", "↑↓ Scroll", "Esc Later", "Ctrl+T Steps"], [
            " ANSWER    1 Yes    3 No    ↑↓ Scroll    Esc Later    Ctrl+T Steps",
            " ANSWER    1 Yes    3 No    Esc Later    Ctrl+T Steps",
            " ANSWER    1 Yes    3 No    Esc Later",
            " ANSWER  1 Yes  3 No  Esc Later",
            " 1 Yes  3 No  Esc Later",
        ]),
        ("ANSWER", &["3 No", "Esc Later", "Ctrl+T Steps", "Tab Bots"], [
            " ANSWER    3 No    Esc Later    Ctrl+T Steps    Tab Bots",
            " ANSWER    3 No    Esc Later    Ctrl+T Steps    Tab Bots",
            " ANSWER    3 No    Esc Later    Ctrl+T Steps",
            " ANSWER  3 No  Esc Later  Ctrl+T",
            " ANSWER  3 No  Esc Later",
        ]),
        ("ANSWER", &["2 No", "↑↓ Scroll", "Ctrl+O Open all", "Esc Later"], [
            " ANSWER    2 No    ↑↓ Scroll    Ctrl+O Open all    Esc Later",
            " ANSWER    2 No    ↑↓ Scroll    Ctrl+O Open all    Esc Later",
            " ANSWER    2 No    Ctrl+O Open    Esc Later",
            " ANSWER  2 No  Ctrl+O  Esc Later",
            " ANSWER  2 No  Esc Later",
        ]),
        ("ANSWER", &["Esc Close", "Tab Bots"], [
            " ANSWER    Esc Close    Tab Bots",
            " ANSWER    Esc Close    Tab Bots",
            " ANSWER    Esc Close    Tab Bots",
            " ANSWER  Esc Close  Tab Bots",
            " ANSWER  Esc Close",
        ]),
    ];

    #[test]
    fn every_footer_draws_as_drawn_at_each_width() {
        for (chip, keys, rows) in CASES {
            for (width, row) in WIDTHS.iter().zip(rows) {
                assert_eq!(
                    fit_keys(chip, keys, *width).text(),
                    *row,
                    "{chip} {keys:?} at {width}"
                );
            }
        }
    }

    #[test]
    fn no_width_from_the_smallest_window_up_overflows_or_loses_the_first_key_or_esc() {
        for (chip, keys, _) in CASES {
            for width in 24..=130 {
                let fitted = fit_keys(chip, keys, width);
                assert!(fitted.text().width() <= width, "{keys:?} at {width}");
                // The first key may only be the arrows, which give way to the next one.
                if !keys[0].starts_with("↑↓") {
                    assert_eq!(fitted.keys[0].0, 0, "{keys:?} at {width}");
                }
                for (at, key) in keys.iter().enumerate() {
                    if key_of(key) == "Esc" {
                        assert!(
                            fitted.keys.iter().any(|(i, _)| *i == at),
                            "{keys:?} at {width}"
                        );
                    }
                }
            }
        }
    }

    #[test]
    fn esc_is_bare_only_where_its_word_cannot_stand() {
        let keys = ["Enter Send Yes for 24 h", "Esc Change"];
        // One cell of margin, 18 of the first key, 2 between and 10 of `Esc Change`.
        assert_eq!(fit_keys("ANSWER", &keys, 31).keys[1].1, "Esc Change");
        assert_eq!(fit_keys("ANSWER", &keys, 30).keys[1].1, "Esc");
    }

    #[test]
    fn a_refusal_outlives_the_chip() {
        let fitted = fit_keys("ANSWER", &["Enter Read on", "3 No", "Esc Later"], 32);
        assert_eq!(fitted.chip, None);
        assert_eq!(fitted.text(), " Enter Read on  3 No  Esc Later");
    }

    #[test]
    fn yes_and_no_by_number_stay_or_go_together() {
        let keys = ["Ctrl+N Answer", "1 Yes", "3 No", "Esc Back"];
        for width in 24..=80 {
            let fitted = fit_keys("STEPS", &keys, width);
            let has = |at| fitted.keys.iter().any(|(i, _)| *i == at);
            assert_eq!(has(1), has(2), "at {width}");
        }
    }

    #[test]
    fn a_no_sent_again_keeps_its_word_at_esc() {
        let keys = ["Enter Send No again", "Esc Change"];
        assert_eq!(
            fit_keys("ANSWER", &keys, 32).text(),
            " Enter Send No again  Esc Change"
        );
        assert_eq!(
            fit_keys("ANSWER", &keys, 24).text(),
            " Enter No  Esc Change"
        );
    }

    #[test]
    fn a_footer_with_no_key_is_its_chip() {
        assert_eq!(fit_keys("HELP", &[], 24).text(), " HELP");
    }

    #[test]
    fn the_gap_narrows_below_forty_columns() {
        assert_eq!(fit_keys("READ", &["Esc Bots"], 40).gap, 4);
        assert_eq!(fit_keys("READ", &["Esc Bots"], 39).gap, 2);
    }
}
