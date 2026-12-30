// ───────────────────────────────────────────────────────────────────
// MODULE: Shell Render Tests
// ───────────────────────────────────────────────────────────────────

//! Proves the shell draws every bound key and holds its bands at both sizes.
//! The body rows are skipped, because the panes own them.

use ratatui::backend::TestBackend;
use ratatui::style::Modifier;
use ratatui::Terminal;

// The resize line's words, read by the resize cases that compare a drawn row against them.
use bots_tui::ids::{BotId, ItemId, Surface};
use bots_tui::keys::{self, Action, Cond, Context, FooterLine, Key, KeyMatch, Row, When};
use bots_tui::model::{
    parse_utc, ActivityGroup, ActivityRow, InboxItem, ItemState, LastRun, ListenerRow, Routine,
    RunState, StatusLastRun, StatusPayload, StatusRow,
};
use bots_tui::screens;
use bots_tui::state::card::{Card, Opening};
use bots_tui::state::{
    ChatMode, ChatSending, Command, Effect, FailKind, Help, Msg, Overlay, Palette, Payload, Phase,
    Read, ReadError, Remote, Size, Source, State, StatusLine, Verb,
};
use bots_tui::style::Theme;
use bots_tui::update::reads::on_fetched;
use bots_tui::update::update;
use bots_tui::Options;

/// The instant a test names, parsed so a bad literal fails loudly.
fn at(text: &str) -> i64 {
    parse_utc(text).expect("the instant parses")
}

/// A status payload with this many bot rows and one needs-you row.
fn bots(n: usize) -> StatusPayload {
    let mut rows: Vec<StatusRow> = (0..n)
        .map(|_| StatusRow {
            kind: "bot".to_string(),
            ..StatusRow::default()
        })
        .collect();
    rows.push(StatusRow {
        kind: "needs-you".to_string(),
        ..StatusRow::default()
    });
    StatusPayload {
        updated_at: Some("2026-11-25T21:13:52.000Z".to_string()),
        stale: false,
        rows,
        ..StatusPayload::default()
    }
}

/// A state that has seen one resize, with a status read that landed twelve seconds ago.
fn shell(cols: u16, rows: u16) -> State {
    let now = at("2026-11-25T21:14:04.000Z");
    State {
        size: Size { cols, rows },
        now,
        status: Remote {
            rows: bots(4),
            last_ok_at: Some(now),
            ..Remote::default()
        },
        inbox: Remote {
            last_ok_at: Some(now),
            ..Remote::default()
        },
        activity: Remote {
            last_ok_at: Some(now),
            ..Remote::default()
        },
        routines: Remote {
            last_ok_at: Some(now),
            ..Remote::default()
        },
        chat: Remote {
            last_ok_at: Some(now),
            ..Remote::default()
        },
        ..State::default()
    }
}

/// Draws one frame at the given size and returns each row's text.
fn draw(state: &State, cols: u16, rows: u16) -> Vec<String> {
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
    terminal
        .draw(|frame| screens::draw(frame, state, &options_of(state)))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer();
    (0..rows)
        .map(|y| {
            let line: String = (0..cols).map(|x| buffer[(x, y)].symbol()).collect();
            line.trim_end().to_string()
        })
        .collect()
}

/// The page pane's own text at one state's main region, wrapped rows joined with one space, so a
/// phrase that wraps at a narrow page reads whole.
fn page_text(state: &State, frame: &[String]) -> String {
    let area = bots_tui::layout::frame::body_rect(state);
    let joined: String = frame
        .iter()
        .map(|row| {
            row.chars()
                .skip(usize::from(area.x))
                .take(usize::from(area.width))
                .collect::<String>()
        })
        .collect::<Vec<_>>()
        .join(" ");
    joined.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Draws one frame at the given size and returns the buffer, so a test can read cell colours.
fn drawn_buffer(state: &State, cols: u16, rows: u16) -> ratatui::buffer::Buffer {
    let mut terminal =
        Terminal::new(TestBackend::new(cols, rows)).expect("the test terminal opens");
    terminal
        .draw(|frame| screens::draw(frame, state, &options_of(state)))
        .expect("the frame draws");
    terminal.backend().buffer().clone()
}

/// The options a state draws with: the screen's own, so a case draws the frame its keys measure.
fn options_of(_state: &State) -> Options {
    Options::default()
}

/// Reduces one key press and returns the effects it asks for, then notes what the frame the loop
/// draws after it shows of the open question, because an answer leaves only after such a frame.
fn press(state: &mut State, key: Key) -> Vec<Effect> {
    let effects = update(state, Msg::Key(key));
    bots_tui::layout::chat::card_drawn(state);
    state.footer_unseen = false;
    effects
}

/// A state showing the `digest` bot with one landed routine, so the menu names the `digest` bot.
fn routines_state() -> State {
    let mut state = State { ..shell(80, 24) };
    state.routines.rows = vec![Routine {
        bot_id: BotId("digest".to_string()),
        ..Routine::default()
    }];
    state.routines.last_ok_at = Some(state.now);
    state.chat_view.bot = Some(BotId("digest".to_string()));
    state
}

/// A routines state whose one landed routine carries a bot id too long for a narrow confirm line.
fn long_id_routines_state() -> State {
    let mut state = routines_state();
    let bot = BotId("a".repeat(60));
    state.routines.rows = vec![Routine {
        bot_id: bot.clone(),
        ..Routine::default()
    }];
    state.chat_view.bot = Some(bot);
    state
}

/// Adds the status bot row the `bot` command reads, so the Chat tab can open on the same bot.
fn with_bot_row(mut state: State) -> State {
    state.status.rows.rows.push(StatusRow {
        kind: "bot".to_string(),
        bot_id: "digest".to_string(),
        ..StatusRow::default()
    });
    state
}

/// A state on the inbox tab with one open item landed and selected, so the menu lists the open command.
fn inbox_with_item() -> State {
    let mut state = State { ..shell(80, 24) };
    on_fetched(
        &mut state,
        Surface::Inbox,
        0,
        Ok(Read {
            payload: Payload::Inbox(vec![InboxItem {
                id: ItemId("i1".to_string()),
                bot_id: "digest".to_string(),
                question: "Ship the release?".to_string(),
                state: ItemState::Open,
                ..InboxItem::default()
            }]),
            warning: None,
        }),
    );
    state
}

/// The shell bands at 80x24, the rows the panes do not own: the rule over the input, the input
/// row itself, the rule under it and the first quiet footer line.
const SHELL_80X24: [(usize, &str); 4] = [
    (
        19,
        "────────────────────────────────────────────────────────────────────────────────",
    ),
    (20, " ❯"),
    (
        21,
        "────────────────────────────────────────────────────────────────────────────────",
    ),
    (22, "hello"),
];

/// The shell bands at 120x40, the same rows at the taller size.
const SHELL_120X40: [(usize, &str); 4] = [
    (
        35,
        "────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────",
    ),
    (36, " ❯"),
    (
        37,
        "────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────",
    ),
    (38, "hello"),
];

/// Every row of the key table draws its label in the context it binds, on the screen or in the
/// help list for that context.
#[test]
fn every_bound_label_is_drawn() {
    for row in keys::rows() {
        // The help panel lists a row that no footer line draws, so this frame cannot show it.
        if row.line == FooterLine::Help {
            continue;
        }
        let mut state = shell(80, 24);
        state.chat_view.bot = Some(BotId("hello".to_string()));
        let (cols, rows) = match row.context {
            Context::Main | Context::Page => (80, 24),
            Context::Panel => {
                // The panel context arises only with the list layer open over the page.
                bots_tui::state::open_list(&mut state);
                (80, 24)
            }
            Context::Palette => {
                state.palette = Some(Palette::default());
                if row.when.contains(&When::Confirming) {
                    state.palette = Some(Palette {
                        confirm: Some((Verb::Pause, BotId("hello".to_string()))),
                        ..Palette::default()
                    });
                }
                (80, 24)
            }
            Context::TooSmall => {
                state.size = Size { cols: 30, rows: 7 };
                (30, 7)
            }
            Context::Composer => {
                state.chat_view.mode = ChatMode::Typing;
                // The queue key binds only while a send is out.
                if row.when.contains(&When::Sending) {
                    state.chat_view.sending = Some(ChatSending {
                        bot: BotId("hello".to_string()),
                        text: "hi".to_string(),
                        removed: 0,
                        started_at: state.now,
                    });
                }
                (80, 24)
            }
            Context::Help => {
                state.help = Some(Help::default());
                (80, 24)
            }
            Context::Health => {
                state.health = Some(bots_tui::state::Health::default());
                (80, 24)
            }
            Context::Live => {
                state.live = Some(bots_tui::state::LiveView::default());
                (80, 24)
            }
            Context::Detail => {
                // The conversation's fields dock under the transcript.
                state.chat_detail = true;
                (80, 24)
            }
            Context::Permissions => {
                state.permissions = Some(Default::default());
                (80, 24)
            }
            Context::Elsewhere => {
                state.elsewhere = Some(Default::default());
                (80, 24)
            }
            Context::Card | Context::Overlay => {
                state.overlay = Some(Overlay {
                    item_id: ItemId("x".to_string()),
                    options: match row.key {
                        KeyMatch::Digit => vec!["a".to_string(), "b".to_string()],
                        _ => Vec::new(),
                    },
                    item: InboxItem::default(),
                    phase: if row.when.contains(&When::Typing) {
                        Phase::Typing
                    } else {
                        Phase::Idle
                    },
                    buffer: String::new(),
                    caret: 0,
                    rerun: None,
                });
                // A question answers on its card, so the card opens with it.
                state.overlay_view.on_card = true;
                state.card = Some(Card::open(
                    state.card_facts(&InboxItem::default()),
                    Opening::Asked,
                ));
                (80, 24)
            }
        };
        // The stop key binds only while a run is at work.
        if row.when.contains(&When::AtWork) {
            state.chat_view.bot = Some(BotId("hello".to_string()));
            state.chat_view.sending = Some(ChatSending {
                bot: BotId("hello".to_string()),
                text: "hi".to_string(),
                removed: 0,
                started_at: state.now,
            });
            if row.context == Context::Live {
                state.steps.run = Some(Default::default());
            }
        }
        // The keys that act on one bot bind only while the page shows one.
        if row.when.contains(&When::BotShown) && state.chat_view.bot.is_none() {
            state.chat_view.bot = Some(BotId("hello".to_string()));
        }
        // The ask key binds only while the shown bot's last run failed.
        if row.when.contains(&When::FailedRun) {
            state = with_failed_audit(activity_two_rows(80, 24));
        }
        // The tab keys bind only with two open tabs.
        if row.when.contains(&When::TabsMany) {
            state.tabs.open_tab(&BotId("hello".to_string()));
            state.tabs.open_tab(&BotId("other".to_string()));
        }
        let drawn = draw(&state, cols, rows).join("\n");
        // The status bar draws one key per action and gives way by priority, so a label it leaves
        // out is still found in the help list for the same place.
        let listed = bots_tui::state::help_groups(&state)
            .iter()
            .any(|(_, labels)| labels.contains(&row.label));
        assert!(
            drawn.contains(row.label) || listed,
            "the {:?} row labelled {:?} is neither drawn at {cols}x{rows} nor listed in help:\n{drawn}",
            row.context,
            row.label
        );
    }
}

/// One word of a drawn row, with what stands before it.
struct Word<'a> {
    /// The word's text.
    text: &'a str,
    /// The whitespace cells before the word.
    gap: usize,
    /// The word before this one is the middle dot that parts two hints.
    after_dot: bool,
    /// The word opens the row.
    first: bool,
}

/// The words of a drawn row, each with the gap before it and whether the middle dot parts it
/// from the word before.
fn words_of(row: &str) -> Vec<Word<'_>> {
    let mut raw: Vec<(&str, usize)> = Vec::new();
    let mut start: Option<usize> = None;
    let mut gap = 0usize;
    for (at, c) in row.char_indices() {
        if c.is_whitespace() {
            if let Some(from) = start.take() {
                raw.push((&row[from..at], gap));
                gap = 0;
            }
            gap += 1;
        } else if start.is_none() {
            start = Some(at);
        }
    }
    if let Some(from) = start {
        raw.push((&row[from..], gap));
    }
    raw.iter()
        .enumerate()
        .map(|(at, &(text, gap))| Word {
            text,
            gap,
            after_dot: at > 0 && raw[at - 1].0 == "\u{b7}",
            first: at == 0,
        })
        .collect()
}

/// The named keys a hint writes as a bare word, as the Key each names. These count only where
/// they stand as the key of a hint; after a modifier word they name the chord's key instead.
const NAMED_WORDS: [(&str, Key); 7] = [
    ("Enter", Key::Enter),
    ("Esc", Key::Esc),
    ("Tab", Key::Tab),
    ("Home", Key::Home),
    ("End", Key::End),
    ("PgUp", Key::PageUp),
    ("PgDn", Key::PageDown),
];

/// The key words a chord may end on besides a single character, as the Key each names bare.
const CHORD_WORDS: [(&str, Key); 4] = [
    ("Up", Key::Up),
    ("Down", Key::Down),
    ("Left", Key::Left),
    ("Right", Key::Right),
];

/// The arrow glyphs a hint writes, as the Key each names.
const ARROWS: [(char, Key); 4] = [
    ('\u{2191}', Key::Up),
    ('\u{2193}', Key::Down),
    ('\u{2190}', Key::Left),
    ('\u{2192}', Key::Right),
];

/// The modifier words a chord opens with. Option is the Mac's name for Alt.
const MODIFIERS: [&str; 5] = ["Ctrl", "Alt", "Option", "Shift", "Cmd"];

/// The modifier word at this cell of a word, with its length in cells, when a '+' follows it.
fn modifier_at(chars: &[char], at: usize) -> Option<(&'static str, usize)> {
    MODIFIERS.iter().find_map(|word| {
        let len = word.chars().count();
        let fits = chars.len() > at + len
            && word.chars().enumerate().all(|(i, c)| chars[at + i] == c)
            && chars[at + len] == '+';
        fits.then_some((*word, len))
    })
}

/// The Key a chord stands for, read from its modifier words and its key part — a single
/// character, a named key word or an arrow glyph. The chords the table keys specially map to
/// their own keys: Ctrl+Left and Ctrl+Right, Alt+Enter, Alt+Up, Shift+Enter and Ctrl+Shift+C.
/// Option reads as Alt, the Mac's name for the same key. A chord the app has no key for maps to
/// none.
fn chord_key(mods: &[&str], part: &str) -> Option<Key> {
    let named = NAMED_WORDS
        .iter()
        .chain(CHORD_WORDS.iter())
        .find(|(name, _)| *name == part)
        .map(|(_, key)| *key);
    let arrow = ARROWS
        .iter()
        .find(|(glyph, _)| part.chars().eq(std::iter::once(*glyph)))
        .map(|(_, key)| *key);
    let special = named.or(arrow);
    let character = || part.chars().next().filter(|_| part.chars().count() == 1);
    match mods {
        ["Ctrl"] => match special {
            Some(Key::Left) => Some(Key::CtrlLeft),
            Some(Key::Right) => Some(Key::CtrlRight),
            Some(_) => None,
            None => character().map(|c| Key::Ctrl(c.to_ascii_lowercase())),
        },
        ["Alt"] | ["Option"] => match special {
            Some(Key::Enter) => Some(Key::AltEnter),
            Some(Key::Up) => Some(Key::AltUp),
            Some(_) => None,
            None => character().map(|c| Key::Alt(c.to_ascii_lowercase())),
        },
        ["Shift"] => match special {
            Some(Key::Enter) => Some(Key::ShiftEnter),
            _ => None,
        },
        ["Ctrl", "Shift"] => match part {
            "C" | "c" => Some(Key::CopySelection),
            _ => None,
        },
        _ => None,
    }
}

/// The chords a word carries, wherever they stand in it, as the written name and the Key each
/// stands for — none where the chord is no key of the app. A chord is one or more modifier
/// words, each followed by '+', then the key: a named key word, an arrow glyph or a single
/// character, each whole — a character with another letter after it is part of a word, not a
/// key. Two keys can share one chord's modifiers and each is read: two arrows, as in Ctrl+←→,
/// or two characters parted by '/', as in Alt+J/K.
fn chords_in(text: &str) -> Vec<(String, Option<Key>)> {
    let chars: Vec<char> = text.chars().collect();
    let mut found = Vec::new();
    let mut at = 0usize;
    while at < chars.len() {
        let Some((word, len)) = modifier_at(&chars, at) else {
            at += 1;
            continue;
        };
        // A modifier word inside a longer word opens no chord.
        if at > 0 && chars[at - 1].is_alphanumeric() {
            at += 1;
            continue;
        }
        let mut mods = vec![word];
        let mut pos = at + len + 1;
        while let Some((word, len)) = modifier_at(&chars, pos) {
            mods.push(word);
            pos += len + 1;
        }
        // The key part, whole: a named word, an arrow glyph or one character.
        let named = NAMED_WORDS
            .iter()
            .chain(CHORD_WORDS.iter())
            .map(|(name, _)| *name)
            .find(|name| {
                let cells: Vec<char> = name.chars().collect();
                chars[pos..].starts_with(&cells)
                    && chars
                        .get(pos + cells.len())
                        .is_none_or(|c| !c.is_alphanumeric())
            });
        let (part, mut end) = match named {
            Some(name) => (name.to_string(), pos + name.chars().count()),
            None => {
                let Some(&c) = chars.get(pos) else {
                    at += 1;
                    continue;
                };
                let arrow = ARROWS.iter().any(|(glyph, _)| *glyph == c);
                let whole = c != '+'
                    && !c.is_whitespace()
                    && c != '\u{2026}'
                    && chars
                        .get(pos + 1)
                        .is_none_or(|next| !next.is_alphanumeric());
                if !arrow && !whole {
                    at += 1;
                    continue;
                }
                (c.to_string(), pos + 1)
            }
        };
        let mut names = vec![(
            format!("{}+{}", mods.join("+"), part),
            chord_key(&mods, &part),
        )];
        // A second key under the same modifiers: another arrow, or a character after '/'.
        while let Some(&c) = chars.get(end) {
            if !ARROWS.iter().any(|(glyph, _)| *glyph == c) {
                break;
            }
            names.push((
                format!("{}+{}", mods.join("+"), c),
                chord_key(&mods, &c.to_string()),
            ));
            end += 1;
        }
        if chars.get(end) == Some(&'/') {
            if let Some(&c) = chars.get(end + 1) {
                let whole = c != '+'
                    && !c.is_whitespace()
                    && c != '\u{2026}'
                    && chars
                        .get(end + 2)
                        .is_none_or(|next| !next.is_alphanumeric());
                if whole {
                    names.push((
                        format!("{}+{}", mods.join("+"), c),
                        chord_key(&mods, &c.to_string()),
                    ));
                    end += 2;
                }
            }
        }
        found.extend(names);
        at = end;
    }
    found
}

/// The keys a word carries where it stands as the key of a hint: a run of arrow glyphs, two
/// named words parted by '/', as in PgUp/PgDn, or one named word. Anything else — a sentence
/// word, a bare letter, a digit, a chord — carries no bare key name; chords are read wherever
/// they stand, by chords_in.
fn key_words_in(text: &str) -> Vec<(String, Key)> {
    if !text.is_empty()
        && text
            .chars()
            .all(|c| ARROWS.iter().any(|(glyph, _)| *glyph == c))
    {
        return text
            .chars()
            .map(|c| {
                let key = ARROWS
                    .iter()
                    .find(|(glyph, _)| *glyph == c)
                    .map(|(_, key)| *key)
                    .expect("every cell was checked to be an arrow");
                (c.to_string(), key)
            })
            .collect();
    }
    if let Some((first, second)) = text.split_once('/') {
        let one = NAMED_WORDS.iter().find(|(name, _)| *name == first);
        let two = NAMED_WORDS.iter().find(|(name, _)| *name == second);
        return match (one, two) {
            (Some((_, one)), Some((_, two))) => {
                vec![(first.to_string(), *one), (second.to_string(), *two)]
            }
            _ => Vec::new(),
        };
    }
    NAMED_WORDS
        .iter()
        .find(|(name, _)| *name == text)
        .map(|(_, key)| vec![(text.to_string(), *key)])
        .unwrap_or_default()
}

/// The key names a drawn row carries, as the written name and the Key it stands for — none
/// where the name is a chord the app has no key for.
///
/// The rule that keeps a word of a sentence from reading as a key:
///
/// - A chord — one or more of the modifier words Ctrl, Alt, Option, Shift, Cmd, each followed by
///   '+', then the key — is a name wherever it stands in a row, because no word of a sentence
///   carries a modifier prefix.
///
/// - A named key word (Enter, Esc, Tab, Home, End, PgUp, PgDn) or a run of arrow glyphs is a
///   name only where it stands as the key of a hint: at the start of a hint, which is the start
///   of the row, right after the middle dot '·' that parts two hints, or after a gap of two or
///   more spaces, which is how a footer parts its hints. The key part of a hint is the run of
///   key words at its start across single spaces, so 'Home End jump' names Home and End both. A
///   named word one space behind another word stands inside a sentence and is not a name.
///
/// - A word the ellipsis '…' touches is cut text: a hint a narrow window cut short is left out,
///   and no name is read from the word that carries the cut.
fn key_names_in(row: &str) -> Vec<(String, Option<Key>)> {
    let words = words_of(row);
    let mut found: Vec<(String, Option<Key>)> = Vec::new();
    for (at, word) in words.iter().enumerate() {
        if word.text.contains('\u{2026}') {
            continue;
        }
        found.extend(chords_in(word.text));
        if !(word.first || word.gap >= 2 || word.after_dot) {
            continue;
        }
        // The run of key words at the hint's start, across single spaces only.
        let mut run = at;
        while run < words.len() {
            let current = &words[run];
            if (run > at && current.gap != 1) || current.text.contains('\u{2026}') {
                break;
            }
            let names = key_words_in(current.text);
            if names.is_empty() {
                break;
            }
            found.extend(names.into_iter().map(|(name, key)| (name, Some(key))));
            run += 1;
        }
    }
    found
}

/// The faults a row's key names carry, each as a sentence naming the name and what is wrong
/// with it. A hint may name only a key a plain terminal sends that some row of the table binds,
/// so three things are faults: a name that is no key of the app, a key a plain terminal cannot
/// send apart from plainer ones, and a key no row binds in any context.
fn hint_faults(row: &str) -> Vec<String> {
    let mut faults = Vec::new();
    for (name, key) in key_names_in(row) {
        match key {
            None => faults.push(format!("{name:?} is no key of the app")),
            Some(key) if !keys::plain_key(&key) => faults.push(format!(
                "{name:?} is {key:?}, which a plain terminal cannot send apart from plainer ones"
            )),
            Some(key) => {
                let bound = keys::rows().any(|table_row| match table_row.key {
                    KeyMatch::Exact(bound) => bound == key,
                    _ => false,
                });
                if !bound {
                    faults.push(format!(
                        "{name:?} is {key:?}, which no row of the key table binds in any context"
                    ));
                }
            }
        }
    }
    faults
}

/// Every hint names a key a plain terminal sends that some row of the table binds. The plain
/// table leaves out exactly Shift+Enter and Ctrl+Shift+C, the two keys a plain terminal cannot
/// send apart from plainer ones, so no row label and no drawn footer, frame or help text may
/// name them, and a row that binds one of those keys names a plain key instead. Beyond those two
/// names, every row the states draw — the frame, the footer key lines, the help panel — is
/// scanned for the key names it carries, and each name is turned into its Key and checked: a
/// plain key, and bound in some context.
#[test]
fn every_hint_names_a_plain_key() {
    for key in [Key::ShiftEnter, Key::CopySelection] {
        assert!(!keys::plain_key(&key), "{key:?} is not a plain key");
    }
    for key in [
        Key::AltUp,
        Key::AltEnter,
        Key::CtrlLeft,
        Key::CtrlRight,
        Key::Enter,
        Key::Esc,
        Key::Tab,
        Key::Backspace,
        Key::Up,
        Key::Down,
        Key::Left,
        Key::Right,
        Key::Home,
        Key::End,
        Key::PageUp,
        Key::PageDown,
        Key::Ctrl('j'),
        Key::Alt('b'),
        Key::Char('a'),
    ] {
        assert!(keys::plain_key(&key), "{key:?} is a plain key");
    }
    // A row that binds a key outside the plain table names a plain key instead, so the hint never
    // promises what a plain terminal cannot send. A key newly left out of the table needs its
    // written name added here, which the panic enforces.
    for row in keys::rows() {
        let KeyMatch::Exact(key) = row.key else {
            continue;
        };
        if keys::plain_key(&key) {
            continue;
        }
        let named = match key {
            Key::ShiftEnter => "Shift+Enter",
            Key::CopySelection => "Ctrl+Shift+C",
            other => panic!("no written name is recorded for {other:?}"),
        };
        assert!(
            !row.label.contains(named),
            "the {:?} row binds {key:?} but its label names it: {:?}",
            row.context,
            row.label
        );
    }
    // The drawn footer lines, the frames and the help panel name no key outside the plain table
    // either. The mouse group is read only with the mouse off: it lists gestures rather than
    // keys, and its copy chord names the one key this scan forbids.
    let mut states: Vec<State> = Vec::new();
    let mut page = shell(80, 24);
    page.chat_view.bot = Some(BotId("hello".to_string()));
    states.push(page);
    let mut typing = shell(80, 24);
    typing.chat_view.bot = Some(BotId("hello".to_string()));
    typing.chat_view.mode = ChatMode::Typing;
    states.push(typing.clone());
    let mut queued = typing;
    queued.chat_view.sending = Some(ChatSending {
        bot: BotId("hello".to_string()),
        text: "hi".to_string(),
        removed: 0,
        started_at: queued.now,
    });
    queued.chat_view.queued = Some(bots_tui::state::ChatQueued {
        bot: BotId("hello".to_string()),
        conversation: None,
        text: "next one".to_string(),
        removed: 0,
    });
    states.push(queued);
    let mut card = shell(80, 24);
    card.chat_view.bot = Some(BotId("hello".to_string()));
    card.overlay = Some(Overlay {
        item_id: ItemId("x".to_string()),
        options: Vec::new(),
        item: InboxItem::default(),
        phase: Phase::Idle,
        buffer: String::new(),
        caret: 0,
        rerun: None,
    });
    card.overlay_view.on_card = true;
    card.card = Some(Card::open(
        card.card_facts(&InboxItem::default()),
        Opening::Asked,
    ));
    states.push(card);
    let mut menu = shell(80, 24);
    menu.chat_view.bot = Some(BotId("hello".to_string()));
    menu.palette = Some(Palette::default());
    states.push(menu);
    let mut list = shell(80, 24);
    list.chat_view.bot = Some(BotId("hello".to_string()));
    bots_tui::state::open_list(&mut list);
    states.push(list);
    let mut help = shell(80, 24);
    help.chat_view.bot = Some(BotId("hello".to_string()));
    help.help = Some(Help::default());
    states.push(help);
    let mut health = shell(80, 24);
    health.health = Some(bots_tui::state::Health::default());
    states.push(health);
    let mut live = shell(80, 24);
    live.chat_view.bot = Some(BotId("hello".to_string()));
    live.live = Some(bots_tui::state::LiveView::default());
    live.steps.run = Some(Default::default());
    states.push(live);
    // A run at work: a message still out whose run the timeline reports as working, so the
    // working line draws under it with its key.
    let mut working = shell(80, 24);
    working.chat_view.bot = Some(BotId("hello".to_string()));
    working.chat_view.mode = ChatMode::Typing;
    working.chat_view.sending = Some(ChatSending {
        bot: BotId("hello".to_string()),
        text: "is the release ready?".to_string(),
        removed: 0,
        started_at: at("2026-11-25T21:13:54.000Z"),
    });
    working.timelines.generation += 1;
    let generation = working.timelines.generation;
    update(
        &mut working,
        Msg::Shown {
            bot: BotId("hello".to_string()),
            generation,
            outcome: Ok(Read {
                payload: Payload::Timeline(bots_tui::model::TimelinePayload {
                    version: 1,
                    bot_id: "hello".to_string(),
                    transcript: "ok".to_string(),
                    runs: "ok".to_string(),
                    items: "ok".to_string(),
                    truncated: false,
                    entries: vec![bots_tui::model::TimelineEntry::Run(
                        bots_tui::model::RunEntry {
                            at: "2026-11-25T21:13:55.000Z".to_string(),
                            run_id: Some("r1".to_string()),
                            state: "working".to_string(),
                            ..bots_tui::model::RunEntry::default()
                        },
                    )],
                }),
                warning: None,
            }),
        },
    );
    states.push(working);
    // A question open, its card holding the page, and the same question folded back onto it.
    let mut question = waiting_desk();
    question.size = Size { cols: 80, rows: 24 };
    press(&mut question, Key::Alt('n'));
    states.push(question.clone());
    press(&mut question, Key::Ctrl(']'));
    states.push(question);
    // The page of standing permissions open: it lists the standing grants.
    let mut permissions_page = shell(80, 24);
    let effects = bots_tui::update::permissions::open(&mut permissions_page);
    let grant_generation = effects
        .iter()
        .find_map(|effect| match effect {
            Effect::FetchPermissions { generation } => Some(*generation),
            _ => None,
        })
        .expect("opening the page reads the list");
    bots_tui::update::permissions::on_listed(
        &mut permissions_page,
        grant_generation,
        Ok(Read {
            payload: Payload::Permissions(vec![standing_grant()]),
            warning: None,
        }),
    );
    states.push(permissions_page);
    // A permission question open on the conversation page: the screen stands where the input
    // stood, with the command and its place drawn, so its yes is open.
    let mut approval = shell(80, 24);
    approval.chat_view.bot = Some(BotId("digest".to_string()));
    approval.inbox.rows = vec![approval_item()];
    approval.inbox.last_ok_at = Some(approval.now);
    press(&mut approval, Key::Alt('n'));
    // The read of the run behind the question lands, changed nothing, as the loop leaves it.
    update(
        &mut approval,
        Msg::RunShown {
            run_id: "p1".to_string(),
            outcome: Ok(Read {
                payload: Payload::Run(Box::new(bots_tui::model::RunDetail {
                    run_id: "p1".to_string(),
                    ..Default::default()
                })),
                warning: None,
            }),
        },
    );
    bots_tui::layout::chat::card_drawn(&mut approval);
    states.push(approval.clone());
    // The same permission with option 1 chosen: the options fold into one send line.
    press(&mut approval, Key::Char('1'));
    states.push(approval);
    // A conversation of two messages, which the viewer and its search read.
    let conversation = |state: &mut State| {
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.chat.rows = bots_tui::model::Transcript {
            version: 1,
            conversation_id: "hello".to_string(),
            messages: vec![
                bots_tui::model::Message {
                    id: "m1".to_string(),
                    bot_id: "hello".to_string(),
                    role: bots_tui::model::Role::Human,
                    text: "is the release ready?".to_string(),
                    at: "2026-11-25T21:10:00.000Z".to_string(),
                    run_id: None,
                    by: "michel".to_string(),
                },
                bots_tui::model::Message {
                    id: "m2".to_string(),
                    bot_id: "hello".to_string(),
                    role: bots_tui::model::Role::Bot,
                    text: "yes, it is".to_string(),
                    at: "2026-11-25T21:11:00.000Z".to_string(),
                    run_id: Some("r1".to_string()),
                    by: "bot".to_string(),
                },
            ],
        };
    };
    // The whole transcript open in the viewer, its keys over the footer.
    let mut transcript = shell(80, 24);
    conversation(&mut transcript);
    transcript.viewer = Some(0);
    states.push(transcript);
    // The search over the transcript, its line above the composer with its keys.
    let mut search = shell(80, 24);
    conversation(&mut search);
    search.chat_view.mode = ChatMode::Typing;
    search.transcript_search = Some(bots_tui::state::TranscriptSearch {
        query: "release".to_string(),
        typing: true,
        at: 0,
        scroll: 0,
    });
    states.push(search);
    // The command menu open under the input, on the slash that opened it.
    let mut slash = shell(80, 24);
    slash.chat_view.bot = Some(BotId("hello".to_string()));
    slash.chat_view.mode = ChatMode::Typing;
    press(&mut slash, Key::Char('/'));
    states.push(slash);
    for state in &states {
        let mut text = draw(state, 80, 24).join("\n");
        text.push_str(&bots_tui::components::footer_keys::key_line(
            state,
            FooterLine::One,
            80,
        ));
        text.push_str(&bots_tui::components::footer_keys::key_line(
            state,
            FooterLine::Two,
            80,
        ));
        text.push_str(&bots_tui::state::help_lines(state).join("\n"));
        for named in ["Shift+Enter", "Ctrl+Shift+C"] {
            assert!(
                !text.contains(named),
                "a drawn hint names {named:?} in a {:?} state:\n{text}",
                bots_tui::state::context_stack(state)
            );
        }
        // Every key name the same rows carry reads as a plain key that some row of the table
        // binds in some context, so a hint that names a mistyped or unbound key fails here.
        let mut rows = draw(state, 80, 24);
        rows.push(bots_tui::components::footer_keys::key_line(
            state,
            FooterLine::One,
            80,
        ));
        rows.push(bots_tui::components::footer_keys::key_line(
            state,
            FooterLine::Two,
            80,
        ));
        rows.extend(bots_tui::state::help_lines(state));
        for row in &rows {
            let faults = hint_faults(row);
            assert!(
                faults.is_empty(),
                "a drawn row names a key no plain terminal sends or no row binds, in a {:?} state: {}\n{row:?}",
                bots_tui::state::context_stack(state),
                faults.join("; ")
            );
        }
    }
}

/// The scan fails when a hint names a key no row binds, so a mistyped hint cannot pass silent:
/// a chord no row of the table binds in any context is a fault, a key a plain terminal cannot
/// send apart from plainer ones is a fault too, the keys a real hint names are not, a word of a
/// sentence is not read as a key, and a hint the ellipsis cut short is left out.
#[test]
fn a_hint_with_an_unbound_key_is_found() {
    // No row of the table binds Ctrl+Q in any context, so a hint that names it is a fault.
    let faults = hint_faults("Ctrl+Q Fold");
    assert!(
        faults
            .iter()
            .any(|fault| fault.contains("Ctrl+Q") && fault.contains("no row")),
        "the scan finds the unbound chord: {faults:?}"
    );
    // A key a plain terminal cannot send apart from plainer ones is a fault as well.
    let faults = hint_faults("Shift+Enter New line");
    assert!(
        faults.iter().any(|fault| fault.contains("Shift+Enter")),
        "the scan finds the key a plain terminal cannot send: {faults:?}"
    );
    // The keys a real hint names are bound, so the same shape of row without a fault is clean.
    assert!(
        hint_faults("Enter Open · Esc Back · Ctrl+D Exit").is_empty(),
        "bound keys carry no fault"
    );
    // A named word inside a sentence is not a key, and a cut hint is left out.
    assert!(hint_faults("Stop this bot. Enter says yes").is_empty());
    assert!(hint_faults("Ctrl+Sh…").is_empty());
    assert!(hint_faults("↑↓ scroll · PgUp/PgDn pa…").is_empty());
}

/// The shell bands at 80x24 hold the rows the panes do not own.
#[test]
fn shell_snapshot_80x24() {
    let mut state = State { ..shell(80, 24) };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    let drawn = draw(&state, 80, 24);
    for (index, text) in SHELL_80X24 {
        assert_eq!(drawn[index], text, "row {index}");
    }
}

/// The shell bands at 120x40 hold the same rows at the taller size.
#[test]
fn shell_snapshot_120x40() {
    let mut state = State { ..shell(120, 40) };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    let drawn = draw(&state, 120, 40);
    for (index, text) in SHELL_120X40 {
        assert_eq!(drawn[index], text, "row {index}");
    }
}

/// The keys named where the operator looks follow the place that holds them: the list layer names
/// its own keys on its key line, the page's keys are listed in help, and neither names a retired
/// key.
#[test]
fn footer_names_alt_1_4_brackets_help_ctrl_d() {
    let mut state = shell(120, 40);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    bots_tui::state::open_list(&mut state);
    let drawn = draw(&state, 120, 40);
    let line = drawn
        .iter()
        .find(|row| row.contains("move"))
        .unwrap_or_else(|| panic!("the list names no keys:\n{drawn:#?}"));
    for label in ["Enter open", "↑↓ move", "Esc close"] {
        assert!(
            line.contains(label),
            "the list key line omits {label:?}:\n{line}"
        );
    }
    for gone in ["Alt+1..4", "[ ]", "Tab Page"] {
        assert!(
            !line.contains(gone),
            "the list key line names {gone:?}:\n{line}"
        );
    }
    // The page's own keys are listed in help for the same state, and no retired key there either.
    let listed: String = bots_tui::state::help_groups(&state)
        .iter()
        .flat_map(|(_, labels)| labels.iter().copied())
        .collect::<Vec<_>>()
        .join("\n");
    for label in ["Enter Type", "Esc Bots"] {
        assert!(listed.contains(label), "help omits {label:?}:\n{listed}");
    }
    for gone in ["Alt+1..4", "[ ]"] {
        assert!(!listed.contains(gone), "help names {gone:?}:\n{listed}");
    }
}

/// The Enter the list names on its key line opens the page at every width, the list drawn alone
/// included.
#[test]
fn the_panel_footer_names_only_the_enter_that_runs() {
    for (cols, rows) in [(59u16, 24u16), (60, 24), (120, 40)] {
        let mut state = shell(cols, rows);
        state.chat_view.bot = Some(BotId("hello".to_string()));
        bots_tui::state::open_list(&mut state);
        let drawn = draw(&state, cols, rows);
        let line = drawn
            .iter()
            .find(|row| row.contains("Enter open"))
            .unwrap_or_else(|| panic!("{cols}x{rows}: the list names no Enter:\n{drawn:#?}"));
        assert!(line.contains("Esc close"), "{cols}x{rows}: {line}");
        press(&mut state, Key::Enter);
        assert_eq!(
            state.zone,
            bots_tui::state::Zone::Pane,
            "{cols}x{rows}: Enter did not open the page"
        );
        assert!(!state.list_open, "{cols}x{rows}: Enter left the list open");
    }
}
/// The question mark opens the help panel on the Chat tab, Enter runs nothing there, and a second question mark closes it.
#[test]
fn ui_02_question_mark_on_chat_opens_help_and_a_second_closes_it() {
    let mut state = State { ..shell(80, 74) };
    state.chat_view.bot = Some(BotId("hello".to_string()));

    assert!(press(&mut state, Key::Char('?')).is_empty());
    assert!(
        state.help.is_some(),
        "the question mark opened no help panel"
    );
    assert!(
        state.palette.is_none(),
        "the question mark opened the command menu"
    );
    // One key per row makes the list taller than 24 rows hold, so the frame is tall enough for it.
    let drawn = draw(&state, 80, 74).join("\n");
    // The panel carries no title, so the sections only the Chat tab lists are what says whose
    // keys it draws.
    for text in ["All keys here", "Enter Type"] {
        assert!(
            drawn.contains(text),
            "the panel does not draw {text:?}:\n{drawn}"
        );
    }
    // The composer's own theme, health and menu keys follow the page's groups, so paging down
    // reaches the group that closes the list.
    let mut paged = String::new();
    for _ in 0..8 {
        assert!(press(&mut state, Key::PageDown).is_empty());
        paged = draw(&state, 80, 74).join("\n");
        if paged.contains("Command menu") {
            break;
        }
    }
    assert!(
        paged.contains("Command menu"),
        "the panel does not draw the last group:\n{paged}"
    );

    assert!(press(&mut state, Key::Enter).is_empty());
    assert!(state.help.is_some(), "Enter closed the panel");

    assert!(press(&mut state, Key::Char('?')).is_empty());
    assert!(
        state.help.is_none(),
        "a second question mark left the panel open"
    );
}

/// The panel lists the command menu's keys on Activity, Esc closes it, and Ctrl+P still opens the menu.
#[test]
fn ui_02_help_lists_the_menu_and_esc_closes() {
    // The page's help names every group the panel and the composer reach, so the body is tall
    // enough to hold the list whole.
    let mut state = shell(140, 200);
    assert!(press(&mut state, Key::Char('?')).is_empty());
    let drawn = draw(&state, 140, 200).join("\n");
    for text in ["Command menu", "Enter Run"] {
        assert!(
            drawn.contains(text),
            "the panel does not draw {text:?}:\n{drawn}"
        );
    }

    assert!(press(&mut state, Key::Esc).is_empty());
    assert!(state.help.is_none(), "Esc left the panel open");

    press(&mut state, Key::Ctrl('p'));
    assert!(state.palette.is_some(), "Ctrl+P opened no command menu");
}

/// A panel taller than the body hides rows, and the arrows move its list one row at a time.
#[test]
fn ui_02_help_scrolls_when_it_does_not_fit() {
    let mut state = State { ..shell(80, 12) };
    assert!(press(&mut state, Key::Char('?')).is_empty());
    assert_eq!(state.help.as_ref().map(|help| help.scroll), Some(0));

    let drawn = draw(&state, 80, 12);
    let main = bots_tui::layout::frame::body_rect(&state);
    // The panel fills the main pane, so its view is the rows under its rule up to the body's
    // last one.
    let rule = drawn
        .iter()
        .position(|row| {
            let page: String = row.chars().skip(usize::from(main.x)).collect();
            let page = page.trim();
            page.len() > 10 && page.chars().all(|c| c == '\u{2500}')
        })
        .expect("the panel draws its rule");
    let floor = 12 - 2;
    let page_row = |frame: &[String], at: usize| -> String {
        frame[at].chars().skip(usize::from(main.x)).collect()
    };
    let view: Vec<String> = (rule + 1..=floor).map(|at| page_row(&drawn, at)).collect();

    assert!(press(&mut state, Key::Down).is_empty());
    assert_eq!(state.help.as_ref().map(|help| help.scroll), Some(1));
    // The arrow moves the key list one row, so the view loses its first row and gains the next.
    // The last row of each view counts the lines below it, so the keys end one row above it.
    let scrolled = draw(&state, 80, 12);
    let moved: Vec<String> = (rule + 1..=floor)
        .map(|at| page_row(&scrolled, at))
        .collect();
    assert_eq!(
        moved[..moved.len() - 2],
        view[1..view.len() - 1],
        "the arrow does not move the list one row: {moved:#?}"
    );
    assert_ne!(
        moved.last(),
        view.last(),
        "the list holds no row past the view: {moved:#?}"
    );
}

/// The modes that still draw a key bar lead with their chip and first key and name at most five
/// keys. A conversation draws no key bar, so its typing and list modes have no footer to name;
/// the list names its keys on its own key line instead.
#[test]
fn footer_modes_lead_with_chip_and_first_key() {
    // A question long enough that the screen cannot hold it takes the whole window at 60
    // columns and keeps the old frame there.
    let mut review = waiting_desk();
    review.size = Size { cols: 60, rows: 24 };
    review.inbox.rows[1].question = "Should the nightly report keep the full customer list in every message it sends, or only the count of rows that changed since the last run? "
        .repeat(6)
        .trim_end()
        .to_string();
    press(&mut review, Key::Alt('n'));
    press(&mut review, Key::Alt('n'));
    press(&mut review, Key::Char('3'));
    let frame = draw(&review, 60, 24);
    let line = frame[23].trim();
    assert!(line.starts_with("ANSWER    Enter Send No"), "{line}");
    assert!(line.split("    ").skip(1).count() <= 5, "{line}");

    // A run's page draws no key bar: its hints stand over the input, whose prompt stands between
    // two rules.
    let mut run = shell(100, 40);
    run.status.rows.rows[0].bot_id = "hello".into();
    run.chat_view.bot = Some(BotId("hello".into()));
    run.health = Some(bots_tui::state::Health {
        run: Some(Default::default()),
        ..Default::default()
    });
    let frame = draw(&run, 100, 40);
    let joined = frame.join("\n");
    let at = frame
        .iter()
        .position(|row| row.trim_end() == " Ctrl+T shows the steps \u{b7} Esc goes back")
        .unwrap_or_else(|| panic!("no hint row:\n{joined}"));
    let rule = "\u{2500}".repeat(100);
    assert_eq!([&frame[at + 1], &frame[at + 3]], [&rule, &rule], "{joined}");
    assert_eq!(frame[at + 2].trim_end(), " \u{276f}", "{joined}");
    assert!(
        !frame.iter().any(|row| row.starts_with(" RUN ")),
        "{joined}"
    );
}

/// Text ink makes every shortcut stand out from its label. Only the first key leads in bold.
#[test]
fn vr_05_footer_leads_with_its_chip_and_bold_first_key() {
    // A conversation draws no key bar, so the bar is read on the help panel, which keeps the
    // frame and draws its footer through the same code.
    let mut state = State { ..shell(80, 24) };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state.help = Some(Help::default());

    let look = Theme::new(&Options::default()).look();
    let banded = look.banded(|roles| roles.footer_mode);
    let chip = if banded {
        look.role(|roles| roles.footer_mode)
    } else {
        look.role(|roles| roles.footer_mode_flat)
    };
    let primary = look.role(|roles| roles.footer_key_primary);
    let plain = look.role(|roles| roles.footer_key_plain);
    let secondary = look.role(|roles| roles.footer_key_secondary);
    // The primary ink is the page's own text and the secondary ink its one quiet grey.
    let colors = Theme::new(&Options::default()).colors();
    assert_eq!(primary.fg, Some(colors.text), "the first key's ink");
    assert_eq!(plain.fg, Some(colors.text), "the other keys' ink");
    assert!(!plain.add_modifier.contains(Modifier::BOLD), "{plain:?}");
    assert_eq!(secondary.fg, Some(colors.dim), "the label ink");
    assert!(primary.add_modifier.contains(Modifier::BOLD), "{primary:?}");
    assert!(
        !secondary.add_modifier.contains(Modifier::BOLD),
        "{secondary:?}"
    );

    let buffer = drawn_buffer(&state, 80, 24);
    let row: String = (0..80).map(|x| buffer[(x, 23)].symbol()).collect();
    let line = bots_tui::components::footer_keys::bar_line(&state, 79);
    assert_eq!(row.trim_end(), format!(" {line}"), "the status bar");

    // One cell's ink and weights against the role it should draw in.
    let check = |x: u16, want: ratatui::style::Style, part: &str| {
        let cell = &buffer[(x, 23)];
        if cell.symbol().trim().is_empty() {
            return;
        }
        assert_eq!(cell.fg, want.fg.unwrap_or_default(), "{part} at {x}");
        assert_eq!(cell.bg, want.bg.unwrap_or_default(), "{part} at {x}");
        assert_eq!(
            cell.modifier.contains(Modifier::BOLD),
            want.add_modifier.contains(Modifier::BOLD),
            "{part} at {x} carries another weight"
        );
        assert_eq!(
            cell.modifier.contains(Modifier::REVERSED),
            want.add_modifier.contains(Modifier::REVERSED),
            "{part} at {x} carries another weight"
        );
    };

    // The chip stands on its band where the look draws one, and in reverse video where it cannot.
    let mode = line.split("    ").next().expect("the chip word");
    let chip_width = u16::try_from(mode.chars().count() + 2).expect("a width");
    for x in 0..chip_width {
        check(x, chip, "chip");
    }
    for (index, label) in ["↑↓ Scroll", "Esc Back"].iter().enumerate() {
        let at = row
            .find(label)
            .unwrap_or_else(|| panic!("no {label:?}: {row}"));
        let at = u16::try_from(row[..at].chars().count()).expect("a column");
        // The key's width counts characters, not bytes, so a multibyte key reads whole.
        let split = u16::try_from(
            label[..label.find(' ').expect("a key and its words")]
                .chars()
                .count(),
        )
        .expect("a width");
        for x in at..at + u16::try_from(label.chars().count()).expect("a width") {
            let (want, part) = match (index == 0, x < at + split) {
                (true, true) => (primary, "first key"),
                (false, true) => (plain, "later key"),
                _ => (secondary, "label"),
            };
            check(x, want, &format!("{label} {part}"));
        }
    }

    // At truecolor the chip stands on the operator's band, and the review chip on the question
    // band; where no band can draw the chip takes reverse video instead.
    let rgb = Theme::new(&Options {
        tier: bots_tui::style::look::Tier::Rgb,
        ..Options::default()
    })
    .look();
    assert!(
        rgb.banded(|roles| roles.footer_mode),
        "the chip bands at truecolor"
    );
    assert_eq!(
        rgb.role(|roles| roles.footer_mode).bg,
        Some(ratatui::style::Color::Rgb(0x22, 0x1f, 0x1e)),
        "the chip's band"
    );
    assert_eq!(
        rgb.role(|roles| roles.footer_mode_review).bg,
        Some(ratatui::style::Color::Rgb(0x3a, 0x2a, 0x24)),
        "the review chip's band"
    );
    assert!(
        look.role(|roles| roles.footer_mode_flat)
            .add_modifier
            .contains(Modifier::REVERSED),
        "the flat chip reverses where no band draws"
    );
}

/// A narrow footer drops keys from the right, whole keys only, and never the chip; the labels
/// that fit are drawn whole in the line's order.
#[test]
fn ui_24_a_narrow_footer_drops_keys_from_the_right_whole() {
    let mut state = State { ..shell(80, 24) };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    assert_eq!(state.chat_view.mode, ChatMode::Main);

    let narrow = bots_tui::components::footer_keys::key_line(&state, FooterLine::Two, 30);
    assert!(narrow.contains("Ctrl+D Exit"), "at 30 columns: {narrow:?}");
    assert_eq!(
        bots_tui::components::footer_keys::key_line(&state, FooterLine::Two, 40),
        "/ Commands \u{b7} ? Help \u{b7} Ctrl+D Exit"
    );

    // A conversation draws no key bar, so the narrow fit is read on the help panel, which keeps
    // the frame: the chip stays, the keys that fit draw whole, and none is cut.
    state.help = Some(Help::default());
    state.size = Size { cols: 30, rows: 24 };
    let drawn = draw(&state, 30, 24);
    assert_eq!(
        drawn[23].trim_end(),
        format!(
            " {}",
            bots_tui::components::footer_keys::bar_line(&state, 29)
        ),
        "the 30x24 footer is {:?}",
        drawn[23]
    );
    assert!(
        drawn[23].contains("HELP"),
        "the chip stands: {:?}",
        drawn[23]
    );
    // At 24 columns the arrows that only scroll give way first, and the way back stands whole.
    state.size = Size { cols: 24, rows: 24 };
    let drawn = draw(&state, 24, 24);
    assert_eq!(
        drawn[23].trim_end(),
        format!(
            " {}",
            bots_tui::components::footer_keys::bar_line(&state, 23)
        ),
        "the 24x24 footer is {:?}",
        drawn[23]
    );
    assert!(
        drawn[23].contains("HELP"),
        "the chip stands: {:?}",
        drawn[23]
    );
    assert!(
        drawn[23].contains("Esc Back") && !drawn[23].contains("Scroll"),
        "the 24x24 footer drops the wrong key: {:?}",
        drawn[23]
    );
}

/// Below the floor the shell draws the resize line and nothing else.
#[test]
fn too_small_draws_resize_line_only() {
    for (cols, rows) in [(23, 8), (24, 7)] {
        let mut state = shell(cols, rows);
        let drawn = draw(&state, cols, rows);
        assert_eq!(drawn[0].trim_end(), "Too small · Ctrl+D Exit");
        for row in &drawn[1..] {
            assert_eq!(row, "", "at {cols}x{rows}");
        }
        for row in &drawn {
            assert!(!row.contains("Activity"), "at {cols}x{rows}: {row}");
        }
        // The line names the one key the screen binds, and that key quits.
        assert_eq!(
            press(&mut state, Key::Ctrl('d')),
            vec![Effect::Quit { code: 0 }],
            "at {cols}x{rows}"
        );
    }
    for cols in 1..=40u16 {
        for rows in 1..=10u16 {
            if cols >= 24 && rows >= 8 {
                continue;
            }
            let state = shell(cols, rows);
            let drawn = draw(&state, cols, rows);
            let expected = if cols >= 23 {
                "Too small · Ctrl+D Exit"
            } else {
                "Ctrl+D Exit"
            };
            let shown: String = expected.chars().take(usize::from(cols)).collect();
            assert!(
                drawn[0].starts_with(shown.trim_end()),
                "at {cols}x{rows}: {:?}",
                drawn[0]
            );
        }
    }
}

/// An empty Inbox names the keys that still act, but no open or selection keys.
#[test]
fn empty_inbox_footer_omits_list_keys() {
    let state = State { ..shell(80, 24) };
    let drawn = draw(&state, 80, 24);
    let frame = drawn.join("\n");
    // The empty page names the keys that still act on its own key lines.
    for named in ["Tab", "bots list", "every key", "/ Ctrl+P", "commands"] {
        assert!(frame.contains(named), "the page omits {named:?}:\n{frame}");
    }
    for gone in ["Enter Open", "Enter Run", "Alt+1..4"] {
        assert!(!frame.contains(gone), "the page names {gone:?}:\n{frame}");
    }
}

/// The bots list counts the bots in its title, and the conversation draws no count of its own.
#[test]
fn header_draws_bot_count() {
    let mut state = shell(80, 24);
    state.status.rows = bots(3);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    let drawn = draw(&state, 80, 24);
    assert!(
        !drawn.join("\n").contains("3 bots"),
        "the page draws its own count:\n{drawn:#?}"
    );
    bots_tui::state::open_list(&mut state);
    let drawn = draw(&state, 80, 24);
    assert!(
        drawn.iter().any(|row| row == "Bots (3)"),
        "the list draws no count:\n{drawn:#?}"
    );
}

/// A stale read says so on the lists: the bots list's title carries the flag, and the health
/// list names the read the failed one replaced.
#[test]
fn header_draws_stale_age() {
    let mut state = shell(80, 24);
    state.status.rows = bots(3);
    // A failed read after a good one leaves the last good rows standing as the read before it.
    state.status.error = Some("bots: index locked".to_string());
    bots_tui::state::open_list(&mut state);
    let drawn = draw(&state, 80, 24);
    assert!(
        drawn
            .iter()
            .any(|row| row.contains("Bots (3)") && row.contains("stale")),
        "the list title says no stale:\n{drawn:#?}"
    );
    bots_tui::state::close_list(&mut state);
    state.health = Some(bots_tui::state::Health::default());
    let drawn = draw(&state, 80, 24);
    assert!(
        drawn.join("\n").contains("The newest status read failed"),
        "the health list says no stale read:\n{drawn:#?}"
    );
}

/// The health list flags each channel whose listener is down, and nothing while every listener
/// is up; a stale read and a down listener are both said.
#[test]
fn io_13_header_flags_each_down_listener() {
    let mut state = shell(80, 24);
    state.health = Some(bots_tui::state::Health::default());
    state.status.rows.listeners = vec![
        ListenerRow {
            identity: "skilled-scratch/hello".to_string(),
            channel: "telegram".to_string(),
            state: "up".to_string(),
            since: Some("2026-11-25T08:00:00.000Z".to_string()),
        },
        ListenerRow {
            identity: "skilled-scratch/hello".to_string(),
            channel: "slack".to_string(),
            state: "down".to_string(),
            since: None,
        },
        ListenerRow {
            identity: "skilled-scratch/hello".to_string(),
            channel: "signal".to_string(),
            state: "down".to_string(),
            since: None,
        },
        ListenerRow {
            identity: "skilled-scratch/other".to_string(),
            channel: "telegram".to_string(),
            state: "down".to_string(),
            since: None,
        },
    ];
    let drawn = draw(&state, 120, 24);
    let frame = drawn.join("\n");
    // Each down channel stands on its own row, and the up one is left off.
    for channel in ["slack", "signal", "telegram"] {
        assert!(
            frame.contains(&format!("listener down: {channel}")),
            "no row for {channel}:\n{frame}"
        );
    }
    assert!(!frame.contains("listener up"), "{frame}");
    // The row carries the failure ink.
    let buffer = drawn_buffer(&state, 120, 24);
    let row = drawn
        .iter()
        .position(|row| row.contains("listener down: slack"))
        .expect("the listener row is drawn");
    let at = drawn[row].find("listener down: slack").expect("the words");
    let column = drawn[row][..at].chars().count() as u16;
    assert_eq!(
        buffer[(column, row as u16)].fg,
        Theme::new(&Options::default()).colors().error,
        "the listener row carries another ink"
    );

    for listener in &mut state.status.rows.listeners {
        listener.state = "up".to_string();
    }
    let drawn = draw(&state, 120, 24);
    assert!(
        !drawn.join("\n").contains("listener down"),
        "an up listener is flagged:\n{drawn:#?}"
    );

    // A stale read and a down listener are both said.
    state.status.rows.listeners = vec![ListenerRow {
        identity: "skilled-scratch/hello".to_string(),
        channel: "slack".to_string(),
        state: "down".to_string(),
        since: None,
    }];
    state.status.error = Some("bots: index locked".to_string());
    let drawn = draw(&state, 80, 24);
    let frame = drawn.join("\n");
    assert!(frame.contains("The newest status read failed"), "{frame}");
    assert!(frame.contains("listener down: slack"), "{frame}");
}

/// A failed status read keeps the last good rows, and the lists say so: the health list names
/// the read before the failed one, the failure line still draws under the list, and the bots
/// list's title keeps the count with its stale flag.
#[test]
fn header_keeps_the_count_on_error() {
    let mut state = shell(80, 24);
    state.health = Some(bots_tui::state::Health::default());
    state.status = Remote {
        generation: 1,
        ..Remote::default()
    };
    on_fetched(
        &mut state,
        Surface::Status,
        1,
        Ok(Read {
            payload: Payload::Status(bots(3)),
            warning: None,
        }),
    );
    state.status.generation = 2;
    on_fetched(
        &mut state,
        Surface::Status,
        2,
        Err(ReadError {
            kind: FailKind::Exit(1),
            line: "bots: index locked".to_string(),
        }),
    );
    assert_eq!(
        state.status.rows.rows.len(),
        4,
        "the failed read keeps the rows of the last good one"
    );
    let drawn = draw(&state, 80, 24);
    let frame = drawn.join("\n");
    assert!(
        frame.contains("The newest status read failed"),
        "the health list says no stale read:\n{frame}"
    );
    assert!(
        drawn
            .iter()
            .any(|row| row.starts_with("\u{d7} bots: index locked")),
        "the failure line is gone:\n{frame}"
    );
    state.health = None;
    bots_tui::state::open_list(&mut state);
    let drawn = draw(&state, 80, 24);
    assert!(
        drawn
            .iter()
            .any(|row| row.contains("Bots (3)") && row.contains("stale")),
        "the list title keeps no count or no stale flag:\n{drawn:#?}"
    );
}

/// The first quiet footer line draws the first stderr line only, while the failure stands.
#[test]
fn status_row_draws_first_stderr_line() {
    let mut state = shell(80, 24);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state.last_error = Some(StatusLine {
        source: Source::Read(Surface::Inbox),
        text: "bots: index locked\nsecond line".to_string(),
    });
    let drawn = draw(&state, 80, 24);
    let (one, _) = footer_rows(24);
    assert!(
        drawn[one].starts_with("\u{d7} bots: index locked"),
        "{}",
        drawn[one]
    );
    assert!(!drawn.join("\n").contains("second line"));
}

/// The first quiet footer line names the folder, branch and bot while no failure is recorded.
#[test]
fn status_row_is_blank_without_error() {
    let mut state = shell(80, 24);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    let drawn = draw(&state, 80, 24);
    let (one, _) = footer_rows(24);
    assert!(drawn[one].contains("hello"), "{}", drawn[one]);
    assert!(!drawn.join("\n").contains('\u{d7}'), "{}", drawn[one]);
}

/// The status line replaces control characters so a payload cannot move the cursor.
#[test]
fn status_row_strips_control_characters() {
    let mut state = shell(80, 24);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state.last_error = Some(StatusLine {
        source: Source::Read(Surface::Inbox),
        text: "bots: bad\u{1b}[2Jvalue".to_string(),
    });
    let drawn = draw(&state, 80, 24);
    let (one, _) = footer_rows(24);
    assert!(
        drawn[one].starts_with("\u{d7} bots: bad?[2Jvalue"),
        "{}",
        drawn[one]
    );
    for row in &drawn {
        assert!(!row.contains('\u{1b}'), "{row:?}");
    }
}

/// The conversation names no working count, which the activity view says, and no read age, while
/// a failure draws on the first quiet footer line in the failure ink.
#[test]
fn ui_29_the_status_row_names_the_working_count_and_the_read_age() {
    let read_at = at("2026-11-25T21:14:04.000Z");
    let mut state = shell(80, 24);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state.now = read_at + 28_000;
    state.activity = Remote {
        rows: vec![ActivityGroup {
            id: "today".to_string(),
            title: "Today".to_string(),
            rows: vec![
                ActivityRow {
                    bot_id: "hello".to_string(),
                    state: RunState::Working,
                    ..ActivityRow::default()
                },
                ActivityRow {
                    bot_id: "digest".to_string(),
                    state: RunState::Working,
                    ..ActivityRow::default()
                },
                ActivityRow {
                    bot_id: "archive".to_string(),
                    state: RunState::Done,
                    ..ActivityRow::default()
                },
            ],
        }],
        last_ok_at: Some(read_at),
        ..Remote::default()
    };
    let theme = Theme::new(&Options::default());

    let drawn = draw(&state, 80, 24);
    assert!(!drawn[0].contains("Updated"), "{}", drawn[0]);
    assert!(!drawn.join("\n").contains("working"), "{}", drawn[23]);

    state.last_error = Some(StatusLine {
        source: Source::Read(Surface::Activity),
        text: "bots: activity failed".to_string(),
    });
    let buffer = drawn_buffer(&state, 80, 24);
    let (one, _) = footer_rows(24);
    let row: String = (0..80).map(|x| buffer[(x, one as u16)].symbol()).collect();
    assert!(
        row.trim_end().starts_with("\u{d7} bots: activity failed"),
        "{row}"
    );
    let mark = row
        .chars()
        .position(|c| c == '\u{d7}')
        .and_then(|at| u16::try_from(at).ok())
        .expect("the failure mark is drawn");
    assert_eq!(buffer[(mark, one as u16)].fg, theme.colors().error);

    // A screen that has read nothing yet names no age at all.
    state.last_error = None;
    state.activity.last_ok_at = None;
    state.status.last_ok_at = None;
    state.chat.last_ok_at = None;
    let drawn = draw(&state, 80, 24);
    assert!(!drawn[0].contains("read "), "{}", drawn[0]);
    assert!(!drawn.join("\n").contains('\u{d7}'), "{}", drawn[23]);
}

/// The menu lists each command once with its own line, and every entry is drawn in the list under
/// the input as the selection walks to it.
#[test]
fn palette_lists_every_binding() {
    // A shown bot that the status lists, so the menu holds every command that can run there.
    let mut state = with_bot_row(routines_state());
    press(&mut state, Key::Ctrl('p'));
    let entries = bots_tui::state::palette_listed(&state);
    let names: Vec<&str> = entries.iter().map(|entry| entry.command.name()).collect();
    // The commands come first, then the keys of the page in table order.
    assert_eq!(
        names,
        [
            "run",
            "stop",
            "pause",
            "resume",
            "enable",
            "disable",
            "print",
            "bots",
            "health",
            "help",
            "steps",
            "transcript",
            "permissions",
            "edit",
            "rename",
            "fields",
            "refresh",
            "settings",
            "ask",
            "Tab Bots",
            "Ctrl+F Search",
            "Ctrl+O Output",
            "Enter Type",
            "Ctrl+L Redraw",
            "Alt+H Highlight",
            "Ctrl+Z Suspend",
            "Ctrl+N Next question",
            "Ctrl+X Take back",
            "Ctrl+W Close",
            "Esc Bots"
        ]
    );
    for (index, name) in names.iter().enumerate() {
        assert!(
            !names[..index].contains(name),
            "two commands share the name {name:?}"
        );
    }
    // Stop ends the bot's run in flight through the CLI's own verb.
    assert!(
        matches!(entries[1].command, Command::Verb(Verb::Stop)),
        "{:?}",
        entries[1]
    );
    let (cols, rows) = (140u16, 40u16);
    state.size = Size { cols, rows };
    for entry in &entries {
        let drawn = draw(&state, cols, rows);
        // The list's rows start under the input's lower rule and end on the body's last one, and
        // the window follows the picked row, so each entry draws on its own step of the walk.
        let input = drawn
            .iter()
            .position(|row| row.contains("\u{276f} /"))
            .unwrap_or_else(|| panic!("the input shows no slash: {drawn:#?}"));
        let list = drawn[input..=usize::from(rows) - 2].join("\n");
        assert!(
            list.contains(entry.detail.as_str()),
            "the list does not draw {:?}:\n{list}",
            entry.detail
        );
        press(&mut state, Key::Down);
    }
}

/// The menu lists no exit key: an exit takes a second press of the same key, and a run from the
/// menu closes the menu, so an entry could arm the hint and never quit.
#[test]
fn tx_14_the_menu_lists_no_exit_key() {
    for state in [
        with_bot_row(routines_state()),
        activity_two_rows(80, 24),
        shell(80, 24),
    ] {
        let mut state = state;
        press(&mut state, Key::Ctrl('p'));
        let names: Vec<String> = bots_tui::state::palette_listed(&state)
            .iter()
            .map(|entry| entry.command.name().to_string())
            .collect();
        assert!(!names.is_empty());
        assert!(
            !names.iter().any(|name| name.ends_with(" exit")),
            "{names:?}"
        );
    }
}

/// Typing narrows the menu to the commands that match, and the menu's keys are listed in help.
#[test]
fn palette_filters_as_the_operator_types() {
    let mut state = routines_state();
    press(&mut state, Key::Ctrl('p'));
    press(&mut state, Key::Char('p'));
    press(&mut state, Key::Char('a'));
    let palette = state.palette.as_ref().expect("the palette is open");
    assert_eq!(palette.filter, "pa");

    let drawn = draw(&state, 80, 24);
    // The list under the input draws the entries the filter matches and not the ones it drops.
    let input = drawn
        .iter()
        .position(|row| row.contains("\u{276f} /pa"))
        .expect("the input shows the typed letters");
    let list = drawn[input..].join("\n");
    assert!(list.contains("hold its schedule"), "{list}");
    assert!(!list.contains("start a run now"), "{list}");
    // The menu draws no key bar over a conversation, so its keys are read in the help list.
    let listed: String = bots_tui::state::help_groups(&state)
        .iter()
        .flat_map(|(_, labels)| labels.iter().copied())
        .collect::<Vec<_>>()
        .join("\n");
    for label in ["Enter Run", "↑↓ Move", "Esc Back"] {
        assert!(listed.contains(label), "{label}: {listed}");
    }
    press(&mut state, Key::Char(']'));
    let palette = state.palette.as_ref().expect("the palette is open");
    assert_eq!(palette.filter, "pa]");
}

/// Enter runs the command the menu selected, and a menu that lists nothing runs nothing.
#[test]
fn palette_enter_runs_the_selected_action() {
    // A menu the filter empties leaves the palette open on Enter.
    let mut state = shell(80, 24);
    press(&mut state, Key::Ctrl('p'));
    for c in ['z', 'z', 'z'] {
        press(&mut state, Key::Char(c));
    }
    let effects = press(&mut state, Key::Enter);
    assert!(effects.is_empty(), "{effects:?}");
    assert!(state.palette.is_some(), "an empty menu closed on Enter");

    // The panel lists its open command, and Enter on it gives the page the keys.
    let mut panel = shell(80, 24);
    panel.zone = bots_tui::state::Zone::Panel;
    press(&mut panel, Key::Ctrl('p'));
    for c in ['o', 'p', 'e', 'n'] {
        press(&mut panel, Key::Char(c));
    }
    let effects = press(&mut panel, Key::Enter);
    assert!(effects.is_empty(), "{effects:?}");
    assert!(panel.palette.is_none());
    assert_eq!(
        panel.zone,
        bots_tui::state::Zone::Pane,
        "the menu opened no page"
    );

    // A row bound in another context, so the keys lookup finds nothing to run here.
    const ELSEWHERE: &[Row] = &[Row {
        context: Context::Panel,
        key: KeyMatch::Exact(Key::Down),
        when: &[],
        action: Action::MoveDown,
        label: "down move",
        description: "Test row",
        line: FooterLine::One,
    }];
    assert_eq!(
        keys::palette_action_in(
            ELSEWHERE.iter(),
            "down move",
            &[Context::Page, Context::Main],
            &Cond::default()
        ),
        None
    );
}

/// Esc closes the menu and leaves the context it opened from live, whether or not it lists a command.
#[test]
fn palette_esc_closes() {
    let mut state = routines_state();
    press(&mut state, Key::Ctrl('p'));
    let effects = press(&mut state, Key::Esc);
    assert!(effects.is_empty());
    assert!(state.palette.is_none());
    assert_eq!(state.zone, bots_tui::state::Zone::Pane, "Esc left the page");

    press(&mut state, Key::Ctrl('p'));
    assert!(state.palette.is_some());
    let effects = press(&mut state, Key::Ctrl('c'));
    assert!(state.palette.is_none());
    assert!(!effects
        .iter()
        .any(|effect| matches!(effect, Effect::Quit { .. })));
}

/// The menu lists what runs where it was opened: with no bot shown the bots list, the health,
/// help and settings pages, the panel filters and the ask, with a bot shown that bot's verbs as
/// well, and a filter that matches nothing says so.
#[test]
fn ui_08_the_palette_lists_what_runs_here_and_names_a_miss() {
    let mut state = shell(80, 24);
    press(&mut state, Key::Ctrl('p'));
    let listed = bots_tui::state::palette_listed(&state);
    // The keys are entries too, so only the commands beside them are counted here.
    assert_eq!(
        listed
            .iter()
            .map(|entry| entry.command.clone())
            .filter(|command| !matches!(command, Command::Key(_)))
            .collect::<Vec<_>>(),
        vec![
            Command::Bots,
            Command::Health,
            Command::Help,
            Command::Settings,
            Command::Ask,
        ],
        "the menu with no bot lists commands that do not run there: {listed:?}"
    );

    let mut shown = routines_state();
    press(&mut shown, Key::Ctrl('p'));
    let listed = bots_tui::state::palette_listed(&shown);
    assert!(
        listed
            .iter()
            .any(|entry| entry.command == Command::Verb(Verb::Pause)
                && entry.detail == "hold its schedule"),
        "the menu drops the shown bot's verbs: {listed:?}"
    );

    for c in ['z', 'z', 'z'] {
        press(&mut state, Key::Char(c));
    }
    let drawn = draw(&state, 80, 24).join("\n");
    assert!(
        drawn.contains("Nothing matches zzz."),
        "the menu does not name a filter that matches nothing:\n{drawn}"
    );
}

/// The menu names the armed position out of its matches on its title line, and since it is as tall
/// as its content the body it docks in holds every entry. The bots list page keeps the docked
/// panel; on a conversation the menu rides in the list under the input, which draws at most five
/// rows and no counter.
#[test]
fn ui_23_the_palette_fills_the_body_and_counts_the_position() {
    // The bots list page's menu holds the verbs, the commands that open something, the ask and
    // the keys of the list.
    let (cols, rows) = (140u16, 46u16);
    let mut state = with_bot_row(routines_state());
    state.size = Size { cols, rows };
    state.list_open = true;
    press(&mut state, Key::Ctrl('p'));
    let matches = bots_tui::state::palette_listed(&state).len();
    assert_eq!(matches, 26, "the page's menu lists {matches} commands");

    let details: Vec<String> = bots_tui::state::palette_listed(&state)
        .into_iter()
        .map(|entry| entry.detail)
        .collect();
    let drawn = draw(&state, cols, rows);
    let title = drawn
        .iter()
        .position(|row| row.contains("Commands") && row.contains(" of "))
        .expect("the menu names itself");
    assert!(
        drawn[title]
            .trim_end()
            .ends_with(&format!("1 of {matches}")),
        "the title line does not carry the position: {}",
        drawn[title]
    );
    let panel = drawn[title..=usize::from(rows) - 2].join("\n");
    let entries = drawn[title..=usize::from(rows) - 2]
        .iter()
        .filter(|row| details.iter().any(|detail| row.contains(detail.as_str())))
        .count();
    assert_eq!(
        entries, matches,
        "the panel draws {entries} command rows, not {matches}:\n{panel}"
    );

    for c in ['z', 'z', 'z'] {
        press(&mut state, Key::Char(c));
    }
    let drawn = draw(&state, cols, rows);
    let title = drawn
        .iter()
        .position(|row| row.contains("Commands") && row.contains(" of "))
        .expect("the menu names itself");
    assert!(
        drawn[title].trim_end().ends_with("0 of 0"),
        "the title line does not name the empty match: {}",
        drawn[title]
    );
}

/// A slash opens the command menu on Routines, and the confirm line holds the verb until a second Enter
/// sends it, so one stray Enter never acts on the bot.
#[test]
fn ui_07_slash_on_routines_pauses_only_after_a_second_enter() {
    let mut state = routines_state();
    press(&mut state, Key::Char('/'));
    assert!(state.palette.is_some(), "the slash opened no command menu");
    for c in ['p', 'a', 'u', 's', 'e'] {
        press(&mut state, Key::Char(c));
    }

    let effects = press(&mut state, Key::Enter);
    assert!(effects.is_empty(), "{effects:?}");
    let palette = state.palette.as_ref().expect("the menu stays open");
    assert_eq!(
        palette.confirm,
        Some((Verb::Pause, BotId("digest".to_string())))
    );

    let drawn = draw(&state, 80, 24);
    let frame = drawn.join("\n");
    let page = page_text(&state, &drawn);
    for text in [
        "/pause",
        "Pause digest? Its schedule stops until you resume it",
        "bots pause -- digest",
    ] {
        assert!(page.contains(text), "the page holds no {text:?}:\n{frame}");
    }
    // The menu draws no key bar over a conversation, so the confirm line's keys are read in help.
    let listed: String = bots_tui::state::help_groups(&state)
        .iter()
        .flat_map(|(_, labels)| labels.iter().copied())
        .collect::<Vec<_>>()
        .join("\n");
    for text in ["Enter Yes", "Esc Back"] {
        assert!(listed.contains(text), "help lists no {text:?}:\n{listed}");
    }

    let effects = press(&mut state, Key::Enter);
    assert_eq!(
        effects,
        vec![Effect::Verb {
            verb: Verb::Pause,
            bot: BotId("digest".to_string()),
        }]
    );
}

/// A slash typed while the menu is open is filter text, so it opens no second menu and no panel.
#[test]
fn ui_07_slash_is_text_inside_the_menu() {
    let mut state = routines_state();
    press(&mut state, Key::Char('/'));

    let effects = press(&mut state, Key::Char('/'));
    assert!(effects.is_empty(), "{effects:?}");
    let palette = state.palette.as_ref().expect("the menu stays open");
    assert_eq!(palette.filter, "/");
    assert!(state.help.is_none(), "the slash opened the help panel");

    let drawn = draw(&state, 80, 24);
    // The input row draws the slash that opened the menu and the slash typed into it as text.
    assert!(
        drawn.iter().any(|row| row.contains("\u{276f} //")),
        "the input row holds no second slash:\n{}",
        drawn.join("\n")
    );
}

/// A panel too short for the confirm line under its entries gives the line the whole view, so the
/// command the next Enter sends is read whole at the floor size.
#[test]
fn ui_07_a_short_panel_gives_the_confirm_line_the_whole_view() {
    let mut state = routines_state();
    // A body of seven rows holds the menu's head and the confirm line and not one entry, so the
    // line the next key sends takes the whole view and reads whole.
    state.size = Size { cols: 80, rows: 12 };
    press(&mut state, Key::Char('/'));
    for c in ['p', 'a', 'u', 's', 'e'] {
        press(&mut state, Key::Char(c));
    }
    press(&mut state, Key::Enter);

    let palette = state.palette.as_ref().expect("the menu stays open");
    assert_eq!(
        palette.confirm,
        Some((Verb::Pause, BotId("digest".to_string())))
    );

    let drawn = draw(&state, 80, 12);
    let page = page_text(&state, &drawn);
    assert!(
        page.contains("Pause digest? Its schedule stops until you resume it"),
        "the short panel does not draw the whole confirm line: {drawn:#?}"
    );
}

/// A verb command waits on the confirm line, and Enter there sends exactly one verb.
#[test]
fn io_12_pause_on_a_routine_waits_for_confirm_then_sends_pause() {
    let mut state = routines_state();
    press(&mut state, Key::Ctrl('p'));
    for c in ['p', 'a', 'u', 's', 'e'] {
        press(&mut state, Key::Char(c));
    }
    let effects = press(&mut state, Key::Enter);
    assert!(effects.is_empty(), "{effects:?}");
    let palette = state.palette.as_ref().expect("the menu stays open");
    assert_eq!(
        palette.confirm,
        Some((Verb::Pause, BotId("digest".to_string())))
    );

    let frame = draw(&state, 80, 24);
    let page = page_text(&state, &frame);
    assert!(
        page.contains("Pause digest? Its schedule stops until you resume it"),
        "{}",
        frame.join("\n")
    );

    let effects = press(&mut state, Key::Enter);
    assert_eq!(
        effects,
        vec![Effect::Verb {
            verb: Verb::Pause,
            bot: BotId("digest".to_string()),
        }]
    );
    assert!(state.palette.is_none());
}

/// Only Enter confirms a line of the menu, so a letter typed there sends nothing.
#[test]
fn io_12_y_on_the_confirm_line_sends_nothing() {
    let mut state = routines_state();
    press(&mut state, Key::Ctrl('p'));
    for c in ['p', 'a', 'u', 's', 'e'] {
        press(&mut state, Key::Char(c));
    }
    press(&mut state, Key::Enter);

    let effects = press(&mut state, Key::Char('y'));
    assert!(effects.is_empty(), "{effects:?}");
    assert!(state.palette.is_some());
}

/// Esc on the confirm line goes back to the list and sends nothing.
#[test]
fn io_12_esc_on_the_confirm_line_goes_back_and_sends_nothing() {
    let mut state = routines_state();
    press(&mut state, Key::Ctrl('p'));
    for c in ['p', 'a', 'u', 's', 'e'] {
        press(&mut state, Key::Char(c));
    }
    press(&mut state, Key::Enter);

    let effects = press(&mut state, Key::Esc);
    assert!(effects.is_empty(), "{effects:?}");
    let palette = state.palette.as_ref().expect("the menu stays open");
    assert_eq!(palette.confirm, None);

    let effects = press(&mut state, Key::Ctrl('c'));
    assert!(effects.is_empty(), "{effects:?}");
    assert!(state.palette.is_none());
}

/// A read command runs at once: `health` opens the health page with no verb sent, and the panel's
/// `open` gives the page the keys.
#[test]
fn io_12_read_commands_act_at_once() {
    let mut state = with_bot_row(routines_state());
    press(&mut state, Key::Ctrl('p'));
    for c in ['h', 'e', 'a', 'l', 't', 'h'] {
        press(&mut state, Key::Char(c));
    }
    let effects = press(&mut state, Key::Enter);
    assert!(state.palette.is_none());
    assert!(state.health.is_some(), "the health command opened no page");
    assert!(
        !effects
            .iter()
            .any(|effect| matches!(effect, Effect::Verb { .. })),
        "{effects:?}"
    );

    let mut panel = with_bot_row(routines_state());
    panel.zone = bots_tui::state::Zone::Panel;
    press(&mut panel, Key::Ctrl('p'));
    for c in ['o', 'p', 'e', 'n'] {
        press(&mut panel, Key::Char(c));
    }
    press(&mut panel, Key::Enter);
    assert!(panel.palette.is_none());
    assert_eq!(panel.zone, bots_tui::state::Zone::Pane);
}

/// With no bot named the menu lists no verb, so no operator key can act on nothing.
#[test]
fn io_12_no_bot_lists_no_verb() {
    let mut state = shell(80, 24);
    press(&mut state, Key::Ctrl('p'));
    let listed = bots_tui::state::palette_listed(&state);
    assert!(
        !listed
            .iter()
            .any(|entry| matches!(entry.command, Command::Verb(_))),
        "the Activity menu lists a verb with no bot named: {listed:?}"
    );
}

/// A confirm line the frame cannot show whole sends nothing, so a clipped line never acts on the bot.
#[test]
fn io_12_a_confirm_line_that_does_not_fit_sends_nothing() {
    let mut state = long_id_routines_state();
    state.size = Size { cols: 24, rows: 8 };
    press(&mut state, Key::Ctrl('p'));
    for c in ['p', 'a', 'u', 's', 'e'] {
        press(&mut state, Key::Char(c));
    }
    press(&mut state, Key::Enter);
    let palette = state.palette.as_ref().expect("the menu stays open");
    assert_eq!(palette.confirm, Some((Verb::Pause, BotId("a".repeat(60)))));

    let effects = press(&mut state, Key::Enter);
    assert!(
        !effects
            .iter()
            .any(|effect| matches!(effect, Effect::Verb { .. })),
        "a clipped confirm line sent a verb: {effects:?}"
    );
    let effects = press(&mut state, Key::Char('y'));
    assert!(
        !effects
            .iter()
            .any(|effect| matches!(effect, Effect::Verb { .. })),
        "a clipped confirm line sent a verb: {effects:?}"
    );
}

/// A long confirm line wraps inside the full panel, so the whole bot id is read before Enter sends.
#[test]
fn io_12_a_long_confirm_line_wraps_in_the_full_panel() {
    let mut state = long_id_routines_state();
    press(&mut state, Key::Ctrl('p'));
    for c in ['p', 'a', 'u', 's', 'e'] {
        press(&mut state, Key::Char(c));
    }
    press(&mut state, Key::Enter);

    let drawn = draw(&state, 80, 24);
    let page = page_text(&state, &drawn);
    let squeezed: String = page.chars().filter(|c| !c.is_whitespace()).collect();
    assert!(
        squeezed.contains(&"a".repeat(60)),
        "the panel clips the bot id:\n{}",
        drawn.join("\n")
    );

    let effects = press(&mut state, Key::Enter);
    assert_eq!(
        effects,
        vec![Effect::Verb {
            verb: Verb::Pause,
            bot: BotId("a".repeat(60)),
        }]
    );
}

/// The palette blanks the whole body, so no pane cell shows in the columns beside its border.
#[test]
fn ui_23_the_palette_blanks_the_body_beside_it() {
    let mut state = State { ..shell(80, 24) };
    on_fetched(
        &mut state,
        Surface::Inbox,
        0,
        Ok(Read {
            payload: Payload::Inbox(vec![InboxItem {
                id: ItemId("hello".to_string()),
                bot_id: "hello".to_string(),
                question: "Ship the release?".to_string(),
                state: ItemState::Open,
                ..InboxItem::default()
            }]),
            warning: None,
        }),
    );
    press(&mut state, Key::Ctrl('p'));
    assert!(state.palette.is_some(), "the palette did not open");

    let buffer = drawn_buffer(&state, 80, 24);
    // The rows under the title row. The column's title rule runs from the body's left edge to the
    // junction on the first of them, so the left edge is checked from the row under that rule,
    // while the right edge stays blank on it because the rule stops at the junction beside a menu.
    let top = bots_tui::layout::frame::body_rect(&state).y + 1;
    for y in top..=19u16 {
        if y > top {
            assert_eq!(
                buffer[(0, y)].symbol(),
                " ",
                "row {y} draws a pane cell left of the palette"
            );
        }
        assert_eq!(
            buffer[(79, y)].symbol(),
            " ",
            "row {y} draws a pane cell right of the palette"
        );
    }
}

/// Refreshing reads the visible tab now instead of waiting for the next poll.
#[test]
fn io_25_refresh_reads_the_visible_tab_now() {
    let reads = |effects: &[Effect], wanted: Surface| {
        effects.iter().any(|effect| match effect {
            Effect::Fetch { surface, .. } => *surface == wanted,
            Effect::FetchRefresh { reads, .. } => {
                reads.iter().any(|(surface, _)| *surface == wanted)
            }
            _ => false,
        })
    };

    let mut state = shell(80, 24);
    state.next_poll_at = state.now + 60_000;
    let effects = press(&mut state, Key::Char('r'));
    assert!(reads(&effects, Surface::Activity), "{effects:?}");

    let mut inbox = State { ..shell(80, 24) };
    inbox.next_poll_at = inbox.now + 60_000;
    let effects = press(&mut inbox, Key::Char('r'));
    assert!(reads(&effects, Surface::Inbox), "{effects:?}");
}

/// A filter that lands only inside words lists the near matches, arms no row and sends nothing on Enter.
#[test]
fn ui_17_an_inside_word_match_arms_no_row_and_enter_sends_nothing() {
    let mut state = routines_state();
    press(&mut state, Key::Ctrl('p'));
    for c in ['a', 'b', 'l', 'e'] {
        press(&mut state, Key::Char(c));
    }

    let named: Vec<&str> = bots_tui::state::palette_listed(&state)
        .iter()
        .map(|entry| entry.command.name())
        .collect();
    assert_eq!(
        named,
        ["enable", "disable"],
        "the inside-word match drops a verb"
    );
    assert!(
        !bots_tui::state::palette_armed(&state),
        "a match inside a word armed a row"
    );

    // The list under the input draws both near matches, and no row of it is armed.
    let drawn = draw(&state, 80, 24);
    let input = drawn
        .iter()
        .position(|row| row.contains("\u{276f} /able"))
        .expect("the input shows the typed letters");
    let list = drawn[input..].join("\n");
    assert!(list.contains("let it run"), "{list}");
    assert!(list.contains("keep it from running"), "{list}");

    let effects = press(&mut state, Key::Enter);
    assert!(effects.is_empty(), "{effects:?}");
    let palette = state.palette.as_ref().expect("the menu stays open");
    assert_eq!(
        palette.confirm, None,
        "Enter armed a row on a match inside a word"
    );
}

/// An arrow on a list where no row is armed arms the first row without moving, so Enter then runs that row.
#[test]
fn ui_17_an_arrow_arms_the_first_row() {
    let mut state = routines_state();
    press(&mut state, Key::Ctrl('p'));
    for c in ['a', 'b', 'l', 'e'] {
        press(&mut state, Key::Char(c));
    }

    press(&mut state, Key::Down);
    assert!(
        bots_tui::state::palette_armed(&state),
        "the arrow armed no row"
    );
    let palette = state.palette.as_ref().expect("the menu stays open");
    assert_eq!(palette.selected, 0, "the arrow moved the selection");

    press(&mut state, Key::Enter);
    let palette = state.palette.as_ref().expect("the menu stays open");
    assert_eq!(
        palette.confirm,
        Some((Verb::Enable, BotId("digest".to_string())))
    );
}

/// A capital letter matches case-blind. Names that start a word with it rank first, then names
/// that hold it inside a word, then commands that match only in their description, each group in
/// table order.
#[test]
fn ui_17_word_start_matches_rank_first() {
    let mut state = routines_state();
    press(&mut state, Key::Ctrl('p'));
    press(&mut state, Key::Char('E'));

    let named: Vec<&str> = bots_tui::state::palette_listed(&state)
        .iter()
        .map(|entry| entry.command.name())
        .collect();
    assert_eq!(named.first().copied(), Some("enable"), "{named:?}");
    assert!(
        bots_tui::state::palette_armed(&state),
        "a word-start match armed no row"
    );
    // The names holding a word that starts with e rank first, the keys among them; then the names
    // that hold e inside a word; then the commands whose detail alone holds one, and the rest
    // follow.
    assert_eq!(
        named,
        [
            "enable",
            "edit",
            "Enter Type",
            "Esc Bots",
            "pause",
            "resume",
            "disable",
            "health",
            "help",
            "steps",
            "permissions",
            "rename",
            "fields",
            "refresh",
            "settings",
            "Ctrl+F Search",
            "Ctrl+L Redraw",
            "Ctrl+Z Suspend",
            "Ctrl+N Next question",
            "Ctrl+X Take back",
            "Ctrl+W Close",
            "ask",
            "stop",
            "print",
            "bots",
            "transcript"
        ],
        "the matches inside a word do not follow the word-start matches in table order"
    );
}

/// An empty filter arms the top row, and the border carries the position of the row Enter runs.
/// The bots list page keeps the docked panel whose border draws the count; the list under the
/// input draws no counter.
#[test]
fn ui_17_an_empty_filter_arms_the_top_row() {
    let mut state = routines_state();
    state.list_open = true;
    press(&mut state, Key::Ctrl('p'));
    assert!(
        bots_tui::state::palette_armed(&state),
        "the empty filter armed no row"
    );

    let drawn = draw(&state, 80, 24);
    let title = drawn
        .iter()
        .position(|row| row.contains("Commands") && row.contains(" of "))
        .expect("the menu names itself");
    let entries = bots_tui::state::palette_listed(&state).len();
    assert!(
        drawn[title]
            .trim_end()
            .ends_with(&format!("1 of {entries}")),
        "the title line does not carry the position: {}",
        drawn[title]
    );
}

/// One Ctrl+D over an unsent draft draws the long hint, and a second Ctrl+D quits with code 0.
#[test]
fn ui_09_one_ctrl_d_over_a_draft_draws_the_hint_and_a_second_quits() {
    let mut state = State { ..shell(80, 24) };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state.chat_view.mode = ChatMode::Typing;
    state.chat_view.draft = "is the release ready".to_string();

    let effects = press(&mut state, Key::Ctrl('d'));
    assert!(effects.is_empty(), "{effects:?}");
    let drawn = draw(&state, 80, 24).join("\n");
    assert!(
        drawn.contains("Second Ctrl+D quits and drops the unsent draft to hello"),
        "the frame holds no exit hint:\n{drawn}"
    );

    let effects = press(&mut state, Key::Ctrl('d'));
    assert_eq!(effects, vec![Effect::Quit { code: 0 }]);
}

/// Ctrl+C on Activity draws the short hint, and Ctrl+D after it quits with code 0.
#[test]
fn ui_09_ctrl_c_on_activity_draws_the_short_hint() {
    let mut state = shell(80, 24);
    // The hint stands on the first quiet footer line, which a conversation draws under its input.
    state.chat_view.bot = Some(BotId("hello".to_string()));
    let effects = press(&mut state, Key::Ctrl('c'));
    assert!(effects.is_empty(), "{effects:?}");
    let drawn = draw(&state, 80, 24).join("\n");
    assert!(
        drawn.contains("Second Ctrl+C quits"),
        "the frame holds no exit hint:\n{drawn}"
    );

    let effects = press(&mut state, Key::Ctrl('d'));
    assert_eq!(effects, vec![Effect::Quit { code: 0 }]);
}

/// The hint clears on the second tick after the press and on any other key, so a stale hint never quits.
#[test]
fn ui_09_the_hint_clears_on_the_second_tick_and_on_another_key() {
    let mut state = shell(80, 24);
    press(&mut state, Key::Ctrl('d'));
    assert!(state.exit_hint.is_some(), "the exit key drew no hint");

    let now = state.now;
    update(&mut state, Msg::Tick { now: now + 1_000 });
    assert!(state.exit_hint.is_some(), "one tick cleared the hint");
    update(&mut state, Msg::Tick { now: now + 2_000 });
    assert!(state.exit_hint.is_none(), "the second tick kept the hint");

    let effects = press(&mut state, Key::Ctrl('d'));
    assert!(effects.is_empty(), "{effects:?}");
    assert!(state.exit_hint.is_some(), "the exit key drew no hint");

    press(&mut state, Key::Tab);
    assert!(state.exit_hint.is_none(), "another key kept the hint");
    assert_eq!(state.zone, bots_tui::state::Zone::Panel);
}

/// While a send is out the screen ticks every quarter second, and the hint still stands a second
/// after the press, because it ages by the clock and not by the count of ticks.
#[test]
fn tx_07_the_exit_hint_stands_a_second_while_a_send_is_out() {
    let mut state = shell(80, 24);
    state.chat_view.sending = Some(ChatSending {
        bot: BotId("hello".to_string()),
        text: "is the release ready?".to_string(),
        removed: 0,
        started_at: state.now,
    });
    assert_eq!(
        bots_tui::event::tick_interval(bots_tui::state::spinner_moving(&state)),
        std::time::Duration::from_millis(250),
        "a send out does not tick every quarter second"
    );

    let now = state.now;
    press(&mut state, Key::Ctrl('d'));
    assert!(state.exit_hint.is_some(), "the exit key drew no hint");

    for ms in [250_i64, 500, 750, 1_000] {
        update(&mut state, Msg::Tick { now: now + ms });
        assert!(
            state.exit_hint.is_some(),
            "{ms} ms after the press cleared the hint"
        );
    }

    update(&mut state, Msg::Tick { now: now + 1_750 });
    assert!(
        state.exit_hint.is_some(),
        "1750 ms after the press cleared the hint"
    );
    update(&mut state, Msg::Tick { now: now + 2_000 });
    assert!(
        state.exit_hint.is_none(),
        "2000 ms after the press kept the hint"
    );
}

/// The too-small screen keeps its single Ctrl+D, so a screen with no room for the hint still leaves.
#[test]
fn ui_09_too_small_keeps_one_ctrl_d() {
    let mut state = shell(30, 7);
    let effects = press(&mut state, Key::Ctrl('d'));
    assert_eq!(effects, vec![Effect::Quit { code: 0 }]);
    assert!(
        state.exit_hint.is_none(),
        "the too-small screen drew a hint"
    );
}

/// A row too narrow for the long hint takes the short form, which still names the key and the draft.
#[test]
fn ui_09_the_short_form_fits_a_narrow_row() {
    let mut state = State { ..shell(80, 24) };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state.chat_view.mode = ChatMode::Typing;
    state.chat_view.draft = "is the release ready".to_string();
    press(&mut state, Key::Ctrl('d'));

    assert_eq!(
        bots_tui::state::exit_hint_text(&state, 24),
        Some("Ctrl+D again drops draft".to_string())
    );
}

/// `j` typed in a chat draft is text, so it lands in the draft and the pane stays in typing mode.
#[test]
fn ui_26_j_in_a_chat_draft_is_text() {
    let mut state = State { ..shell(80, 24) };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state.chat_view.mode = ChatMode::Typing;
    state.chat_view.draft = "hi ".to_string();
    state.chat_view.caret = state.chat_view.draft.chars().count();

    let effects = press(&mut state, Key::Char('j'));
    assert!(effects.is_empty(), "{effects:?}");
    assert_eq!(
        state.chat_view.draft, "hi j",
        "j did not append to the chat draft"
    );
    assert_eq!(state.chat_view.mode, ChatMode::Typing);
}

/// Asserts one Ctrl+L asks for exactly one redraw and leaves every field of the state as it was.
fn ctrl_l_redraws_and_holds(state: &mut State) {
    let before = state.clone();
    let effects = press(state, Key::Ctrl('l'));
    assert_eq!(
        effects,
        vec![Effect::Redraw],
        "Ctrl+L did not ask for exactly one redraw"
    );
    assert_eq!(*state, before, "Ctrl+L moved the state");
}

/// Ctrl+L in a chat draft, in the open command menu and behind the help panel redraws and moves nothing.
#[test]
fn ui_27_ctrl_l_in_a_draft_changes_no_state() {
    let mut chat = State { ..shell(80, 24) };
    chat.chat_view.bot = Some(BotId("hello".to_string()));
    chat.chat_view.mode = ChatMode::Typing;
    chat.chat_view.draft = "abc".to_string();
    ctrl_l_redraws_and_holds(&mut chat);

    let mut menu = shell(80, 24);
    press(&mut menu, Key::Ctrl('p'));
    assert!(menu.palette.is_some(), "the command menu did not open");
    ctrl_l_redraws_and_holds(&mut menu);

    let mut help = State { ..shell(80, 24) };
    press(&mut help, Key::Char('?'));
    assert!(help.help.is_some(), "the help panel did not open");
    ctrl_l_redraws_and_holds(&mut help);
}

/// The too-small screen binds no Ctrl+L, so the key asks for no redraw there.
#[test]
fn ui_27_too_small_binds_no_ctrl_l() {
    let mut state = shell(30, 7);
    assert!(state.too_small(), "the 30x7 state is not the too-small one");
    let effects = press(&mut state, Key::Ctrl('l'));
    assert!(effects.is_empty(), "{effects:?}");
}

/// Ctrl+Z in a chat draft asks for exactly one suspend and moves nothing, and the too-small
/// screen binds no Ctrl+Z.
#[test]
fn ui_32_ctrl_z_changes_no_state() {
    let mut chat = State { ..shell(80, 24) };
    chat.chat_view.bot = Some(BotId("hello".to_string()));
    chat.chat_view.mode = ChatMode::Typing;
    chat.chat_view.draft = "abc".to_string();
    let before = chat.clone();
    let effects = press(&mut chat, Key::Ctrl('z'));
    assert_eq!(
        effects,
        vec![Effect::Suspend],
        "Ctrl+Z did not ask for exactly one suspend"
    );
    assert_eq!(chat, before, "Ctrl+Z moved the state");

    let mut small = shell(30, 7);
    assert!(small.too_small(), "the 30x7 state is not the too-small one");
    let effects = press(&mut small, Key::Ctrl('z'));
    assert!(effects.is_empty(), "{effects:?}");
}

/// An activity state at a size with two done runs of `digest` and `audit`, the second selected,
/// whose actor and schedule only the detail page draws.
fn activity_two_rows(cols: u16, rows: u16) -> State {
    let mut state = shell(cols, rows);
    let group = ActivityGroup {
        id: "today".to_string(),
        title: "Today".to_string(),
        rows: vec![
            ActivityRow {
                bot_id: "digest".to_string(),
                state: RunState::Done,
                at: "2026-11-25T21:00:00.000Z".to_string(),
                run_id: Some("r1".to_string()),
                ..ActivityRow::default()
            },
            ActivityRow {
                bot_id: "audit".to_string(),
                state: RunState::Done,
                at: "2026-11-25T21:10:00.000Z".to_string(),
                actor: Some("night-shift".to_string()),
                run_id: Some("r2".to_string()),
                ..ActivityRow::default()
            },
        ],
    };
    state.activity.rows = vec![group];
    state.activity.last_ok_at = Some(state.now);
    state
}

/// Marks the selected `audit` row of `activity_two_rows` as failed with a reason, and adds the
/// status row that makes `audit` a chat bot whose last run failed.
fn with_failed_audit(mut state: State) -> State {
    let row = &mut state.activity.rows[0].rows[1];
    row.state = RunState::Failed;
    row.reason = Some("timeout".to_string());
    row.detail = Some("budget".to_string());
    state.status.rows.rows.push(StatusRow {
        kind: "bot".to_string(),
        bot_id: "audit".to_string(),
        last_run: Some(StatusLastRun {
            run_id: Some("r2".to_string()),
            dispatched_at: Some("2026-11-25T21:10:00.000Z".to_string()),
            exit_reason: Some("timeout".to_string()),
            exit_class: Some("budget".to_string()),
        }),
        ..StatusRow::default()
    });
    // The shown bot is the one whose failed run the ask key names.
    state.chat_view.bot = Some(BotId("audit".to_string()));
    state
}

/// Every key row carries a description for the help panel.
#[test]
fn tx_09_every_key_row_has_a_description() {
    for row in keys::rows() {
        assert!(
            !row.description.trim().is_empty(),
            "the {:?} row {:?} has no description",
            row.context,
            row.label
        );
    }
}

/// Help on the Chat tab draws the Ctrl+J row with words saying it adds a new line to the draft,
/// one key per row with its description beside it.
#[test]
fn tx_09_help_on_chat_describes_ctrl_j() {
    let mut state = State { ..shell(100, 80) };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    press(&mut state, Key::Char('?'));
    let drawn = draw(&state, 100, 80);
    let row = drawn
        .iter()
        .find(|row| row.contains("Ctrl+J New line"))
        .unwrap_or_else(|| panic!("no Ctrl+J row:\n{}", drawn.join("\n")));
    assert!(row.contains("Add a new line to the draft"), "{row}");
    assert!(!row.contains("Ctrl+K"), "two keys share a row: {row}");
}

/// Each help row holds one key, still grouped under the headings, and a narrow panel wraps the
/// description under its key rather than cutting it.
#[test]
fn tx_09_one_row_per_key_grouped_and_wrapped_when_narrow() {
    use bots_tui::layout::palette::{help_rows, HelpRow};
    let mut state = shell(80, 24);
    state.chat_view.bot = Some(BotId("hello".to_string()));
    let rows = help_rows(&state, 78);
    assert!(rows.contains(&HelpRow::Section("Typing a message".to_string())));
    // The nine keys that open the list carry their own words, so the groups under them are read.
    for (heading, labels) in bots_tui::state::help_groups(&state).into_iter().skip(1) {
        let start = rows
            .iter()
            .position(|row| matches!(row, HelpRow::Section(name) if *name == heading))
            .unwrap_or_else(|| panic!("no group {heading:?}"));
        let rows = &rows[start + 1..];
        let end = rows
            .iter()
            .position(|row| matches!(row, HelpRow::Section(_)))
            .unwrap_or(rows.len());
        let rows = &rows[..end];
        for label in labels {
            let at = rows
                .iter()
                .position(|row| matches!(row, HelpRow::Keys(text) if text.starts_with(label)))
                .unwrap_or_else(|| panic!("no row holds {label:?}: {rows:#?}"));
            // The description starts beside the key and wraps under its own column.
            let mut words = match &rows[at] {
                HelpRow::Keys(text) => text[label.len()..].trim().to_string(),
                _ => String::new(),
            };
            for row in &rows[at + 1..] {
                match row {
                    HelpRow::Keys(text) if text.starts_with(&" ".repeat(24)) => {
                        words.push(' ');
                        words.push_str(text.trim());
                    }
                    _ => break,
                }
            }
            // One label can name keys that do different things, so the words are whole when they
            // are those of any row with the label.
            let whole = words == keys::description_of(label)
                || keys::rows().any(|row| row.label == label && row.description == words);
            assert!(whole, "{heading}: {label:?} says {words:?}");
        }
    }
    let narrow = help_rows(&state, 30);
    let at = narrow
        .iter()
        .position(
            |row| matches!(row, HelpRow::Keys(text) if text.trim_start() == "Ctrl+J New line"),
        )
        .unwrap_or_else(|| panic!("{narrow:#?}"));
    let rest: String = narrow[at + 1..]
        .iter()
        .take_while(|row| matches!(row, HelpRow::Keys(text) if text.starts_with("  ")))
        .map(|row| match row {
            HelpRow::Keys(text) => text.trim().to_string(),
            _ => String::new(),
        })
        .collect::<Vec<String>>()
        .join(" ");
    assert_eq!(rest, keys::description_of("Ctrl+J New line"));
}

/// The help panel still scrolls with the same keys, to the last row and back.
#[test]
fn tx_09_help_still_scrolls_to_its_last_row() {
    let mut state = State { ..shell(80, 24) };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    press(&mut state, Key::Char('?'));
    for _ in 0..200 {
        press(&mut state, Key::Down);
    }
    let bottom = draw(&state, 80, 24).join("\n");
    assert!(bottom.contains("Esc Back"), "{bottom}");
    press(&mut state, Key::PageUp);
    for _ in 0..200 {
        press(&mut state, Key::Up);
    }
    assert_eq!(state.help.as_ref().map(|help| help.scroll), Some(0));
}

/// At 80 columns the help scroll stops on the panel's own last page, so the first Up after
/// the end moves the rows at once.
#[test]
fn tx_09_the_help_scroll_ends_on_the_drawn_last_page() {
    let mut state = State { ..shell(80, 24) };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    press(&mut state, Key::Char('?'));
    for _ in 0..200 {
        press(&mut state, Key::Down);
    }
    let end = draw(&state, 80, 24);
    press(&mut state, Key::Up);
    assert_ne!(
        draw(&state, 80, 24),
        end,
        "the first Up after the end moved nothing"
    );
}

/// The names the open menu lists, in order.
fn menu_names(state: &State) -> Vec<String> {
    bots_tui::state::palette_listed(state)
        .iter()
        .map(|entry| entry.command.name().to_string())
        .collect()
}

/// Types a filter into the open menu.
fn type_filter(state: &mut State, text: &str) {
    for c in text.chars() {
        press(state, Key::Char(c));
    }
}

/// Enter on refresh in the menu does what the key does on the page, where no bot is shown and
/// the letter is free to read again.
#[test]
fn tx_14_r_refresh_from_the_menu_runs_as_the_key_does() {
    let mut by_key = inbox_with_item();
    let mut by_menu = by_key.clone();
    let key_effects = press(&mut by_key, Key::Char('r'));
    press(&mut by_menu, Key::Ctrl('p'));
    type_filter(&mut by_menu, "refresh");
    let menu_effects = press(&mut by_menu, Key::Enter);
    // Opening the menu reads the grants it offers to revoke, which the key never opens, so the
    // refresh behind the menu finds that read in flight and leaves out its own. That read and its
    // bookkeeping are the one difference left.
    let without_grants = |effects: Vec<bots_tui::state::Effect>| -> Vec<bots_tui::state::Effect> {
        effects
            .into_iter()
            .filter(|effect| !matches!(effect, bots_tui::state::Effect::FetchGrants { .. }))
            .collect()
    };
    assert_eq!(without_grants(menu_effects), without_grants(key_effects));
    by_menu.grants = by_key.grants.clone();
    by_menu.grants_read_at = by_key.grants_read_at;
    assert_eq!(by_menu, by_key);
}

/// A label that names several keys, and the keys that open the menu itself, are not entries,
/// because one Enter cannot press several keys.
#[test]
fn tx_14_multi_key_labels_and_the_menu_keys_are_not_listed() {
    // The page of a shown bot binds the detail key, so the menu lists it.
    let mut state = activity_two_rows(80, 14);
    state.chat_view.bot = Some(BotId("audit".to_string()));
    press(&mut state, Key::Ctrl('p'));
    let names = menu_names(&state);
    for name in [
        "Alt+1..4 tabs",
        "[ ] cycle",
        "↑↓ jk select",
        "PgUp/PgDn page",
        "/ commands",
        "Ctrl+P commands",
    ] {
        assert!(
            !names.iter().any(|listed| listed == name),
            "{name:?} listed: {names:?}"
        );
    }
    for name in ["Enter Type", "refresh", "help", "fields"] {
        assert!(
            names.iter().any(|listed| listed == name),
            "{name:?} missing: {names:?}"
        );
    }
    // The ? key stands as the key of the help entry, so one Enter still presses one key.
    let listed = bots_tui::state::palette_listed(&state);
    let help = listed
        .iter()
        .find(|entry| entry.command == Command::Help)
        .expect("the help entry is listed");
    assert_eq!(
        help.key,
        Some("?"),
        "the help entry names its key: {help:?}"
    );
}

/// On the Chat tab the menu lists the six verbs, then `print` as the seventh entry, then the main
/// rows of that tab, and Enter type starts a draft.
#[test]
fn tx_14_chat_lists_its_main_rows_and_enter_type_starts_a_draft() {
    let mut state = State { ..shell(80, 24) };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    press(&mut state, Key::Ctrl('p'));
    let names = menu_names(&state);
    assert_eq!(
        names[..7],
        ["run", "stop", "pause", "resume", "enable", "disable", "print"],
        "{names:?}"
    );
    assert!(!names.iter().any(|name| name == "b bot"), "{names:?}");
    type_filter(&mut state, "type");
    assert_eq!(menu_names(&state)[0], "Enter Type");
    press(&mut state, Key::Enter);
    assert_eq!(state.chat_view.mode, ChatMode::Typing);
}

/// The cells of the drawn row holding `word` from the column where `word` starts, at a look.
fn word_cells(state: &State, options: &Options, word: &str) -> Vec<(String, bool)> {
    let mut terminal = Terminal::new(TestBackend::new(80, 24)).expect("the test terminal opens");
    terminal
        .draw(|frame| screens::draw(frame, state, options))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer().clone();
    for y in 0..24u16 {
        let line: String = (0..80u16).map(|x| buffer[(x, y)].symbol()).collect();
        if let Some(at) = line.find(&format!(" {word} ")) {
            let start = line[..at + 1].chars().count() as u16;
            return (0..word.chars().count() as u16)
                .map(|dx| {
                    let cell = &buffer[(start + dx, y)];
                    (
                        cell.symbol().to_string(),
                        cell.modifier.contains(Modifier::BOLD),
                    )
                })
                .collect();
        }
    }
    panic!("no row draws {word:?}");
}

/// The filter pa draws the p and a of pause in bold, and the rest of the name plain, in color,
/// mono and ascii. The picked row draws in the picked style over its whole width, so the arrow
/// walks the pick to the second match and the letters read on the pause row beside it.
#[test]
fn tx_20_the_filter_pa_bolds_the_p_and_a_of_pause() {
    let mut state = routines_state();
    press(&mut state, Key::Ctrl('p'));
    type_filter(&mut state, "pa");
    press(&mut state, Key::Down);
    for options in [
        Options::default(),
        Options {
            mono: true,
            ..Options::default()
        },
        Options {
            ascii: true,
            ..Options::default()
        },
    ] {
        let cells = word_cells(&state, &options, "pause");
        let bold: Vec<bool> = cells.iter().map(|(_, bold)| *bold).collect();
        assert_eq!(
            bold,
            [true, true, false, false, false],
            "{options:?}: {cells:?}"
        );
    }
}

/// A match inside a word bolds the letters where it lands, and an empty filter bolds nothing.
#[test]
fn tx_20_an_inside_match_bolds_its_letters_and_no_filter_bolds_none() {
    let mut state = routines_state();
    press(&mut state, Key::Ctrl('p'));
    type_filter(&mut state, "sum");
    let cells = word_cells(&state, &Options::default(), "resume");
    let bold: Vec<bool> = cells.iter().map(|(_, bold)| *bold).collect();
    assert_eq!(bold, [false, false, true, true, true, false], "{cells:?}");

    let mut open = routines_state();
    press(&mut open, Key::Ctrl('p'));
    for word in ["pause", "resume"] {
        let cells = word_cells(&open, &Options::default(), word);
        assert!(cells.iter().all(|(_, bold)| !bold), "{word}: {cells:?}");
    }
}

/// An entry bolds the letters of the word the filter starts. A filter that matches one entry
/// leaves it picked on the list under the input, where the picked row draws in the picked style
/// over its whole width, so the letters read on the bots list page, which keeps the docked panel.
#[test]
fn tx_20_a_key_label_bolds_the_word_the_filter_starts() {
    let mut state = routines_state();
    state.list_open = true;
    press(&mut state, Key::Ctrl('p'));
    type_filter(&mut state, "ref");
    let cells = word_cells(&state, &Options::default(), "refresh");
    let bold: Vec<bool> = cells.iter().map(|(_, bold)| *bold).collect();
    assert_eq!(
        bold,
        [true, true, true, false, false, false, false],
        "{cells:?}"
    );
}

/// A routines state with two routines, the second selected, whose last run is a row on Activity.
fn routines_with_runs(cols: u16, rows: u16) -> State {
    let mut state = State {
        ..shell(cols, rows)
    };
    state.routines.rows = ["digest", "audit"]
        .iter()
        .enumerate()
        .map(|(n, bot)| Routine {
            bot_id: BotId((*bot).to_string()),
            last_run: Some(LastRun {
                run_id: format!("r{n}"),
                ..LastRun::default()
            }),
            ..Routine::default()
        })
        .collect();
    state.routines.last_ok_at = Some(state.now);
    let group = ActivityGroup {
        id: "today".to_string(),
        title: "Today".to_string(),
        rows: ["digest", "audit"]
            .iter()
            .enumerate()
            .map(|(n, bot)| ActivityRow {
                bot_id: (*bot).to_string(),
                state: RunState::Done,
                run_id: Some(format!("r{n}")),
                ..ActivityRow::default()
            })
            .collect(),
    };
    state.activity.rows = vec![group];
    state.activity.last_ok_at = Some(state.now);
    state
}

/// With no drill pending Esc opens the bots list on Activity, Routines and Inbox, and a second Esc
/// closes it again and leaves the page as it was.
#[test]
fn tx_24_esc_with_no_drill_opens_the_list() {
    let mut inbox = inbox_with_item();
    inbox.size = Size { cols: 59, rows: 24 };
    for mut state in [activity_two_rows(59, 24), routines_with_runs(59, 24), inbox] {
        // On a page drawn alone Esc opens the list over it and does nothing else.
        let before = state.clone();
        assert!(press(&mut state, Key::Esc).is_empty());
        assert_eq!(
            state,
            State {
                zone: bots_tui::state::Zone::Panel,
                list_open: true,
                ..before.clone()
            }
        );
        // With the list open and no filter on, a second Esc closes it again.
        assert!(press(&mut state, Key::Esc).is_empty());
        assert_eq!(state, before);
    }
}

/// A wheel step under the flag, as the event source maps it.
fn wheel(state: &mut State, up: bool) -> Vec<Effect> {
    state.mouse = true;
    update(state, Msg::Wheel { up })
}

/// The wheel walks the menu's entries, and the confirm line holds it still.
#[test]
fn tx_26_the_wheel_walks_the_menu_and_stops_at_the_confirm_line() {
    let mut state = routines_state();
    press(&mut state, Key::Ctrl('p'));
    wheel(&mut state, false);
    assert_eq!(
        state.palette.as_ref().map(|palette| palette.selected),
        Some(1)
    );
    press(&mut state, Key::Enter);
    assert!(state
        .palette
        .as_ref()
        .is_some_and(|palette| palette.confirm.is_some()));
    let before = state.palette.clone();
    wheel(&mut state, false);
    assert_eq!(state.palette, before);
}

/// The header line holds counts and no targets, so a click anywhere on it selects no tab.
#[test]
fn tx_26_a_click_on_the_header_line_selects_nothing() {
    let mut state = shell(80, 24);
    state.mouse = true;
    let before = state.clone();
    for column in [1, 8, 20, 40, 79] {
        update(&mut state, Msg::Click { column, row: 0 });
        assert_eq!(state, before, "a click at {column} changed the screen");
    }
}

/// A wheel step under an open detail moves nothing: the page has nothing to scroll and the list
/// under it keeps its row.
#[test]
fn tx_26_the_wheel_rests_under_an_open_detail() {
    let mut state = activity_two_rows(80, 14);
    press(&mut state, Key::Char('d'));
    let before = state.clone();
    wheel(&mut state, true);
    wheel(&mut state, false);
    state.mouse = before.mouse;
    assert_eq!(state, before);
}

/// Help names the wheel and the click only while the flag is on.
#[test]
fn tx_26_help_names_the_mouse_only_under_the_flag() {
    let mut state = shell(140, 200);
    press(&mut state, Key::Char('?'));
    assert!(!draw(&state, 140, 200).join("\n").contains("wheel scroll"));
    state.mouse = true;
    let drawn = draw(&state, 140, 200).join("\n");
    assert!(drawn.contains("wheel scroll"), "{drawn}");
    assert!(drawn.contains("click select"), "{drawn}");
    // The key that selects text past the capture is the terminal's own.
    assert!(drawn.contains("Shift-drag native select"), "{drawn}");
    state.select = bots_tui::keys::SelectKey::Fn;
    let drawn = draw(&state, 140, 200).join("\n");
    assert!(drawn.contains("Fn-drag native select"), "{drawn}");
}

/// Opens the conversation's fields from the menu, since a letter on the page is text.
fn open_fields(state: &mut State) -> Vec<Effect> {
    press(state, Key::Ctrl('p'));
    type_filter(state, "fields");
    press(state, Key::Enter)
}

/// A left click at one cell under the flag, as the event source maps it.
fn click(state: &mut State, column: u16, row: u16) -> Vec<Effect> {
    state.mouse = true;
    let effects = update(state, Msg::Click { column, row });
    bots_tui::layout::chat::card_drawn(state);
    state.footer_unseen = false;
    effects
}

/// The first frame row from `from` down whose text holds the words, with the column they start at.
fn cell_of(frame: &[String], from: usize, words: &str) -> (u16, u16) {
    for (row, line) in frame.iter().enumerate().skip(from) {
        if let Some(at) = line.find(words) {
            let column = line[..at].chars().count();
            return (column as u16, row as u16);
        }
    }
    panic!("no row from {from} holds {words:?}:\n{}", frame.join("\n"));
}

/// On the page the menu docks the chat fields above the chat input at every width, `d` or `Esc`
/// closes them and the frame is the one before, and while a message is typed `d` is a letter.
#[test]
fn tx_03_d_on_the_chat_tab_docks_the_chat_fields_and_d_or_esc_closes_them() {
    for (cols, rows) in [(80, 24), (140, 40)] {
        let mut state = State {
            ..shell(cols, rows)
        };
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.chat.last_ok_at = Some(state.now);
        let before = draw(&state, cols, rows).join("\n");
        assert!(!before.contains("default bot"), "{cols}: {before}");
        for close in [Key::Char('d'), Key::Esc] {
            assert!(open_fields(&mut state).is_empty());
            assert_eq!(
                bots_tui::state::context_stack(&state),
                vec![Context::Detail],
                "{cols}: the menu did not open the fields"
            );
            let open = draw(&state, cols, rows);
            let joined = open.join("\n");
            for field in [
                "Detail",
                "conversation  hello",
                "default bot   hello",
                "messages",
            ] {
                assert!(joined.contains(field), "{cols}: no {field:?}:\n{joined}");
            }
            // The fields dock in the lower half of the page.
            let at = open
                .iter()
                .position(|line| line.contains("default bot"))
                .expect("the fields draw");
            assert!(
                at > rows as usize / 2,
                "{cols}: the fields are not docked:\n{joined}"
            );
            // No row of keys stands on this page, so the panel's title names its own way back.
            let title = open
                .iter()
                .position(|line| line.contains("Detail"))
                .unwrap_or_else(|| panic!("{cols}: no panel title:\n{joined}"));
            assert!(open[title].contains("Esc Back"), "{cols}:\n{joined}");
            // The composer keeps its rows under the open panel.
            let input = open
                .iter()
                .position(|line| line.trim_end() == " \u{276f}")
                .unwrap_or_else(|| panic!("{cols}: the composer is covered:\n{joined}"));
            assert!(
                title < input,
                "{cols}: the fields do not stand above the composer:\n{joined}"
            );
            assert!(press(&mut state, close).is_empty());
            assert_eq!(
                bots_tui::state::context_stack(&state),
                vec![Context::Page, Context::Main],
                "{cols}: {close:?} did not close the fields"
            );
            assert_eq!(draw(&state, cols, rows).join("\n"), before, "{cols}");
        }
    }

    // With no bot chosen the fields have no conversation to describe, so `d` opens nothing.
    let mut none = State { ..shell(80, 24) };
    press(&mut none, Key::Char('d'));
    assert_eq!(
        bots_tui::state::context_stack(&none),
        vec![Context::Page, Context::Main],
        "d opened the fields with no bot chosen"
    );

    let mut typing = State { ..shell(80, 24) };
    typing.chat_view.bot = Some(BotId("hello".to_string()));
    typing.chat_view.mode = ChatMode::Typing;
    press(&mut typing, Key::Char('d'));
    assert_eq!(typing.chat_view.draft, "d");
    assert_ne!(
        bots_tui::state::context_stack(&typing),
        vec![Context::Detail]
    );
}

/// On a short body the fields panel and help dock above the chat input and take only the rows
/// left, and the command menu rides in the list under the input, so the input is never covered
/// and nothing of the menu stands over it.
#[test]
fn tx_03_on_a_short_body_a_panel_docks_above_the_chat_input() {
    for (cols, rows) in [(92u16, 12u16), (80, 10), (140, 8), (160, 8), (80, 24)] {
        for (panel, key, mark) in [
            ("fields", None, "Detail"),
            ("menu", Some(Key::Char('/')), "start a run now"),
            ("help", Some(Key::Char('?')), "Help"),
        ] {
            let mut state = State {
                ..shell(cols, rows)
            };
            state.chat_view.bot = Some(BotId("hello".to_string()));
            state.chat.last_ok_at = Some(state.now);
            match key {
                Some(key) => press(&mut state, key),
                None => open_fields(&mut state),
            };
            assert_ne!(
                bots_tui::state::context_stack(&state),
                vec![Context::Page, Context::Main],
                "{panel} at {cols}x{rows} did not open"
            );
            let frame = draw(&state, cols, rows);
            let joined = frame.join("\n");
            let status = usize::from(rows) - 1;
            // The menu types its slash into the input row. Help takes the page from the
            // conversation, so its input keeps the placeholder; under the fields it stands empty.
            let holds_input = |line: &String| match panel {
                "menu" => line.contains("\u{276f} /"),
                "help" => line.contains("\u{276f} Message hello"),
                _ => line.trim_end() == " \u{276f}",
            };
            let input = frame[..status]
                .iter()
                .rposition(holds_input)
                .unwrap_or_else(|| {
                    panic!("the {panel} at {cols}x{rows} covered the input:\n{joined}")
                });
            assert!(input >= 2, "{panel} at {cols}x{rows}:\n{joined}");
            // On a short body the panel's first line stands above the input wherever it shows,
            // and the menu's list stands under it.
            if rows > 12 {
                continue;
            }
            if let Some(top) = frame.iter().position(|line| line.contains(mark)) {
                if panel == "menu" {
                    assert!(
                        top > input,
                        "the {panel} at {cols}x{rows} stands over the input:\n{joined}"
                    );
                } else {
                    assert!(
                        top < input,
                        "the {panel} at {cols}x{rows} is under the input:\n{joined}"
                    );
                }
            } else {
                assert!(
                    rows <= 10,
                    "the {panel} at {cols}x{rows} drew no row to mark:\n{joined}"
                );
            }
            assert!(
                !frame.iter().any(|line| line.contains("\u{276f}Detail")),
                "a stray prompt beside the {panel} at {cols}x{rows}:\n{joined}"
            );
        }
    }
}

/// A status read that names the checkout keeps the screen to this repository: another
/// repository's bot draws nowhere, Activity is empty, Chat shows the no-bot state and no
/// transcript read is issued.
#[test]
fn tx_26_only_this_checkouts_bots_draw_and_chat() {
    let mut state = State {
        checkout: Some("/r/mine".to_string()),
        ..shell(140, 30)
    };
    state.status = Default::default();
    state.activity.generation = 1;
    let foreign_run = ActivityGroup {
        id: "today".to_string(),
        title: "Today".to_string(),
        rows: vec![ActivityRow {
            bot_id: "hello".to_string(),
            identity: "skilled-scratch/bots-live-consumer".to_string(),
            state: RunState::Done,
            run_id: Some("f1".to_string()),
            at: "2026-11-25T21:00:00.000Z".to_string(),
            ..ActivityRow::default()
        }],
    };
    update(
        &mut state,
        Msg::Fetched {
            surface: Surface::Activity,
            generation: 1,
            outcome: Ok(Read {
                payload: Payload::Activity(vec![foreign_run]),
                warning: None,
            }),
        },
    );
    let payload: StatusPayload = serde_json::from_str(
        r#"{
            "version": 1,
            "updatedAt": "2026-11-25T21:13:52.000Z",
            "rows": [{"kind": "bot", "identity": "skilled-scratch/bots-live-consumer",
                      "botId": "hello", "path": "/gone/bots-live-consumer"}],
            "checkout": {"identity": "own/mine", "bots": []}
        }"#,
    )
    .expect("the status payload parses");
    state.status.generation = 1;
    let effects = update(
        &mut state,
        Msg::Fetched {
            surface: Surface::Status,
            generation: 1,
            outcome: Ok(Read {
                payload: Payload::Status(payload),
                warning: None,
            }),
        },
    );
    assert!(
        !effects.iter().any(|effect| matches!(
            effect,
            Effect::Fetch {
                surface: Surface::Chat,
                ..
            }
        )),
        "a transcript read was issued: {effects:?}"
    );
    assert_eq!(state.chat_view.bot, None);
    assert!(bots_tui::state::chat_bots(&state).is_empty());
    // With no bot of its own the page is the check page that says how to set one up.
    let chat = draw(&state, 140, 30).join("\n");
    assert!(chat.contains("No bot in this repository yet."), "{chat}");
    assert!(
        !chat.contains("hello"),
        "another repository's bot drew:\n{chat}"
    );
    let activity = draw(&state, 140, 30).join("\n");
    assert!(
        !activity.contains("hello"),
        "another repository's run drew:\n{activity}"
    );
}

/// The two quiet footer lines' rows of a frame of this height: a notice or a failure takes the
/// first while it stands, and the run's own line stands on the second.
fn footer_rows(rows: u16) -> (usize, usize) {
    (usize::from(rows) - 2, usize::from(rows) - 1)
}

/// The first and the last column a footer label takes on its row.
fn label_cells(frame: &[String], row: usize, label: &str) -> (u16, u16) {
    let line = &frame[row];
    let at = line
        .find(label)
        .unwrap_or_else(|| panic!("no {label:?} on row {row}:\n{}", frame.join("\n")));
    let first = line[..at].chars().count() as u16;
    (first, first + label.chars().count() as u16 - 1)
}

/// A click on a footer key hint runs that key in the current context, on its first and its last
/// cell, at four widths, and a click on the blank before it or on the band past the last hint
/// runs nothing. A conversation draws no key bar and the menu draws none over it, so the hints
/// are read on the help panel, which keeps the frame and its footer.
#[test]
fn tx_26_a_click_on_a_footer_hint_runs_its_key() {
    for cols in [80u16, 100, 120, 140] {
        let rows = 24u16;
        // The help panel's key bar stands on the frame's last row.
        let bar = usize::from(rows) - 1;
        for edge in [0usize, 1] {
            let mut state = shell(cols, rows);
            state.chat_view.bot = Some(BotId("hello".to_string()));
            state.help = Some(Help::default());
            state.mouse = true;
            let frame = draw(&state, cols, rows);
            let (first, last) = label_cells(&frame, bar, "Esc Back");
            let column = if edge == 0 { first } else { last };
            click(&mut state, column, bar as u16);
            assert!(
                state.help.is_none(),
                "{cols}: the Esc Back hint did not close the panel"
            );
        }
        let mut state = shell(cols, rows);
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.help = Some(Help::default());
        state.mouse = true;
        let frame = draw(&state, cols, rows);
        let (first, _) = label_cells(&frame, bar, "Esc Back");
        let before = state.clone();
        // The blank in front of the label and the band's far end.
        click(&mut state, first.saturating_sub(1), bar as u16);
        click(&mut state, cols - 1, bar as u16);
        assert_eq!(
            state.help.is_some(),
            before.help.is_some(),
            "{cols}: a blank click closed the panel"
        );
        assert_eq!(state.zone, before.zone, "{cols}");
    }
}

/// While a message is typed the conversation draws no key bar, so the typing keys are read in the
/// help list, and `?` opens help on an empty draft and is a letter once the draft holds text.
#[test]
fn tx_26_question_mark_opens_help_on_an_empty_draft() {
    for cols in [80u16, 140] {
        let mut state = State { ..shell(cols, 24) };
        state.chat_view.bot = Some(BotId("hello".to_string()));
        state.chat.last_ok_at = Some(state.now);
        press(&mut state, Key::Enter);
        let listed: String = bots_tui::state::help_groups(&state)
            .iter()
            .flat_map(|(_, labels)| labels.iter().copied())
            .collect::<Vec<_>>()
            .join("\n");
        for label in ["Enter Send", "Esc Read", "Tab Bots", "/ Commands"] {
            assert!(listed.contains(label), "{cols} {label}:\n{listed}");
        }
        press(&mut state, Key::Char('?'));
        assert!(
            state.help.is_some(),
            "{cols}: ? on an empty draft did not open help"
        );
        press(&mut state, Key::Esc);
        assert!(state.help.is_none());
        press(&mut state, Key::Char('a'));
        press(&mut state, Key::Char('?'));
        assert_eq!(state.chat_view.draft, "a?", "{cols}");
        assert!(state.help.is_none(), "{cols}: ? with text opened help");
    }
}

/// A held composer takes no typing, so the input row names the reason and no `Enter Type` hint
/// stands anywhere.
#[test]
fn tx_26_the_held_composer_footer_offers_no_enter_type() {
    let mut state = State { ..shell(80, 24) };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    let rest = draw(&state, 80, 24).join("\n");
    assert!(
        rest.lines().any(|row| row.trim_end() == " \u{276f}"),
        "{rest}"
    );
    state.chat.error = Some(
        "bots: chat --transcript --json exited 4: {\"version\":1,\"reason\":\"bot-unknown\",\"class\":null,\"detail\":\"hello\"}"
            .to_string(),
    );
    let held = draw(&state, 80, 24).join("\n");
    assert!(!held.contains("Enter Type"), "{held}");
    // The input row names why the composer is held.
    assert!(held.contains("bot-unknown: hello"), "{held}");
}

/// A click on a command menu entry runs it as `Enter` on it would, through its confirm line where
/// the entry has one. A click on the menu's head runs nothing, and a click on the page outside
/// the menu closes it as Esc does and runs nothing else. On a conversation the menu rides in the
/// list under the input, so the entry rows and the page outside them are read there; the head is
/// read on the bots list page, which keeps the docked panel.
#[test]
fn tx_26_a_click_on_a_menu_entry_runs_it_through_its_confirm_line() {
    // The bots list page keeps the docked panel, whose head names no entry.
    let mut panel_page = routines_state();
    panel_page.list_open = true;
    panel_page.mouse = true;
    press(&mut panel_page, Key::Ctrl('p'));
    let frame = draw(&panel_page, 80, 24);
    let (column, head) = cell_of(&frame, 0, "Commands");
    click(&mut panel_page, column + 2, head);
    assert!(panel_page.palette.is_some(), "the head closed the menu");

    for cols in [80u16, 100, 120, 140] {
        let mut state = routines_state();
        state.size = Size { cols, rows: 30 };
        state.mouse = true;
        press(&mut state, Key::Char('/'));
        let frame = draw(&state, cols, 30);
        // The list rides under the input, so the page outside it starts at the input row above
        // it. A click there closes the menu as Esc does and runs nothing else: no entry, no caret
        // move.
        let (column, input) = cell_of(&frame, 0, " \u{276f} ");
        let caret = state.chat_view.caret;
        let effects = click(&mut state, column, input);
        assert!(
            state.palette.is_none(),
            "{cols}: the page outside the menu left it open"
        );
        assert!(
            effects.is_empty(),
            "{cols}: the outside click asked for {effects:?}"
        );
        assert_eq!(
            state.chat_view.caret, caret,
            "{cols}: the outside click moved the caret"
        );
        // Reopen the menu for the entry clicks below.
        press(&mut state, Key::Char('/'));
        let frame = draw(&state, cols, 30);
        let (column, pause) = cell_of(&frame, 0, "pause");
        let effects = click(&mut state, column, pause);
        let confirm = state
            .palette
            .as_ref()
            .and_then(|palette| palette.confirm.clone());
        assert!(
            matches!(confirm, Some((Verb::Pause, _))),
            "{cols}: the pause entry did not stop on its confirm line: {confirm:?}"
        );
        assert!(
            !effects
                .iter()
                .any(|effect| matches!(effect, Effect::Verb { .. })),
            "{cols}: the click sent the verb past its confirm line"
        );
        // A click on the question's own row waits while the confirm line is drawn, as the arrows
        // do.
        let frame = draw(&state, cols, 30);
        let (column, question) = cell_of(&frame, 0, "Pause digest?");
        click(&mut state, column, question);
        assert!(matches!(
            state
                .palette
                .as_ref()
                .and_then(|palette| palette.confirm.clone()),
            Some((Verb::Pause, _))
        ));
    }
}

/// A click outside the command menu's panel closes the menu as Esc does, at every width: it runs
/// no entry, moves no caret and keeps the draft, and reaches nothing behind the menu.
#[test]
fn tx_26_a_click_outside_the_menu_closes_it_and_runs_nothing() {
    for (cols, rows) in [(80u16, 24u16), (120, 40), (40, 24)] {
        let mut state = routines_state();
        state.size = Size { cols, rows };
        state.mouse = true;
        // `/` opens the menu on an empty draft, so the draft is set once the menu stands.
        press(&mut state, Key::Char('/'));
        assert!(state.palette.is_some(), "{cols}x{rows}: / opened no menu");
        state.chat_view.draft = "half a thought".to_string();
        state.chat_view.caret = 4;
        let panel = bots_tui::layout::palette::menu_panel(&state).expect("the menu draws a panel");
        // A cell outside the panel: the row above it, or the first row below it.
        let (column, row) = if panel.y > 0 {
            (panel.x, panel.y - 1)
        } else {
            (panel.x, panel.bottom())
        };
        assert!(row < rows, "{cols}x{rows}: no row stands outside the menu");
        let effects = click(&mut state, column, row);
        assert!(
            effects.is_empty(),
            "{cols}x{rows}: the outside click asked for {effects:?}"
        );
        assert!(
            state.palette.is_none(),
            "{cols}x{rows}: the outside click left the menu open"
        );
        assert_eq!(
            state.chat_view.draft, "half a thought",
            "{cols}x{rows}: the outside click moved the draft"
        );
        assert_eq!(
            state.chat_view.caret, 4,
            "{cols}x{rows}: the outside click moved the caret"
        );
    }
}

/// While the menu asks for a confirmation of an entry, a click outside its panel only leaves the
/// question, as Esc does there: the menu stays open, nothing runs and the draft is kept.
#[test]
fn tx_26_a_click_outside_the_menu_during_a_confirm_leaves_the_question() {
    for (cols, rows) in [(80u16, 24u16), (120, 40), (40, 24)] {
        let mut state = routines_state();
        state.size = Size { cols, rows };
        state.mouse = true;
        press(&mut state, Key::Char('/'));
        type_filter(&mut state, "pause");
        state.chat_view.draft = "half a thought".to_string();
        state.chat_view.caret = 4;
        let frame = draw(&state, cols, rows);
        // The input row holds the typed word, and the entry row stands in the list under it.
        let (_, input) = cell_of(&frame, 0, "\u{276f} /pause");
        let (column, pause) = cell_of(&frame, usize::from(input) + 1, "pause");
        click(&mut state, column, pause);
        assert!(
            matches!(
                state
                    .palette
                    .as_ref()
                    .and_then(|palette| palette.confirm.clone()),
                Some((Verb::Pause, _))
            ),
            "{cols}x{rows}: the pause entry raised no confirm line"
        );
        let panel = bots_tui::layout::palette::menu_panel(&state).expect("the menu draws a panel");
        let (column, row) = if panel.y > 0 {
            (panel.x, panel.y - 1)
        } else {
            (panel.x, panel.bottom())
        };
        assert!(row < rows, "{cols}x{rows}: no row stands outside the menu");
        let effects = click(&mut state, column, row);
        assert!(
            effects.is_empty(),
            "{cols}x{rows}: the outside click asked for {effects:?}"
        );
        assert!(
            state.palette.is_some(),
            "{cols}x{rows}: the outside click closed the menu during a confirm"
        );
        assert!(
            state
                .palette
                .as_ref()
                .is_some_and(|palette| !palette.confirming()),
            "{cols}x{rows}: the outside click left the question standing"
        );
        assert_eq!(
            state.chat_view.draft, "half a thought",
            "{cols}x{rows}: the outside click moved the draft"
        );
        assert_eq!(
            state.chat_view.caret, 4,
            "{cols}x{rows}: the outside click moved the caret"
        );
    }
}

/// The screen opens on the Chat tab with the composer focused: the first status read chooses the
/// bot last chatted with while it is still defined, else the first bot the read names, and starts
/// a message to it, so typing and Enter talk to it at once. Every character typed is text, a digit
/// included; `Alt+1` to `Alt+4` switch tabs (a terminal sends `Esc` then the digit as that key).
#[test]
fn tx_26_the_screen_starts_on_chat_with_the_composer_focused() {
    let cases: [(Vec<&str>, Option<&str>, &str); 4] = [
        (vec!["solo"], None, "solo"),
        (vec!["beta", "alpha"], None, "beta"),
        (vec!["beta", "alpha"], Some("beta"), "beta"),
        (vec!["beta", "alpha"], Some("gone"), "beta"),
    ];
    for (names, last, first) in cases {
        let mut state = bots_tui::state::start_state(Some("/r/mine".to_string()));
        state.size = Size { cols: 80, rows: 24 };
        assert_eq!(state.zone, bots_tui::state::Zone::Pane);
        let last_json = last.map_or("null".to_string(), |bot| format!("{bot:?}"));
        let payload = StatusPayload {
            rows: names
                .iter()
                .map(|bot| StatusRow {
                    kind: "bot".to_string(),
                    bot_id: (*bot).to_string(),
                    ..StatusRow::default()
                })
                .collect(),
            checkout: serde_json::from_str(&format!(
                r#"{{"identity": null, "bots": {names:?}, "lastBot": {last_json}}}"#
            ))
            .expect("the scope parses"),
            ..StatusPayload::default()
        };
        state.status.generation = 1;
        let effects = update(
            &mut state,
            Msg::Fetched {
                surface: Surface::Status,
                generation: 1,
                outcome: Ok(Read {
                    payload: Payload::Status(payload),
                    warning: None,
                }),
            },
        );
        // The read picks the remembered bot while it is still defined, else the first bot it
        // names, and starts a message to it either way.
        assert_eq!(
            state.chat_view.bot,
            Some(BotId(first.to_string())),
            "{names:?} {last:?}"
        );
        assert_eq!(state.chat_view.mode, ChatMode::Typing, "{names:?}");
        assert!(
            effects.iter().any(|effect| matches!(
                effect,
                Effect::Fetch {
                    surface: Surface::Chat,
                    ..
                }
            )),
            "{names:?}: no transcript read"
        );
        press(&mut state, Key::Char('2'));
        assert_eq!(state.chat_view.draft, "2", "{names:?}: 2 was not typed");
        press(&mut state, Key::Alt('1'));
        assert_eq!(
            state.chat_view.draft, "2",
            "{names:?}: Alt+1 typed or acted"
        );
        assert_eq!(
            state.chat_view.mode,
            ChatMode::Typing,
            "the composer lost its focus"
        );
    }
}

/// Keys typed before the first status read are kept and land as the draft once the read focuses
/// the composer, so the first characters typed as the screen appears are not lost.
#[test]
fn tx_26_keys_typed_before_the_first_read_land_in_the_draft() {
    let mut state = bots_tui::state::start_state(Some("/r/mine".to_string()));
    state.size = Size { cols: 80, rows: 24 };
    for c in ['2', 'h', 'i', '?'] {
        press(&mut state, Key::Char(c));
    }
    assert!(state.help.is_none(), "? after text is a letter");
    press(&mut state, Key::Backspace);
    assert_eq!(
        state.zone,
        bots_tui::state::Zone::Pane,
        "a key moved the focus before the read"
    );
    let payload = StatusPayload {
        rows: vec![StatusRow {
            kind: "bot".to_string(),
            bot_id: "solo".to_string(),
            ..StatusRow::default()
        }],
        ..StatusPayload::default()
    };
    state.status.generation = 1;
    update(
        &mut state,
        Msg::Fetched {
            surface: Surface::Status,
            generation: 1,
            outcome: Ok(Read {
                payload: Payload::Status(payload),
                warning: None,
            }),
        },
    );
    assert_eq!(state.chat_view.mode, ChatMode::Typing);
    assert_eq!(state.chat_view.draft, "2hi");
    assert_eq!(state.chat_view.caret, 3);
}

/// Before the first status read lands, `?` and `/` as the first key still open help and the menu,
/// so the start-up typing window takes no key the screen names on its footer.
#[test]
fn tx_26_question_mark_and_slash_first_open_help_and_the_menu_before_the_read() {
    let fresh = || {
        let mut state = bots_tui::state::start_state(Some("/r/mine".to_string()));
        state.size = Size { cols: 80, rows: 24 };
        state
    };
    let mut state = fresh();
    press(&mut state, Key::Char('?'));
    assert!(state.help.is_some(), "? opened no help");
    assert_eq!(state.chat_view.draft, "");
    let mut state = fresh();
    press(&mut state, Key::Char('/'));
    assert!(state.palette.is_some(), "/ opened no menu");
    assert_eq!(state.chat_view.draft, "");
}

/// A Chat state on `hello`, its transcript read landed with no turn, the composer focused.
fn welcome_state(cols: u16, rows: u16) -> State {
    let mut state = State {
        ..shell(cols, rows)
    };
    state.status.rows.rows = vec![StatusRow {
        kind: "bot".to_string(),
        bot_id: "hello".to_string(),
        ..StatusRow::default()
    }];
    state.chat_view.bot = Some(BotId("hello".to_string()));
    state.chat_view.mode = ChatMode::Typing;
    state.chat.last_ok_at = Some(state.now);
    state.mouse = true;
    state
}

/// While the conversation holds no turn the transcript's space draws one block in plain text with
/// no fill, one form per empty state: the start header when ready, then loading, refused and no
/// bot. The focused composer stands empty. A short body gives up rows, and a turn removes it.
#[test]
fn tx_26_the_welcome_block_draws_each_form() {
    for (cols, rows) in [(80u16, 24u16), (100, 24), (120, 24), (140, 24), (92, 12)] {
        let tall = rows >= 24;
        let ready = welcome_state(cols, rows);
        let frame = draw(&ready, cols, rows);
        let text = frame.join("\n");
        let has = |words: &str| frame.iter().any(|row| row.trim_end() == words);
        assert!(has(" \u{276f}"), "{cols}x{rows}:\n{text}");
        // The start header stands at the page's left edge. A short body gives up key rows and
        // keeps the notice.
        assert!(has(" bots"), "{cols}x{rows}:\n{text}");
        assert!(
            has(" hello has no conversation yet. Write a message to start one."),
            "{cols}x{rows}:\n{text}"
        );
        if tall {
            for words in [
                " /           for commands",
                " /bots       to see 1 bot",
                " Ctrl+N      to open the next bot that needs you",
                " Ctrl+T      to read each step",
                " Ctrl+D      twice to leave",
            ] {
                assert!(has(words), "{cols}x{rows} {words}:\n{text}");
            }
            for words in ["send to hello", "type + Enter", "bots list", "No run yet"] {
                assert!(!text.contains(words), "{cols}x{rows} {words}:\n{text}");
            }
            let (column, row) = cell_of(&frame, 0, "has no conversation yet");
            let buffer = drawn_buffer(&ready, cols, rows);
            assert_eq!(
                buffer[(column, row)].bg,
                buffer[(0, row)].bg,
                "{cols}x{rows}: the header has a fill"
            );
        }

        let mut loading = welcome_state(cols, rows);
        loading.chat.last_ok_at = None;
        let text = draw(&loading, cols, rows).join("\n");
        assert!(
            text.lines().any(|row| row.trim_end() == " \u{276f}"),
            "{cols}x{rows} loading:\n{text}"
        );
        if tall {
            assert!(
                text.contains("Loading the conversation."),
                "{cols}:\n{text}"
            );
        }

        let mut refused = welcome_state(cols, rows);
        refused.chat.last_ok_at = None;
        refused.chat.error = Some("bots-ui: index locked".to_string());
        let text = draw(&refused, cols, rows).join("\n");
        if tall {
            assert!(text.contains("Could not load hello"), "{cols}:\n{text}");
            assert!(
                !text.contains("send to hello"),
                "{cols}: a refused read offers a send"
            );
        }

        let mut none = welcome_state(cols, rows);
        none.status.rows.rows.clear();
        none.chat_view.bot = None;
        none.chat_view.mode = ChatMode::Main;
        let text = draw(&none, cols, rows).join("\n");
        // With no bot the page is the check page, whose one command sets the repository up.
        assert!(
            text.contains("No bot in this repository yet.") || text.contains("? Help"),
            "{cols}x{rows} no bot:\n{text}"
        );
        if tall {
            assert!(text.contains("/bots:create"), "{cols}:\n{text}");
        }

        let mut spoken = welcome_state(cols, rows);
        spoken.chat.rows.messages.push(bots_tui::model::Message {
            role: bots_tui::model::Role::Bot,
            bot_id: "hello".to_string(),
            text: "hi".to_string(),
            ..bots_tui::model::Message::default()
        });
        let text = draw(&spoken, cols, rows).join("\n");
        assert!(
            !text.contains("send to hello"),
            "{cols}x{rows}: the block covers a turn"
        );
    }
}

/// A click on a welcome key line runs its key: `Tab` opens the bots list, `?` opens help
/// and the command line opens the menu, and a gap between the lines runs nothing. The lines stand
/// on the form that keeps them, a page with no bot chosen: a chosen bot's block shows its last
/// run instead of the keys.
#[test]
fn tx_26_a_click_on_a_welcome_key_line_runs_its_key() {
    for cols in [80u16, 100, 120, 140] {
        let mut state = welcome_state(cols, 24);
        state.chat_view.bot = None;
        state.chat_view.mode = ChatMode::Main;
        let frame = draw(&state, cols, 24);
        assert!(frame.iter().any(|row| row.contains("any bot, row, button")));

        // The heading also names the bots list, so the key line is read from under it.
        let mut panel = state.clone();
        let (column, row) = cell_of(&frame, 10, "bots list");
        click(&mut panel, column, row);
        assert_eq!(
            panel.zone,
            bots_tui::state::Zone::Panel,
            "{cols}: the bots list line"
        );

        let mut help = state.clone();
        let (column, row) = cell_of(&frame, 2, "every key");
        click(&mut help, column + 2, row);
        assert!(help.help.is_some(), "{cols}: every key opened no help");
        // Help covers the block, so a click on a key line under it picks nothing.
        let (column, row) = cell_of(&frame, 10, "bots list");
        click(&mut help, column, row);
        assert_eq!(
            help.zone,
            bots_tui::state::Zone::Pane,
            "{cols}: a click went under help"
        );

        let mut menu = state.clone();
        let (column, row) = cell_of(&frame, 2, "commands");
        click(&mut menu, column, row);
        assert!(menu.palette.is_some(), "{cols}: commands opened nothing");

        let mut gap = state.clone();
        let (column, keys_row) = cell_of(&frame, 10, "bots list");
        click(&mut gap, column, keys_row - 1);
        assert_eq!(gap.zone, state.zone, "{cols}: a gap moved the keys");
        assert!(
            gap.help.is_none() && gap.palette.is_none(),
            "{cols}: a gap acted"
        );

        let mut quiet = state.clone();
        quiet.mouse = false;
        let text = draw(&quiet, cols, 24).join("\n");
        assert!(
            !text.contains("any bot, row, button"),
            "{cols}: the click line under --no-mouse"
        );
    }
}

/// The last row with words above the composer's top rule: a tall page keeps one blank between.
fn above_composer(frame: &[String]) -> usize {
    let input = frame
        .iter()
        .rposition(|row| row.contains('❯'))
        .unwrap_or_else(|| panic!("no composer row:\n{}", frame.join("\n")));
    assert!(
        input >= 2 && frame[input - 1].contains('─'),
        "no composer rule:\n{}",
        frame.join("\n")
    );
    match frame[input - 2].trim().is_empty() {
        true => input - 3,
        false => input - 2,
    }
}

/// A chat failure draws on its own notice row directly above the composer's top rule: its mark,
/// its sentence and the key that acts on it, and the status row leaves it out. A click on the key
/// runs it, a click on the sentence does nothing, and a short body folds the notice into the
/// status row.
#[test]
fn tx_26_a_chat_failure_draws_on_the_notice_row() {
    for cols in [80u16, 100, 120, 140] {
        let mut read = welcome_state(cols, 24);
        read.last_error = Some(StatusLine {
            source: Source::Read(Surface::Chat),
            text: "bots-ui: index locked".to_string(),
        });
        let frame = draw(&read, cols, 24);
        let notice = above_composer(&frame);
        assert!(
            frame[notice].contains("bots-ui: index locked")
                && frame[notice].contains("Ctrl+P refresh"),
            "{cols}:\n{}",
            frame.join("\n")
        );
        let status: Vec<&String> = frame[notice + 5..].iter().collect();
        assert!(
            status.iter().all(|row| !row.contains("index locked")),
            "{cols}: the status row repeats the failure"
        );
        let (column, row) = cell_of(&frame, notice, "index locked");
        let mut quiet = read.clone();
        assert!(
            click(&mut quiet, column, row).is_empty(),
            "{cols}: the sentence acted"
        );
        let (column, row) = cell_of(&frame, notice, "Ctrl+P refresh");
        let effects = click(&mut read, column + 1, row);
        assert!(
            effects
                .iter()
                .any(|effect| matches!(effect, Effect::FetchRefresh { reads, .. }
                    if reads.iter().any(|(surface, _)| *surface == Surface::Chat))),
            "{cols}: retry read nothing: {effects:?}"
        );

        let mut send = welcome_state(cols, 24);
        send.chat_view.draft = "hi".to_string();
        send.chat_view.caret = 2;
        send.last_error = Some(StatusLine {
            source: Source::ChatSend,
            text: "bots-ui: chat refused".to_string(),
        });
        send.chat_view.notice_target = Some((BotId("hello".to_string()), None));
        let frame = draw(&send, cols, 24);
        let notice = above_composer(&frame);
        assert!(frame[notice].contains("Enter sends it again"), "{cols}");
        let (column, row) = cell_of(&frame, notice, "Enter sends it again");
        click(&mut send, column, row);
        assert!(
            send.chat_view.sending.is_some(),
            "{cols}: the click sent nothing"
        );
    }
    let mut short = welcome_state(92, 12);
    short.last_error = Some(StatusLine {
        source: Source::Read(Surface::Chat),
        text: "bots-ui: index locked".to_string(),
    });
    // The short body keeps the notice row above its composer, so the failure is said there once.
    let frame = draw(&short, 92, 12);
    let said = frame
        .iter()
        .filter(|row| row.contains("index locked"))
        .count();
    assert_eq!(
        said,
        1,
        "92x12: the failure is said {said} times:\n{}",
        frame.join("\n")
    );
}

/// A click in the composer focuses it and puts the caret on the clicked cell, wide characters and
/// wrapped rows included; a click on its rule moves nothing.
#[test]
fn tx_26_a_composer_click_places_the_caret() {
    for cols in [80u16, 100, 120, 140] {
        let mut state = welcome_state(cols, 24);
        state.chat_view.mode = ChatMode::Main;
        let words = "ab 世界 cd ".repeat(20);
        state.chat_view.draft = words.trim_end().to_string();
        state.chat_view.caret = 0;
        let frame = draw(&state, cols, 24);
        let (column, row) = cell_of(&frame, 2, "❯ ab 世 界");
        click(&mut state, column + 4, row);
        assert_eq!(
            state.chat_view.mode,
            ChatMode::Typing,
            "{cols}: the click left it at rest"
        );
        assert_eq!(
            state.chat_view.caret, 2,
            "{cols}: the click that wakes the box did not place the caret"
        );
        let frame = draw(&state, cols, 24);
        let (column, row) = cell_of(&frame, 2, "❯ ab 世 界");
        // The cell of 界: the prompt, its space, `ab `, then the two cells of 世.
        click(&mut state, column + 7, row);
        assert_eq!(state.chat_view.caret, 4, "{cols}: not on 界");

        let frame = draw(&state, cols, 24);
        let (column, first) = cell_of(&frame, 2, "❯ ab 世 界");
        let second = &frame[usize::from(first) + 1];
        assert!(
            second.contains("ab 世 界"),
            "{cols}: the draft did not wrap"
        );
        click(&mut state, column + 2, first + 1);
        let width = bots_tui::layout::chat::chat_draft_width(&state);
        let rows = bots_tui::text::draft::wrap_draft(&state.chat_view.draft, width);
        let start = rows[0].chars().count() + 1;
        assert_eq!(
            state.chat_view.caret, start,
            "{cols}: not the second row's start"
        );

        let caret = state.chat_view.caret;
        click(&mut state, column + 2, first - 1);
        assert_eq!(
            state.chat_view.caret, caret,
            "{cols}: the rule moved the caret"
        );
    }
}

/// The docked chat fields panel draws no control of its own: no row of keys stands on the page,
/// so its title names the way back as text, and a click on a blank row of the body leaves it open.
#[test]
fn tx_26_the_fields_panel_names_its_way_back_and_a_blank_row_leaves_it_open() {
    for cols in [80u16, 100, 120, 140] {
        let mut state = welcome_state(cols, 24);
        state.chat_view.mode = ChatMode::Main;
        open_fields(&mut state);
        assert!(
            bots_tui::state::chat_fields_open(&state),
            "{cols}: the menu opened no fields"
        );
        let frame = draw(&state, cols, 24);
        // The panel's title line, which names the way back now that no key row draws.
        let (column, heading) = cell_of(&frame, 1, "Detail");
        assert!(
            frame[heading as usize].contains("Esc Back"),
            "{cols}: the title names no way back:\n{}",
            frame.join("\n")
        );
        // The blank row under the panel's heading, in the panel's own columns.
        let row = heading + 1;
        click(&mut state, column, row);
        assert!(
            bots_tui::state::chat_fields_open(&state),
            "{cols}: a blank row closed it"
        );
    }
}

/// A click on the fields panel's way-back words closes the panel as Esc does and keeps the draft,
/// at every width, and a click beside the words on the same panel leaves it open.
#[test]
fn tx_26_a_click_on_the_fields_panels_way_back_words_closes_it() {
    for (cols, rows) in [(80u16, 24u16), (120, 40), (40, 24)] {
        let mut state = welcome_state(cols, rows);
        state.chat_view.mode = ChatMode::Main;
        state.chat_view.draft = "half a thought".to_string();
        state.chat_view.caret = 4;
        open_fields(&mut state);
        assert!(
            bots_tui::state::chat_fields_open(&state),
            "{cols}x{rows}: the menu opened no fields"
        );
        let frame = draw(&state, cols, rows);
        let (_, heading) = cell_of(&frame, 0, "Detail");
        // The words stand in the panel's title line, after its own heading.
        let (column, row) = cell_of(&frame, usize::from(heading), "Esc Back");
        assert_eq!(row, heading, "{cols}x{rows}: the words stand off the title");
        let effects = click(&mut state, column, row);
        assert!(
            effects.is_empty(),
            "{cols}x{rows}: the click asked for {effects:?}"
        );
        assert!(
            !bots_tui::state::chat_fields_open(&state),
            "{cols}x{rows}: the words did not close the panel"
        );
        assert_eq!(
            state.chat_view.draft, "half a thought",
            "{cols}x{rows}: the close moved the draft"
        );
        assert_eq!(
            state.chat_view.caret, 4,
            "{cols}x{rows}: the close moved the caret"
        );

        // A click beside the words, on the panel's own heading or the blank row under it, leaves
        // the panel open.
        let mut beside = welcome_state(cols, rows);
        beside.chat_view.mode = ChatMode::Main;
        open_fields(&mut beside);
        let frame = draw(&beside, cols, rows);
        let (column, heading) = cell_of(&frame, 0, "Detail");
        click(&mut beside, column, heading);
        assert!(
            bots_tui::state::chat_fields_open(&beside),
            "{cols}x{rows}: the heading closed the panel"
        );
        click(&mut beside, column, heading + 1);
        assert!(
            bots_tui::state::chat_fields_open(&beside),
            "{cols}x{rows}: a blank row closed the panel"
        );
    }
}

/// The status read a fresh start-up state takes first: a listing of no bot, or a failure.
fn first_status_read(state: &mut State, outcome: Result<Read, ReadError>) {
    state.status.generation = 1;
    update(
        state,
        Msg::Fetched {
            surface: Surface::Status,
            generation: 1,
            outcome,
        },
    );
}

/// A first status read that lists no bot, or fails, ends the start-up typing window, so `r`
/// reads again, `b` stays out of a hidden draft and opens nothing, and `?` opens help.
#[test]
fn tx_26_a_first_read_with_no_bot_or_a_failure_ends_the_early_typing() {
    let outcomes: [(&str, Result<Read, ReadError>); 2] = [
        (
            "no bot",
            Ok(Read {
                payload: Payload::Status(StatusPayload::default()),
                warning: None,
            }),
        ),
        (
            "failed",
            Err(ReadError {
                kind: FailKind::Spawn,
                line: "bots: not found".to_string(),
            }),
        ),
    ];
    for (name, outcome) in outcomes {
        let mut state = bots_tui::state::start_state(Some("/r/mine".to_string()));
        state.size = Size { cols: 80, rows: 24 };
        first_status_read(&mut state, outcome);
        let effects = press(&mut state, Key::Char('r'));
        assert!(
            effects.iter().any(|effect| matches!(
                effect,
                Effect::Fetch {
                    surface: Surface::Status,
                    ..
                }
            )),
            "{name}: r asked for no status read: {effects:?}"
        );
        assert_eq!(state.chat_view.draft, "", "{name}: r was typed");
        let effects = press(&mut state, Key::Char('b'));
        assert!(effects.is_empty(), "{name}: b started {effects:?}");
        assert_eq!(
            state.chat_view.mode,
            ChatMode::Main,
            "{name}: b opened a mode"
        );
        press(&mut state, Key::Char('?'));
        assert!(state.help.is_some(), "{name}: ? opened no help");
        assert_eq!(state.chat_view.draft, "", "{name}: a key was typed");
    }
}

/// One message of the given role and text, for the `print` cases.
fn print_message(role: bots_tui::model::Role, text: &str) -> bots_tui::model::Message {
    bots_tui::model::Message {
        role,
        text: text.to_string(),
        ..Default::default()
    }
}

/// `print` is listed on the Chat tab only, closes the menu when run and arms the exit write. The
/// text it arms holds each operator line after `> `, each reply as written and no control
/// character, and an empty conversation arms an empty text, which the binary reports on stderr.
#[test]
fn tx_25_print_is_a_chat_menu_command_that_arms_plain_text() {
    // With no bot shown there is no conversation to print, so the menu lists no print.
    let mut opened = shell(80, 24);
    press(&mut opened, Key::Ctrl('p'));
    assert!(!menu_names(&opened).iter().any(|name| name == "print"));

    let mut state = State { ..shell(80, 24) };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    assert_eq!(bots_tui::state::print_text(&state), None);
    run_print(&mut state);
    assert!(state.palette.is_none(), "the menu stayed open");
    assert_eq!(bots_tui::state::print_text(&state).as_deref(), Some(""));

    state.chat.rows.messages = vec![
        print_message(bots_tui::model::Role::Human, "two\nlines 中文"),
        print_message(bots_tui::model::Role::Bot, "a \x1b[31mred\x1b[0m reply 🙂"),
    ];
    assert_eq!(
        bots_tui::state::print_text(&state).as_deref(),
        Some("> two\n> lines 中文\n\na ?[31mred?[0m reply 🙂\n")
    );

    let (mut out, mut err) = (Vec::new(), Vec::new());
    bots_tui::print_conversation("", &mut out, &mut err);
    assert!(out.is_empty());
    assert_eq!(
        String::from_utf8_lossy(&err),
        "bots-ui: print: the conversation holds no message\n"
    );
}

/// `print` keeps a tab, so a code block indented by tabs reads in the shell as it was sent, while
/// every other control character still prints as `?`.
#[test]
fn tx_25_print_keeps_a_tab_and_masks_other_controls() {
    let mut state = State { ..shell(80, 24) };
    state.chat_view.bot = Some(BotId("hello".to_string()));
    run_print(&mut state);
    state.chat.rows.messages = vec![print_message(
        bots_tui::model::Role::Bot,
        "func main() {\n\tfmt.Println(\"hi\")\n}\x1b\u{9b}",
    )];
    assert_eq!(
        bots_tui::state::print_text(&state).as_deref(),
        Some("func main() {\n\tfmt.Println(\"hi\")\n}??\n")
    );
}

/// Opens the menu, types `print` and runs it.
fn run_print(state: &mut State) {
    press(state, Key::Ctrl('p'));
    type_filter(state, "print");
    press(state, Key::Enter);
}

/// A needle that spells the first letters of a key's words lists that key after every entry that
/// holds the needle in one run, and a needle that matches neither way lists nothing.
#[test]
fn the_menu_ranks_an_initials_hit_after_every_run_of_letters() {
    let mut state = shell(80, 24);
    // One bot's shown name opens with the needle and one question holds it inside a word, so each
    // run tier has a row; the inside one is older, so it would lead on waiting order alone. Only a
    // bot's name counts as a word start for an answer, so the needle opens no question word here.
    state.inbox.rows = vec![
        InboxItem {
            id: ItemId("old".to_string()),
            bot_id: "digest".to_string(),
            question: "Can you unwrap it?".to_string(),
            state: ItemState::Open,
            at: "2026-11-25T21:00:00.000Z".to_string(),
            ..InboxItem::default()
        },
        InboxItem {
            id: ItemId("new".to_string()),
            bot_id: "nwdesk".to_string(),
            question: "Is it pinned?".to_string(),
            state: ItemState::Open,
            at: "2026-11-25T21:05:00.000Z".to_string(),
            ..InboxItem::default()
        },
    ];
    press(&mut state, Key::Ctrl('p'));
    type_filter(&mut state, "nw");
    let listed: Vec<(String, String)> = bots_tui::state::palette_listed(&state)
        .iter()
        .map(|entry| (entry.command.name().to_string(), entry.detail.clone()))
        .collect();
    assert_eq!(
        listed
            .iter()
            .map(|(name, detail)| match name.as_str() {
                "answer" => detail.as_str(),
                _ => name.as_str(),
            })
            .collect::<Vec<_>>(),
        vec!["nwdesk: Is it pinned?", "digest: Can you unwrap it?"],
        "{listed:?}"
    );
    // A run of letters the name holds is never ranked as an initials hit.
    assert!(bots_tui::state::initials_at("Ctrl+N Next question", "nq").is_some());
    assert_eq!(
        bots_tui::state::initials_at("Ctrl+N Next question", "nx"),
        None
    );

    let mut nothing = shell(80, 24);
    press(&mut nothing, Key::Ctrl('p'));
    type_filter(&mut nothing, "qz");
    assert!(bots_tui::state::palette_listed(&nothing).is_empty());
}

/// An initials hit alone arms no row, so Enter runs nothing until an arrow arms the row, as for
/// every match that does not start a word.
#[test]
fn an_initials_hit_waits_for_an_arrow_before_enter_runs_it() {
    let mut state = shell(80, 24);
    press(&mut state, Key::Ctrl('p'));
    type_filter(&mut state, "nq");
    let listed = bots_tui::state::palette_listed(&state);
    assert_eq!(listed.len(), 1, "{listed:?}");
    assert!(!bots_tui::state::palette_armed(&state));
    assert!(press(&mut state, Key::Enter).is_empty());
    assert!(state.palette.is_some(), "Enter ran an initials hit");
    press(&mut state, Key::Down);
    assert!(bots_tui::state::palette_armed(&state));
}

/// Alt+E opens the health list on the Activity and the Inbox tab, the list draws its title, its
/// calm line and its own way out in its hint row, and Esc, Alt+E and Ctrl+C each close it.
/// Nothing on the way returns an effect.
#[test]
fn health_alt_e_opens_the_page_and_three_keys_close_it() {
    for zone in [bots_tui::state::Zone::Pane, bots_tui::state::Zone::Panel] {
        for close in [Key::Esc, Key::Alt('e'), Key::Ctrl('c')] {
            let mut state = State {
                zone,
                ..shell(80, 24)
            };
            assert!(press(&mut state, Key::Alt('e')).is_empty());
            assert!(state.health.is_some(), "{zone:?}: Alt+E opened no page");
            let drawn = draw(&state, 80, 24);
            let frame = drawn.join("\n");
            assert!(
                drawn.iter().any(|row| row == "Health"),
                "{zone:?}: the list draws no title:\n{frame}"
            );
            assert!(frame.contains("Every bot is fine."), "{frame}");
            assert!(frame.contains("Esc close"), "{frame}");
            assert!(press(&mut state, close).is_empty());
            assert!(
                state.health.is_none(),
                "{zone:?}: {close:?} left the page open"
            );
            assert!(
                state.exit_hint.is_none(),
                "{zone:?}: {close:?} armed the exit"
            );
        }
    }
}

/// The command menu lists `Alt+E health` among its keys, and choosing it opens the page and
/// closes the menu.
#[test]
fn health_the_menu_entry_opens_the_page() {
    let mut state = State { ..shell(80, 24) };
    press(&mut state, Key::Ctrl('p'));
    for c in "health".chars() {
        press(&mut state, Key::Char(c));
    }
    let listed = bots_tui::state::palette_listed(&state);
    assert_eq!(
        listed.first().map(|entry| entry.command.clone()),
        Some(Command::Health),
        "{listed:?}"
    );
    assert!(press(&mut state, Key::Enter).is_empty());
    assert!(state.palette.is_none(), "the menu stayed open");
    assert!(state.health.is_some(), "the entry opened no page");
}

/// A list longer than its room moves its pick one stop with the arrows and with the wheel, wraps
/// at both ends, and the draw keeps the picked bot with its command in view under the count of
/// what stands above. The page keys belong to a run's page, not to the list's pick.
#[test]
fn health_the_arrows_and_wheel_move_the_pick_of_a_long_list() {
    let mut state = State {
        mouse: true,
        ..shell(80, 24)
    };
    state.status.rows.rows = (0..12)
        .map(|at| StatusRow {
            kind: "bot".to_string(),
            bot_id: format!("bot{at:02}"),
            state: "needs-reinstall".to_string(),
            fix: Some(format!("bots schedule install bot{at:02}")),
            ..StatusRow::default()
        })
        .collect();
    press(&mut state, Key::Alt('e'));
    let pick = |state: &State| bots_tui::state::picked_health(state);
    let bot = |name: &str| Some(bots_tui::state::HealthPick::Bot(name.to_string()));
    assert_eq!(
        pick(&state),
        bot("bot00"),
        "the pick starts on the first bot"
    );
    press(&mut state, Key::Down);
    assert_eq!(pick(&state), bot("bot01"));
    update(&mut state, Msg::Wheel { up: false });
    assert_eq!(
        pick(&state),
        bot("bot02"),
        "the wheel moves as the arrows do"
    );
    press(&mut state, Key::Up);
    press(&mut state, Key::Up);
    assert_eq!(pick(&state), bot("bot00"));
    // The pick wraps at both ends.
    press(&mut state, Key::Up);
    assert_eq!(
        pick(&state),
        bot("bot11"),
        "Up from the first stop wraps to the last"
    );
    press(&mut state, Key::Down);
    assert_eq!(
        pick(&state),
        bot("bot00"),
        "Down from the last stop wraps to the first"
    );
    // The draw keeps the picked bot with its command in view and counts what stands outside.
    for _ in 0..11 {
        press(&mut state, Key::Down);
    }
    assert_eq!(pick(&state), bot("bot11"));
    let drawn = draw(&state, 80, 24).join("\n");
    assert!(drawn.contains("bots schedule install bot11"), "{drawn}");
    assert!(drawn.contains("\u{2191} "), "{drawn}");
    // The page keys scroll a run's page, so they leave the list's pick where it stands.
    press(&mut state, Key::PageDown);
    assert_eq!(pick(&state), bot("bot11"));
}

/// A desk on the Chat tab with three bots, two of them waiting on a question, `gamma`'s asked
/// first, so the list's attention order is gamma, beta, then the rest.
fn waiting_desk() -> State {
    let mut state = State { ..shell(120, 40) };
    let bot = |id: &str| StatusRow {
        kind: "bot".to_string(),
        bot_id: id.to_string(),
        state: "ok".to_string(),
        ..StatusRow::default()
    };
    state.status.rows.rows = vec![bot("alpha"), bot("beta"), bot("gamma")];
    let ask = |id: &str, bot: &str, at: &str, options: &[&str]| InboxItem {
        id: ItemId(id.to_string()),
        bot_id: bot.to_string(),
        question: format!("Question {id}?"),
        state: ItemState::Open,
        at: at.to_string(),
        options: options.iter().map(|option| option.to_string()).collect(),
        ..InboxItem::default()
    };
    state.inbox.rows = vec![
        ask(
            "i1",
            "gamma",
            "2026-11-25T21:01:00.000Z",
            &["email", "chat"],
        ),
        ask("i2", "beta", "2026-11-25T21:02:00.000Z", &[]),
    ];
    // The first asks for a reply. The second is a permission of a command too old to show it.
    state.inbox.rows[0].facts.asks = Some("answer".to_string());
    state.chat_view.bot = Some(BotId("alpha".to_string()));
    state
}

/// One selection mark stands in the one view in sight: on the card's chosen row while the card
/// holds the page, and on the list's picked row while the layer covers the card.
#[test]
fn open_question_draws_one_selection_mark_in_the_view_in_sight() {
    let marks = |frame: &[String], mark: char| {
        frame
            .iter()
            .map(|row| row.chars().filter(|c| *c == mark).count())
            .sum::<usize>()
    };
    for (cols, rows) in [(120, 40), (80, 24)] {
        let mut state = waiting_desk();
        state.size = Size { cols, rows };
        press(&mut state, Key::Alt('n'));
        press(&mut state, Key::Down);
        assert!(state.overlay_view.on_card);
        // The card holds the page: its chosen row carries the one mark.
        let frame = draw(&state, cols, rows);
        assert_eq!(
            marks(&frame, '❯'),
            1,
            "{cols}x{rows}:\n{}",
            frame.join("\n")
        );
        // The list opens as a layer over the card: its picked row carries the one mark instead.
        bots_tui::state::open_list(&mut state);
        let frame = draw(&state, cols, rows);
        assert_eq!(
            marks(&frame, '›'),
            1,
            "{cols}x{rows}:\n{}",
            frame.join("\n")
        );
    }
}

/// Alt+N selects the next bot that needs you in the list's rank order, shows its page and opens
/// its question on the page's question screen, where an arrow chooses a reply and the send line
/// names what Enter would send. A second press walks on to the next waiting bot.
#[test]
fn alt_n_selects_the_next_waiting_bot_with_the_cursor_on_its_card() {
    let mut state = waiting_desk();
    let order: Vec<&str> = bots_tui::state::bots_by_attention(&state)
        .into_iter()
        .map(|row| row.bot_id.as_str())
        .collect();
    assert_eq!(order, ["gamma", "beta", "alpha"]);

    let effects = press(&mut state, Key::Alt('n'));
    assert!(
        !effects
            .iter()
            .any(|effect| matches!(effect, Effect::Answer { .. })),
        "{effects:?}"
    );
    assert_eq!(state.zone, bots_tui::state::Zone::Pane);
    assert_eq!(state.chat_view.bot, Some(BotId("gamma".to_string())));
    assert!(state.overlay_view.on_card);
    // The screen lists the replies with their numbers while none is chosen.
    let drawn = draw(&state, 120, 40).join("\n");
    assert!(drawn.contains("Question i1?"), "{drawn}");
    assert!(drawn.contains("1. email"), "{drawn}");
    assert!(drawn.contains("2. chat"), "{drawn}");
    // An arrow marks the first reply and Enter chooses it: the options fold into one send line
    // whose mark names what Enter would send.
    press(&mut state, Key::Down);
    draw(&state, 120, 40);
    press(&mut state, Key::Enter);
    assert_eq!(
        state.card.as_ref().and_then(|card| card.chosen_number()),
        Some(1),
        "Enter chose no first reply"
    );
    let drawn = draw(&state, 120, 40).join("\n");
    assert!(drawn.contains("Question i1?"), "{drawn}");
    assert!(drawn.contains("❯ 1. email"), "{drawn}");
    assert!(drawn.contains("Enter to send"), "{drawn}");

    press(&mut state, Key::Alt('n'));
    assert_eq!(state.chat_view.bot, Some(BotId("beta".to_string())));
    press(&mut state, Key::Down);
    let drawn = draw(&state, 120, 40).join("\n");
    assert!(drawn.contains("Question i2?"), "{drawn}");
    assert!(drawn.contains("❯ 3. No"), "{drawn}");
}

/// On the card a number chooses an answer and writes nothing, the send is named where the operator
/// can see it — in help at every width, and on the narrow question page's footer with the chosen
/// number —, `Esc` takes the choice back with the card still open, and a second `Esc` closes the
/// card.
#[test]
fn card_keys_choose_send_and_step_back() {
    for (cols, rows) in [(120, 40), (60, 24)] {
        let mut state = waiting_desk();
        state.size = Size { cols, rows };
        press(&mut state, Key::Alt('n'));
        let chosen = |state: &State| state.card.as_ref().and_then(|card| card.chosen_number());
        assert_eq!(
            bots_tui::state::context_stack(&state),
            vec![Context::Card, Context::Overlay]
        );
        assert_eq!(chosen(&state), None);

        assert!(!sends_an_answer(&press(&mut state, Key::Char('2'))));
        assert_eq!(chosen(&state), Some(2));
        // No key row draws on the page, so help names the send at every width.
        let listed: String = bots_tui::state::help_groups(&state)
            .into_iter()
            .map(|(_, labels)| labels.join(" "))
            .collect::<Vec<_>>()
            .join(" ");
        assert!(listed.contains("Enter Send"), "{cols}: {listed}");
        // The narrow question page still draws its bar, and it names the send with the number.
        if bots_tui::layout::chat::question_page(&state) {
            let footer = draw(&state, cols, rows)
                .last()
                .expect("a footer row")
                .clone();
            assert!(footer.contains("Enter Send 2"), "{cols}: {footer}");
        }

        press(&mut state, Key::Esc);
        assert_eq!(chosen(&state), None);
        assert!(
            state.overlay.is_some(),
            "the first Esc only takes the choice"
        );
        press(&mut state, Key::Esc);
        assert!(state.overlay.is_none(), "the second Esc closes the card");
    }
}

/// The first Enter sends the chosen reply and one that follows while it is on its way writes nothing.
#[test]
fn card_second_enter_while_sending_is_ignored() {
    let mut state = waiting_desk();
    press(&mut state, Key::Alt('n'));
    let mut written = Vec::new();
    for key in [Key::Char('2'), Key::Enter, Key::Enter] {
        written.extend(press(&mut state, key));
    }
    let answers: Vec<&str> = written
        .iter()
        .filter_map(|effect| match effect {
            Effect::SendAnswer(call) => Some(call.text.as_str()),
            _ => None,
        })
        .collect();
    assert_eq!(answers, ["chat"]);
}

/// A fresh card has nothing chosen, so a stray double press of Enter sends nothing.
#[test]
fn a_fresh_card_ignores_two_enters() {
    let mut state = waiting_desk();
    press(&mut state, Key::Alt('n'));
    for _ in 0..2 {
        assert!(!sends_an_answer(&press(&mut state, Key::Enter)));
    }
    assert!(state.card.is_some());
}

// ───────────────────────────────────────────────────────────────────
// PALETTE COMMANDS AND THE PAGE'S OWN KEYS
// ───────────────────────────────────────────────────────────────────

/// A shell whose status names two bots the screen can talk to, so an ask line has bots to name.
fn two_named_bots() -> State {
    let mut state = shell(80, 24);
    for id in ["hello", "digest"] {
        state.status.rows.rows.push(StatusRow {
            kind: "bot".to_string(),
            bot_id: id.to_string(),
            ..StatusRow::default()
        });
    }
    state
}

/// Opens the menu and types a line into its filter, one key per character.
fn type_in_menu(state: &mut State, line: &str) {
    press(state, Key::Ctrl('p'));
    for c in line.chars() {
        press(state, Key::Char(c));
    }
}

/// The menu's line that names one bot at a time, in the order named, sends to the first bot now and
/// queues the rest behind it, and the toast names every bot asked.
#[test]
fn the_ask_line_sends_one_message_to_each_bot_named() {
    let mut state = two_named_bots();
    type_in_menu(&mut state, "ask @hello @DIGEST @hello is main green?");
    let effects = press(&mut state, Key::Enter);
    assert!(state.palette.is_none(), "a sent ask closes the menu");
    assert!(
        effects.iter().any(|effect| matches!(
            effect,
            Effect::ChatSend { bot, text } if bot.0 == "hello" && text == "is main green?"
        )),
        "the first bot named is sent to first: {effects:?}"
    );
    // A bot named twice is asked once, and the case of a name does not matter.
    let queued: Vec<&str> = state
        .chat_view
        .asks
        .iter()
        .map(|ask| ask.bot.0.as_str())
        .collect();
    assert_eq!(queued, ["digest"]);
    let toast = state.toast.as_ref().expect("the ask says whom it asked");
    assert_eq!(toast.text, "Asked hello, digest");
}

/// On the page of a bot whose id opens with `ask`, the ask line still runs the ask command: a
/// command matched by its own name ranks above a verb whose detail only names the bot, so Enter
/// sends the ask and never arms a run.
#[test]
fn the_ask_line_outranks_a_verb_on_a_bot_named_ask() {
    let mut state = two_named_bots();
    state.status.rows.rows.push(StatusRow {
        kind: "bot".to_string(),
        bot_id: "asker".to_string(),
        ..StatusRow::default()
    });
    state.chat_view.bot = Some(BotId("asker".to_string()));
    type_in_menu(&mut state, "ask @hello is main green?");
    let listed = bots_tui::state::palette_listed(&state);
    assert_eq!(
        listed.first().map(|entry| entry.command.clone()),
        Some(Command::Ask),
        "the ask command is not first: {listed:?}"
    );
    let effects = press(&mut state, Key::Enter);
    assert!(
        effects.iter().any(|effect| matches!(
            effect,
            Effect::ChatSend { bot, text } if bot.0 == "hello" && text == "is main green?"
        )),
        "Enter did not send the ask: {effects:?}"
    );
}

/// An ask line that names no bot, a bot the checkout does not hold, or no words sends nothing,
/// keeps the menu open on the typed line and says what is wrong under it.
#[test]
fn a_wrong_ask_line_sends_nothing_and_says_why() {
    for (line, refusal) in [
        ("ask is main green?", "name a bot first: ask @bot <text>"),
        (
            "ask @nobody hi",
            "no bot named @nobody here; nothing was sent",
        ),
        ("ask @hello", "say what to ask after the bots"),
    ] {
        let mut state = two_named_bots();
        type_in_menu(&mut state, line);
        let effects = press(&mut state, Key::Enter);
        assert!(effects.is_empty(), "{line:?} asked for {effects:?}");
        let palette = state
            .palette
            .as_ref()
            .expect("a refused ask keeps the menu");
        assert_eq!(palette.filter, line, "the typed line is kept to mend");
        assert_eq!(palette.refusal.as_deref(), Some(refusal), "{line:?}");
        let drawn = draw(&state, 80, 24).join("\n");
        assert!(
            drawn.contains(refusal),
            "{line:?} draws no refusal:\n{drawn}"
        );
        // Typing again clears the refusal, so the line under the filter never outlives its cause.
        press(&mut state, Key::Char('x'));
        let palette = state.palette.as_ref().expect("the menu stays open");
        assert_eq!(palette.refusal, None);
    }
}

/// The settings command opens the settings list, where each row names a setting and the value in
/// effect, the picked row carries the arrow, and the health page's own Esc closes it.
#[test]
fn the_settings_command_opens_the_settings_sheet() {
    let mut state = shell(80, 40);
    type_in_menu(&mut state, "settings");
    press(&mut state, Key::Enter);
    let health = state.health.as_ref().expect("settings opens the sheet");
    assert!(health.settings);
    let frame = draw(&state, 80, 40);
    let drawn = frame.join("\n");
    for (name, value) in [
        ("Theme", "dark"),
        ("Mouse", "off"),
        ("Notices", "off"),
        ("Motion", "on"),
        ("Glyphs", "unicode"),
        ("Editor", "none"),
    ] {
        let row = frame
            .iter()
            .find(|row| row.contains(name))
            .unwrap_or_else(|| panic!("the list draws no {name}:\n{drawn}"));
        assert!(
            row.trim_end().ends_with(value),
            "{name} draws no {value}: {row}"
        );
    }
    let picked = frame
        .iter()
        .find(|row| row.contains("Theme"))
        .expect("the list names the theme");
    assert!(
        picked.starts_with('\u{2192}'),
        "the picked row carries no arrow: {picked}"
    );
    for words in [
        "Colours of the screen: dark or mono",
        "Type to search",
        "Enter/Space to change",
        "Esc to close",
    ] {
        assert!(
            drawn.contains(words),
            "the sheet draws no {words:?}:\n{drawn}"
        );
    }
    press(&mut state, Key::Esc);
    assert!(state.health.is_none(), "Esc closes the settings list");
}

/// A value too long for its row clips with an ellipsis on the one row, and every setting stays
/// listed with the picked one's meaning under the rows.
#[test]
fn a_long_setting_value_clips_on_its_row_and_the_list_stays_whole() {
    let editor =
        "/Users/ada/Applications/Editors/bin/a-very-long-editor-name --wait --reuse-window";
    let mut state = shell(60, 40);
    state.editor = Some(editor.split(" ").map(str::to_string).collect());
    type_in_menu(&mut state, "settings");
    press(&mut state, Key::Enter);
    // Walk the pick down to the editor, whose value is the long one.
    for _ in 0..5 {
        press(&mut state, Key::Down);
    }
    assert_eq!(
        bots_tui::state::picked_setting(&state),
        Some(bots_tui::state::Setting::Editor)
    );
    let frame = draw(&state, 60, 40);
    let drawn = frame.join("\n");
    // The long value clips on its own row with the ellipsis, and no row wraps under it.
    let row = frame
        .iter()
        .find(|row| row.contains("Editor"))
        .expect("the list names the editor");
    assert!(
        row.contains('\u{2026}'),
        "the value clips with no ellipsis: {row}"
    );
    assert!(
        !row.contains("--reuse-window"),
        "the value draws whole: {row}"
    );
    // Every setting stays listed, and the picked one's meaning stands under the rows.
    for name in ["Theme", "Mouse", "Notices", "Motion", "Glyphs", "Editor"] {
        assert!(drawn.contains(name), "the list lost {name}:\n{drawn}");
    }
    assert!(
        drawn.contains("Set by VISUAL or EDITOR"),
        "the picked setting draws no meaning:\n{drawn}"
    );
}

/// A fresh temporary folder for one test, removed with everything in it when the guard drops.
/// The crate's own `test_dir` is private to its unit tests, so the integration tests keep this
/// one, and no test here ever touches the real settings file.
struct TestDir(std::path::PathBuf);

impl TestDir {
    fn new(name: &str) -> TestDir {
        let path =
            std::env::temp_dir().join(format!("bots-tui-keys-{}-{name}", std::process::id()));
        if path.exists() {
            let _ = std::fs::remove_dir_all(&path);
        }
        std::fs::create_dir_all(&path).expect("the temporary folder is made");
        TestDir(path)
    }

    fn join(&self, part: &str) -> std::path::PathBuf {
        self.0.join(part)
    }
}

impl Drop for TestDir {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

/// The bots list takes its keys: a letter types into the search and narrows the rows to the bots
/// it names, Backspace takes a letter back, a search that matches none says so, the arrows move
/// the pick, Enter opens the picked bot's page, and Esc takes the search back before it closes
/// the list.
#[test]
fn the_bots_list_keys_search_and_open_the_picked_bot() {
    let mut state = shell(80, 24);
    state.status.rows.rows = ["alpha", "beta", "gamma"]
        .into_iter()
        .map(|id| StatusRow {
            kind: "bot".to_string(),
            bot_id: id.to_string(),
            ..StatusRow::default()
        })
        .collect();
    bots_tui::state::open_list(&mut state);
    let listed = |state: &State| -> Vec<String> {
        bots_tui::state::listed_bots(state)
            .iter()
            .map(|row| row.bot_id.clone())
            .collect()
    };
    // A letter types into the search, and the rows narrow to the bots it names.
    for c in "bet".chars() {
        press(&mut state, Key::Char(c));
    }
    assert_eq!(state.bots_search, "bet");
    assert_eq!(listed(&state), ["beta"]);
    // Backspace takes a letter back.
    press(&mut state, Key::Backspace);
    assert_eq!(state.bots_search, "be");
    // Esc takes the search back first, and a second Esc closes the list.
    press(&mut state, Key::Esc);
    assert_eq!(state.bots_search, "");
    assert!(state.list_open, "the first Esc only takes the search back");
    press(&mut state, Key::Esc);
    assert!(!state.list_open, "the second Esc closes the list");
    // A search that matches no bot says so on the list.
    bots_tui::state::open_list(&mut state);
    for c in "zz".chars() {
        press(&mut state, Key::Char(c));
    }
    assert!(listed(&state).is_empty());
    let drawn = draw(&state, 80, 24).join("\n");
    assert!(drawn.contains("Nothing matches zz."), "{drawn}");
    press(&mut state, Key::Esc);
    assert!(state.list_open, "the first Esc only takes the search back");
    // The arrows move the pick over the rows the search leaves.
    let rows = listed(&state);
    assert_eq!(rows.len(), 3);
    assert_eq!(
        bots_tui::state::picked_bot(&state),
        rows.first().map(String::as_str)
    );
    press(&mut state, Key::Down);
    assert_eq!(
        bots_tui::state::picked_bot(&state),
        rows.get(1).map(String::as_str)
    );
    press(&mut state, Key::Up);
    assert_eq!(
        bots_tui::state::picked_bot(&state),
        rows.first().map(String::as_str)
    );
    // Enter opens the picked bot's page and closes the list over it.
    let opened = rows[1].clone();
    press(&mut state, Key::Down);
    press(&mut state, Key::Enter);
    assert_eq!(state.chat_view.bot, Some(BotId(opened)));
    assert!(!state.list_open, "Enter closes the list over the page");
}

/// The health list takes its keys: the arrows move the pick from stop to stop, Enter on a bot's
/// stop opens that bot's page, Enter on a listener line opens nothing, a note names no stop at
/// all, `i` names the ids and leaves them out again, and Esc closes.
#[test]
fn the_health_list_keys_open_each_kind_of_row() {
    // A bot that needs a repair, a listener down and a stale read over them, so every kind of
    // row stands: a note, a bot with the lines under it, and a listener.
    fn desk() -> State {
        let mut state = shell(80, 24);
        state.status.rows.rows = vec![StatusRow {
            kind: "bot".to_string(),
            bot_id: "digest".to_string(),
            state: "needs-reinstall".to_string(),
            fix: Some("bots schedule install digest".to_string()),
            ..StatusRow::default()
        }];
        state.status.rows.listeners = vec![ListenerRow {
            channel: "slack".to_string(),
            state: "down".to_string(),
            ..ListenerRow::default()
        }];
        state.status.error = Some("bots: index locked".to_string());
        state
    }
    // The stops are one for the bot and one for the listener; the note and the blanks name none.
    let mut state = desk();
    press(&mut state, Key::Alt('e'));
    let stops = bots_tui::state::health_stops(&state);
    assert_eq!(
        stops,
        vec![
            bots_tui::state::HealthPick::Bot("digest".to_string()),
            bots_tui::state::HealthPick::Listener(0),
        ],
        "one stop for the bot and one for the listener, and none for the note: {stops:?}"
    );
    assert_eq!(
        bots_tui::state::picked_health(&state),
        Some(bots_tui::state::HealthPick::Bot("digest".to_string())),
        "the pick starts on the first stop"
    );
    // Enter on the bot's stop opens its page and closes the list.
    press(&mut state, Key::Enter);
    assert_eq!(state.chat_view.bot, Some(BotId("digest".to_string())));
    assert!(state.health.is_none(), "Enter closes the health list");
    // Enter on the listener's stop opens nothing and leaves the list open.
    let mut state = desk();
    press(&mut state, Key::Alt('e'));
    press(&mut state, Key::Down);
    assert_eq!(
        bots_tui::state::picked_health(&state),
        Some(bots_tui::state::HealthPick::Listener(0))
    );
    let effects = press(&mut state, Key::Enter);
    assert!(
        effects.is_empty(),
        "a listener line opens nothing: {effects:?}"
    );
    assert!(state.health.is_some(), "the list stays open on a listener");
    // `i` names the ids and leaves them out again.
    assert!(!state.health.as_ref().expect("the list is open").ids);
    press(&mut state, Key::Char('i'));
    assert!(state.health.as_ref().expect("the list is open").ids);
    press(&mut state, Key::Char('i'));
    assert!(!state.health.as_ref().expect("the list is open").ids);
    // Esc closes the list.
    press(&mut state, Key::Esc);
    assert!(state.health.is_none(), "Esc closes the health list");
}

/// The settings list takes its keys: the arrows walk the pick down the six settings, Enter and
/// Space change each one to its next value, a letter types into the search and narrows the rows,
/// a search that matches none says so, and Esc takes the search back before it closes the list.
#[test]
fn the_settings_list_keys_change_each_setting() {
    use bots_tui::state::Setting;
    let mut state = shell(80, 40);
    type_in_menu(&mut state, "settings");
    press(&mut state, Key::Enter);
    let value = |state: &State, setting: Setting| -> String {
        bots_tui::state::settings_rows(state)
            .into_iter()
            .find(|row| row.setting == setting)
            .map(|row| row.value)
            .expect("the setting is listed")
    };
    // The pick starts on the first setting, and Enter and Space change it between its two values.
    assert_eq!(
        bots_tui::state::picked_setting(&state),
        Some(Setting::Theme)
    );
    assert_eq!(value(&state, Setting::Theme), "dark");
    press(&mut state, Key::Enter);
    assert_eq!(value(&state, Setting::Theme), "mono");
    press(&mut state, Key::Char(' '));
    assert_eq!(value(&state, Setting::Theme), "dark");
    // The mouse turns on and off.
    press(&mut state, Key::Down);
    assert_eq!(
        bots_tui::state::picked_setting(&state),
        Some(Setting::Mouse)
    );
    assert_eq!(value(&state, Setting::Mouse), "off");
    press(&mut state, Key::Enter);
    assert_eq!(value(&state, Setting::Mouse), "on");
    assert!(state.mouse);
    // The notices step through off, questions, and questions and failed runs.
    press(&mut state, Key::Down);
    assert_eq!(value(&state, Setting::Notices), "off");
    press(&mut state, Key::Enter);
    assert_eq!(value(&state, Setting::Notices), "questions");
    press(&mut state, Key::Enter);
    assert_eq!(value(&state, Setting::Notices), "questions and failed runs");
    press(&mut state, Key::Enter);
    assert_eq!(value(&state, Setting::Notices), "off");
    // The motion turns off and on.
    press(&mut state, Key::Down);
    assert_eq!(value(&state, Setting::Motion), "on");
    press(&mut state, Key::Enter);
    assert_eq!(value(&state, Setting::Motion), "off");
    assert!(state.settings.no_motion);
    // The glyphs change between unicode and ascii.
    press(&mut state, Key::Down);
    assert_eq!(value(&state, Setting::Glyphs), "unicode");
    press(&mut state, Key::Enter);
    assert_eq!(value(&state, Setting::Glyphs), "ascii");
    assert!(state.settings.ascii);
    // The editor never changes on the list: the start alone names it.
    press(&mut state, Key::Down);
    assert_eq!(
        bots_tui::state::picked_setting(&state),
        Some(Setting::Editor)
    );
    assert_eq!(value(&state, Setting::Editor), "none");
    press(&mut state, Key::Enter);
    assert_eq!(value(&state, Setting::Editor), "none");
    // A letter types into the search and narrows the rows to the settings it names.
    for c in "mo".chars() {
        press(&mut state, Key::Char(c));
    }
    let listed: Vec<Setting> = bots_tui::state::settings_rows(&state)
        .into_iter()
        .map(|row| row.setting)
        .collect();
    assert_eq!(listed, [Setting::Mouse, Setting::Motion]);
    // A search that matches no setting says so on the list.
    for c in "zz".chars() {
        press(&mut state, Key::Char(c));
    }
    assert!(bots_tui::state::settings_rows(&state).is_empty());
    let drawn = draw(&state, 80, 40).join("\n");
    assert!(drawn.contains("Nothing matches mozz."), "{drawn}");
    // Esc takes the search back first, and a second Esc closes the list.
    press(&mut state, Key::Esc);
    assert!(
        state.health.is_some(),
        "the first Esc only takes the search back"
    );
    assert_eq!(state.health.as_ref().expect("the list is open").search, "");
    press(&mut state, Key::Esc);
    assert!(state.health.is_none(), "the second Esc closes the list");
}

/// A setting a start flag, NO_COLOR or BOTS_NO_MOTION decided keeps the value the start gave it:
/// the list says what wins this start, and Enter leaves the value where the start put it.
#[test]
fn a_start_flag_or_variable_holds_its_setting() {
    use bots_tui::state::Setting;
    let mut state = shell(80, 40);
    state.settings.locks.theme = Some("NO_COLOR");
    state.settings.locks.mouse = Some("--mouse");
    state.settings.locks.motion = Some("BOTS_NO_MOTION");
    state.settings.theme = "mono";
    state.mouse = true;
    state.settings.no_motion = true;
    type_in_menu(&mut state, "settings");
    press(&mut state, Key::Enter);
    // Each held setting says what wins it, and keeps the value the start gave it.
    let rows = bots_tui::state::settings_rows(&state);
    let row = |setting: Setting| {
        rows.iter()
            .find(|row| row.setting == setting)
            .expect("the setting is listed")
    };
    assert_eq!(row(Setting::Theme).value, "mono");
    assert_eq!(row(Setting::Theme).explain, "NO_COLOR wins this start");
    assert_eq!(row(Setting::Mouse).value, "on");
    assert_eq!(row(Setting::Mouse).explain, "--mouse wins this start");
    assert_eq!(row(Setting::Motion).value, "off");
    assert_eq!(
        row(Setting::Motion).explain,
        "BOTS_NO_MOTION wins this start"
    );
    // The picked setting's line says it on the list too.
    let drawn = draw(&state, 80, 40).join("\n");
    assert!(drawn.contains("NO_COLOR wins this start"), "{drawn}");
    // Enter on each held setting changes nothing.
    press(&mut state, Key::Enter);
    assert_eq!(state.settings.theme, "mono");
    press(&mut state, Key::Down);
    press(&mut state, Key::Enter);
    assert!(state.mouse);
    press(&mut state, Key::Down);
    press(&mut state, Key::Down);
    press(&mut state, Key::Enter);
    assert!(state.settings.no_motion);
}

/// The settings file is written whole and privately: mode 600, through a new file in the same
/// folder and a rename, so no partial file stands beside it and a link at its name is replaced
/// rather than written through.
#[test]
fn the_settings_file_is_written_whole_and_privately() {
    use std::os::unix::fs::PermissionsExt as _;
    let dir = TestDir::new("settings-file-write");
    let path = dir.join("config/skilled-bots/ui.json");
    let stored = bots_tui::Stored {
        mono: true,
        mouse: false,
        notices: bots_tui::app::Bell {
            items: true,
            failed: true,
        },
        motion: false,
        ascii: true,
    };
    stored.write(&path).expect("the file is written");
    // What is written reads back whole, and the file is the owner's alone.
    assert_eq!(bots_tui::Stored::read(&path), Some(stored));
    let mode = std::fs::metadata(&path)
        .expect("it stands")
        .permissions()
        .mode();
    assert_eq!(mode & 0o777, 0o600);
    // The rename leaves no temporary file beside the one file.
    let folder = path.parent().expect("a folder");
    assert_eq!(std::fs::read_dir(folder).expect("it lists").count(), 1);
    // A link at the file's name is replaced, never written through.
    let target = dir.join("elsewhere");
    std::fs::write(&target, "kept").expect("the target is written");
    std::fs::remove_file(&path).expect("the file goes");
    std::os::unix::fs::symlink(&target, &path).expect("the link is made");
    bots_tui::Stored::default()
        .write(&path)
        .expect("the file is written");
    assert_eq!(std::fs::read_to_string(&target).expect("it reads"), "kept");
    assert!(!std::fs::symlink_metadata(&path)
        .expect("it stands")
        .file_type()
        .is_symlink());
}

/// A settings file that is missing or broken reads as nothing, so a start falls back to its
/// defaults, and an unwritable one fails the write, so a change says why it was not kept.
#[test]
fn a_missing_broken_or_unwritable_settings_file() {
    let dir = TestDir::new("settings-file-bad");
    let path = dir.join("config/skilled-bots/ui.json");
    // Missing reads as nothing.
    assert_eq!(bots_tui::Stored::read(&path), None);
    // Broken reads as nothing: empty, half written, or not an object at all.
    std::fs::create_dir_all(path.parent().expect("a folder")).expect("the folder is made");
    for text in ["", "{\"mouse\":", "[]", "7"] {
        std::fs::write(&path, text).expect("written");
        assert_eq!(bots_tui::Stored::read(&path), None, "{text:?}");
    }
    // Unwritable: a folder at the file's name cannot be renamed over, so the write fails.
    std::fs::remove_file(&path).expect("the file goes");
    std::fs::create_dir_all(&path).expect("the folder stands");
    assert!(
        bots_tui::Stored::default().write(&path).is_err(),
        "a folder at the file's name takes no write"
    );
}

/// A verb asks before it acts: the menu's pause entry opens the confirm line on the shown bot,
/// and a letter typed on the bots list is search text, not a command.
#[test]
fn the_menu_pause_entry_opens_the_confirm_line_on_the_shown_bot() {
    // On the bots list a letter types into the search, so the list's own words filter it.
    let mut listed = routines_state();
    bots_tui::state::open_list(&mut listed);
    let effects = press(&mut listed, Key::Char('p'));
    assert!(effects.is_empty(), "p runs nothing on the list");
    assert_eq!(listed.bots_search, "p", "p types into the list's search");
    // The menu's pause entry opens the confirm line on the shown bot and sends nothing.
    let mut state = routines_state();
    type_in_menu(&mut state, "pause");
    let effects = press(&mut state, Key::Enter);
    assert!(effects.is_empty(), "pause runs nothing before the confirm");
    let palette = state
        .palette
        .as_ref()
        .expect("pause opens the confirm line");
    assert_eq!(
        palette.confirm,
        Some((Verb::Pause, BotId("digest".to_string())))
    );
}

/// The menu's edit entry names why it cannot open an editor rather than doing nothing: outside a
/// checkout it cannot find the bot's file, and with no editor named it says which variable to set.
#[test]
fn the_menu_edit_entry_says_why_it_opens_no_editor() {
    let mut state = routines_state();
    state.editor = None;
    type_in_menu(&mut state, "edit");
    let effects = press(&mut state, Key::Enter);
    assert!(effects.is_empty());
    let line = state
        .last_error
        .as_ref()
        .expect("edit names why it did nothing");
    assert!(line.text.contains("no checkout"), "{}", line.text);

    state.last_error = None;
    state.checkout = Some("/repo".to_string());
    type_in_menu(&mut state, "edit");
    let effects = press(&mut state, Key::Enter);
    assert!(effects.is_empty());
    let line = state
        .last_error
        .as_ref()
        .expect("edit names the unset editor");
    assert!(line.text.contains("VISUAL or EDITOR"), "{}", line.text);

    state.editor = Some(vec!["vi".to_string()]);
    type_in_menu(&mut state, "edit");
    let effects = press(&mut state, Key::Enter);
    assert!(
        effects.iter().any(|effect| matches!(
            effect,
            Effect::EditFile { path, .. } if path.ends_with("bots/digest/BOT.md")
        )),
        "{effects:?}"
    );
}

/// Typing `answer` arms the waiting question, not a panel filter whose words also open with it,
/// so Enter opens the question as it did before the filters joined the menu.
#[test]
fn typing_answer_arms_the_waiting_question_before_the_filters() {
    let mut state = inbox_with_item();
    type_in_menu(&mut state, "answer");
    let listed = bots_tui::state::palette_listed(&state);
    assert!(
        matches!(
            listed.first().map(|entry| &entry.command),
            Some(Command::Answer(_))
        ),
        "{listed:?}"
    );
    assert!(bots_tui::state::palette_armed(&state));
}

// ───────────────────────────────────────────────────────────────────
// HOSTILE TEXT ACROSS THE WHOLE FRAME
// ───────────────────────────────────────────────────────────────────

/// The bot id a hostile payload carries: an escape that would clear the terminal.
const EVIL_BOT: &str = "evil\u{1b}[2J";

/// The question a hostile payload carries: NUL, DEL, a C1 control and a bidi override.
const EVIL_QUESTION: &str = "Ship\u{0}it\u{7f}now\u{9b}\u{202e}";

/// The question as a cell draws it, every control and the override replaced.
const CLEAN_QUESTION: &str = "Ship?it?now??";

/// The question as a surface draws it when it names each replaced character by its codepoint.
const SHOWN_QUESTION: &str = "Ship<U+0000>it<U+007F>now<U+009B><U+202E>";

/// A screen showing a bot whose id and waiting question come from a hostile payload, through the
/// status read and the inbox read as the screen takes them.
fn hostile_screen(cols: u16, rows: u16) -> State {
    let mut state = shell(cols, rows);
    state.status.rows.rows.push(StatusRow {
        kind: "bot".to_string(),
        bot_id: EVIL_BOT.to_string(),
        ..StatusRow::default()
    });
    on_fetched(
        &mut state,
        Surface::Inbox,
        0,
        Ok(Read {
            payload: Payload::Inbox(vec![InboxItem {
                id: ItemId("i1".to_string()),
                bot_id: EVIL_BOT.to_string(),
                question: EVIL_QUESTION.to_string(),
                state: ItemState::Open,
                at: "2026-11-25T21:10:00.000Z".to_string(),
                expires_at: "2099-01-01T00:00:00.000Z".to_string(),
                ..InboxItem::default()
            }]),
            warning: None,
        }),
    );
    state.chat_view.bot = Some(BotId(EVIL_BOT.to_string()));
    state
}

/// Lands the hostile bot's timeline, whose one question is the hostile item, so the page draws it as
/// the resting card in the timeline.
fn land_hostile_timeline(state: &mut State) {
    state.timelines.generation += 1;
    let generation = state.timelines.generation;
    update(
        state,
        Msg::Shown {
            bot: BotId(EVIL_BOT.to_string()),
            generation,
            outcome: Ok(Read {
                payload: Payload::Timeline(bots_tui::model::TimelinePayload {
                    version: 1,
                    bot_id: EVIL_BOT.to_string(),
                    transcript: "ok".to_string(),
                    runs: "ok".to_string(),
                    items: "ok".to_string(),
                    truncated: false,
                    entries: vec![bots_tui::model::TimelineEntry::Item(
                        bots_tui::model::ItemEntry {
                            id: ItemId("i1".to_string()),
                            at: "2026-11-25T21:10:00.000Z".to_string(),
                            question: EVIL_QUESTION.to_string(),
                            state: ItemState::Open,
                            expires_at: "2099-01-01T00:00:00.000Z".to_string(),
                            ..bots_tui::model::ItemEntry::default()
                        },
                    )],
                }),
                warning: None,
            }),
        },
    );
}

/// Asserts no drawn cell holds a control character or a bidi override, and no surface drew the
/// hostile text unreplaced. The terminal buffer skips a zero-width character, so text that skipped
/// `printable` shows as its letters run together (`Shipitnow`, `evil[2J`) rather than as a raw
/// control, and that is what the second check catches.
fn assert_no_raw_control(rows: &[String], case: &str) {
    for row in rows {
        for unreplaced in ["Shipit", "itnow", "evil[2J"] {
            assert!(
                !row.contains(unreplaced),
                "{case} drew hostile text without replacing it in {row:?}"
            );
        }
        for c in row.chars() {
            assert!(
                !c.is_control(),
                "{case} drew the control character {c:?} in {row:?}"
            );
            assert!(
                !matches!(c, '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}'),
                "{case} drew a bidi override in {row:?}"
            );
        }
    }
}

/// Text a bot writes crosses a trust boundary, so a control character or a bidi override in a bot
/// id or a question never reaches a cell raw anywhere it draws: the page's waiting row, the
/// composer's answer row and footer line, the resting and open card, the list layer and the menu's
/// answer entry, at a wide and a narrow size.
#[test]
fn hostile_text_never_reaches_the_frame_raw() {
    for (cols, rows) in [(140u16, 40u16), (80, 24)] {
        let mut state = hostile_screen(cols, rows);
        let page = draw(&state, cols, rows);
        assert_no_raw_control(&page, &format!("the page at {cols}x{rows}"));
        let text = page.join("\n");
        // The composer's answer row and the footer line draw the bot id with each control replaced.
        assert!(text.contains("evil?[2J"), "{cols}x{rows}: {text}");
        // The waiting row names each replaced character by its codepoint.
        assert!(text.contains(SHOWN_QUESTION), "{cols}x{rows}: {text}");
        // The pinned card names the question once, at both widths.
        assert!(
            page.iter().any(|row| row.contains("evil<U+001B>[2J asks")),
            "{cols}x{rows}: no pinned card names the question: {text}"
        );

        // With the bot's timeline read, the question draws as the resting card in the timeline.
        land_hostile_timeline(&mut state);
        let resting = draw(&state, cols, rows);
        assert_no_raw_control(&resting, &format!("the resting card at {cols}x{rows}"));
        let text = resting.join("\n");
        assert!(
            text.contains("evil<U+001B>[2J asks"),
            "{cols}x{rows}: no resting card names the question: {text}"
        );

        // The card opens on the waiting question.
        press(&mut state, Key::Alt('n'));
        assert!(
            state.overlay.is_some(),
            "{cols}x{rows}: Alt+N opened no card"
        );
        let card = draw(&state, cols, rows);
        assert_no_raw_control(&card, &format!("the card at {cols}x{rows}"));
        assert!(
            card.join("\n").contains(SHOWN_QUESTION),
            "{cols}x{rows}: {card:?}"
        );

        // The second Esc opens the list over the page, and the layer draws the replaced form.
        press(&mut state, Key::Esc);
        press(&mut state, Key::Esc);
        assert!(
            state.list_open,
            "{cols}x{rows}: the second Esc opened no list"
        );
        let list = draw(&state, cols, rows);
        assert_no_raw_control(&list, &format!("the list layer at {cols}x{rows}"));
        let text = list.join("\n");
        assert!(text.contains("evil?[2J"), "{cols}x{rows}: {text}");
        assert!(text.contains(CLEAN_QUESTION), "{cols}x{rows}: {text}");

        // The menu lists the question as an answer entry.
        type_in_menu(&mut state, "answer");
        let menu = draw(&state, cols, rows);
        assert_no_raw_control(&menu, &format!("the menu at {cols}x{rows}"));
        assert!(
            menu.join("\n").contains("evil?[2J: Ship?it?now??"),
            "{cols}x{rows}: {menu:?}"
        );
    }
}

/// Whether the effects send an answer.
fn sends_an_answer(effects: &[Effect]) -> bool {
    effects
        .iter()
        .any(|effect| matches!(effect, Effect::Answer { .. } | Effect::SendAnswer(_)))
}

/// Under `--mouse` a click on an answer chooses it, a second click on that answer sends nothing
/// either, and `Enter` sends it. A click on the question chooses nothing, and without the flag none acts.
#[test]
fn a_click_on_a_card_answer_chooses_it_and_never_sends() {
    let chosen = |state: &State| state.card.as_ref().and_then(|card| card.chosen_number());
    for (cols, rows) in [(140u16, 40u16), (80, 24)] {
        let mut state = inbox_with_item();
        state.size = Size { cols, rows };
        state.chat_view.bot = Some(BotId("digest".to_string()));
        press(&mut state, Key::Alt('n'));

        // The card holds a row of buttons under the mouse only, so each frame is read on its own.
        let mut still = state.clone();
        still.mouse = false;
        let (column, row) = cell_of(&draw(&still, cols, rows), 0, "No, and tell digest");
        assert!(update(&mut still, Msg::Click { column, row }).is_empty());
        assert_eq!(
            chosen(&still),
            None,
            "{cols}x{rows}: it acted without the flag"
        );

        state.mouse = true;
        let frame = draw(&state, cols, rows);
        let (q_column, q_row) = cell_of(&frame, 0, "Ship the release?");
        let mut question = state.clone();
        assert!(!sends_an_answer(&click(&mut question, q_column, q_row)));
        assert_eq!(chosen(&question), None, "{cols}x{rows}: the question chose");

        // The words open under the chosen answer and the rows above it give way, so the
        // answer's cell is read again in each frame: both clicks land on the answer itself.
        for _ in 0..2 {
            let frame = draw(&state, cols, rows);
            let (column, row) = cell_of(&frame, 0, "No, and tell digest");
            let effects = click(&mut state, column, row);
            assert!(!sends_an_answer(&effects), "{cols}x{rows}: a click sent");
            assert_eq!(chosen(&state), Some(3), "{cols}x{rows}");
        }
        let effects = press(&mut state, Key::Enter);
        assert!(
            sends_an_answer(&effects),
            "{cols}x{rows}: Enter sent nothing"
        );
    }
}

/// Esc undoes the nearest thing, one step a press, from typed words on the card: the choice (the
/// words stay), then the card, then the list opens, then the list closes, and no press ever leaves
/// the screen or sends.
#[test]
fn esc_walks_back_from_typed_words() {
    let mut state = inbox_with_item();
    state.size = Size {
        cols: 120,
        rows: 40,
    };
    state.chat_view.bot = Some(BotId("digest".to_string()));
    state.zone = bots_tui::state::Zone::Pane;
    press(&mut state, Key::Alt('n'));
    press(&mut state, Key::Char('3'));
    type_filter(&mut state, "ok");

    let mut effects = press(&mut state, Key::Esc);
    let card = state.card.as_ref().expect("the first Esc keeps the card");
    assert_eq!(card.chosen(), None);
    assert_eq!(card.words(), "ok", "the typed words stay");

    effects.extend(press(&mut state, Key::Esc));
    assert!(state.overlay.is_none(), "the second Esc closes the card");

    effects.extend(press(&mut state, Key::Esc));
    assert!(state.list_open, "the third Esc opened no list");
    assert_eq!(state.zone, bots_tui::state::Zone::Panel);

    effects.extend(press(&mut state, Key::Esc));
    assert!(!state.list_open, "the fourth Esc left the list open");
    assert_eq!(state.zone, bots_tui::state::Zone::Pane);
    assert!(
        !sends_an_answer(&effects)
            && !effects
                .iter()
                .any(|effect| matches!(effect, Effect::Quit { .. })),
        "{effects:?}"
    );
}

/// Ctrl+P opens the command menu from the help, health and detail sheets too: the sheet closes and
/// the menu lists the page's own commands, the menu Ctrl+P opens everywhere else.
#[test]
fn ctrl_p_opens_the_page_menu_from_every_sheet() {
    let page_menu = {
        let mut state = inbox_with_item();
        state.chat_view.bot = Some(BotId("digest".to_string()));
        press(&mut state, Key::Ctrl('p'));
        bots_tui::state::palette_listed(&state)
    };
    assert!(!page_menu.is_empty(), "the page's menu lists nothing");
    for sheet in ["help", "health", "detail"] {
        let mut state = inbox_with_item();
        state.chat_view.bot = Some(BotId("digest".to_string()));
        match sheet {
            "help" => state.help = Some(Help::default()),
            "health" => state.health = Some(bots_tui::state::Health::default()),
            _ => state.chat_detail = true,
        }
        assert_eq!(
            bots_tui::state::context_stack(&state).len(),
            1,
            "{sheet} is not a sheet of its own"
        );
        press(&mut state, Key::Ctrl('p'));
        assert!(state.palette.is_some(), "Ctrl+P on {sheet} opened no menu");
        assert!(
            state.help.is_none() && state.health.is_none() && !state.chat_detail,
            "Ctrl+P left {sheet} open"
        );
        assert_eq!(
            bots_tui::state::palette_listed(&state),
            page_menu,
            "the menu from {sheet} lists other commands than the page's"
        );
    }
}

/// Typing on the card keeps `Tab Bots` named where the operator can see it — in help at every
/// width, and on the narrow question page's bar —, and Tab is the way off the card that leaves the
/// words in place: the list opens over the card and the card comes back with its words on Esc.
#[test]
fn the_typing_footer_keeps_tab_bots_on_a_narrow_bar() {
    for cols in [80u16, 60] {
        let mut state = inbox_with_item();
        state.size = Size { cols, rows: 24 };
        state.chat_view.bot = Some(BotId("digest".to_string()));
        press(&mut state, Key::Alt('n'));
        press(&mut state, Key::Char('3'));
        press(&mut state, Key::Char('o'));
        // No key row draws on the page, so help names the way to the bots at every width.
        let help = bots_tui::state::help_lines(&state).join("\n");
        assert!(help.contains("Tab Bots"), "{cols}: {help}");
        // The narrow question page still draws its bar, and it names Tab Bots there.
        if bots_tui::layout::chat::question_page(&state) {
            let footer = draw(&state, cols, 24).last().expect("a footer row").clone();
            assert!(
                footer.contains("Tab Bots") && footer.contains("Esc Change"),
                "{cols} columns: {footer:?}"
            );
        }
        // Tab opens the list over the card and leaves the words in place.
        let words = state.card.as_ref().map(|card| card.words().to_string());
        assert!(words.is_some(), "{cols}: the card took no words");
        press(&mut state, Key::Tab);
        assert!(state.list_open, "{cols}: Tab opened no list");
        press(&mut state, Key::Esc);
        assert_eq!(
            state.card.as_ref().map(|card| card.words().to_string()),
            words,
            "{cols}: the words did not survive the way off the card"
        );
    }
}

/// One approval permission of `digest`: a short command in a checkout with a standing offer,
/// as the inbox read carries it, so its yes opens once the command and its place are drawn.
fn approval_item() -> InboxItem {
    InboxItem {
        id: ItemId("p1".to_string()),
        bot_id: "digest".to_string(),
        question: "Delete last year's build folders?".to_string(),
        state: ItemState::Open,
        at: "2026-11-25T21:10:00.000Z".to_string(),
        expires_at: "2026-11-26T01:14:04.000Z".to_string(),
        facts: bots_tui::model::QuestionFacts {
            asks: Some("approval".to_string()),
            asked: Some("Delete last year's build folders?".to_string()),
            args: Some(serde_json::json!({ "command": "rm -r dist/2025-*" })),
            masked: Some(false),
            command_kinds: Some(vec!["delete".to_string()]),
            kind_shown: Some("delete".to_string()),
            runs_in: Some(bots_tui::model::Whereabouts {
                kind: "checkout".to_string(),
                path: "~/code/shop".to_string(),
                branch: None,
            }),
            standing: Some(bots_tui::model::StandingOffer {
                offer: true,
                kind: Some("delete".to_string()),
                covers: Some("action".to_string()),
                max_hours: Some(24),
                ..Default::default()
            }),
            ..Default::default()
        },
        ..InboxItem::default()
    }
}

/// One live standing grant of `digest`, as `grants list --json` prints it.
fn standing_grant() -> bots_tui::model::StandingGrant {
    bots_tui::model::StandingGrant {
        grant_id: "g-7f3a".to_string(),
        bot_id: "digest".to_string(),
        kind: "send".to_string(),
        granted_by: "ada".to_string(),
        granted_at: "2026-11-25T20:00:00.000Z".to_string(),
        expires_at: "2026-11-26T20:00:00.000Z".to_string(),
        covers: Default::default(),
        action: Default::default(),
        target: Default::default(),
        item_id: Default::default(),
        question: Default::default(),
        uses: Default::default(),
        max_uses: Default::default(),
        last_used_at: Default::default(),
        last_run_id: Default::default(),
        state: Default::default(),
        ended_because: Default::default(),
    }
}

/// The menu lists the page of permissions and no revoke of its own, however many stand, so taking
/// one back always starts from the page that says what it covers.
#[test]
fn the_menu_leads_to_the_permissions_and_revokes_nothing() {
    let mut state = routines_state();
    state.grants.rows = vec![standing_grant()];
    press(&mut state, Key::Ctrl('p'));
    let names = menu_names(&state);
    assert!(names.contains(&"permissions".to_string()), "{names:?}");
    assert!(!names.contains(&"revoke".to_string()), "{names:?}");
}

/// A shell state with three named bots, each opened as a tab in order, the last one shown.
fn tabs_state(cols: u16, rows: u16) -> State {
    let mut state = shell(cols, rows);
    state.status.rows.rows = ["digest", "hello", "nightly-report"]
        .iter()
        .map(|id| StatusRow {
            kind: "bot".to_string(),
            bot_id: (*id).to_string(),
            ..StatusRow::default()
        })
        .collect();
    for id in ["digest", "hello", "nightly-report"] {
        bots_tui::update::tabs::open_or_focus(&mut state, id);
    }
    state
}

/// The id of the bot the page shows.
fn shown(state: &State) -> Option<String> {
    state.chat_view.bot.as_ref().map(|bot| bot.0.clone())
}

/// Ctrl+Right steps through the whole tab order and wraps, Ctrl+Left steps back, and Ctrl+W
/// outside text entry closes the active tab.
#[test]
fn tabs_ctrl_right_wraps_and_ctrl_w_closes_outside_typing() {
    let mut state = tabs_state(120, 32);
    assert_eq!(shown(&state).as_deref(), Some("nightly-report"));
    for expected in ["digest", "hello", "nightly-report"] {
        press(&mut state, Key::CtrlRight);
        assert_eq!(shown(&state).as_deref(), Some(expected));
    }
    press(&mut state, Key::CtrlLeft);
    assert_eq!(shown(&state).as_deref(), Some("hello"));
    press(&mut state, Key::Ctrl('w'));
    assert_eq!(shown(&state).as_deref(), Some("nightly-report"));
    let open: Vec<String> = bots_tui::state::tab_order(&state)
        .into_iter()
        .map(|bot| bot.0)
        .collect();
    assert_eq!(open, vec!["digest", "nightly-report"]);
    // The panel holding the keys closes the active tab as well.
    press(&mut state, Key::Tab);
    assert_eq!(state.zone, bots_tui::state::Zone::Panel);
    press(&mut state, Key::Ctrl('w'));
    assert_eq!(shown(&state).as_deref(), Some("digest"));
}

/// While the message box is typing Ctrl+W deletes the word before the caret and keeps every tab,
/// and a plain arrow keeps moving the caret.
#[test]
fn tabs_ctrl_w_deletes_a_word_while_typing() {
    let mut state = tabs_state(120, 32);
    press(&mut state, Key::Enter);
    assert_eq!(state.chat_view.mode, ChatMode::Typing);
    for c in "ship the release".chars() {
        press(&mut state, Key::Char(c));
    }
    press(&mut state, Key::Ctrl('w'));
    assert_eq!(state.chat_view.draft, "ship the ");
    assert_eq!(bots_tui::state::tab_order(&state).len(), 3);
    press(&mut state, Key::Left);
    assert_eq!(state.chat_view.caret, "ship the".chars().count());
    assert_eq!(shown(&state).as_deref(), Some("nightly-report"));
}

/// Ctrl+Right and Ctrl+Left move through the whole tab order and wrap while the message box is
/// typing, and Alt+B keeps stepping the caret by a word.
#[test]
fn tabs_ctrl_arrows_switch_while_typing() {
    let mut state = tabs_state(120, 32);
    press(&mut state, Key::Enter);
    for id in ["digest", "hello", "nightly-report"] {
        bots_tui::update::tabs::open_or_focus(&mut state, id);
        if state.chat_view.mode != ChatMode::Typing {
            press(&mut state, Key::Enter);
        }
        assert_eq!(shown(&state).as_deref(), Some(id));
        assert_eq!(state.chat_view.mode, ChatMode::Typing);
    }
    for expected in ["digest", "hello", "nightly-report"] {
        assert_eq!(state.chat_view.mode, ChatMode::Typing);
        press(&mut state, Key::CtrlRight);
        assert_eq!(shown(&state).as_deref(), Some(expected));
    }
    for expected in ["hello", "digest", "nightly-report"] {
        assert_eq!(state.chat_view.mode, ChatMode::Typing);
        press(&mut state, Key::CtrlLeft);
        assert_eq!(shown(&state).as_deref(), Some(expected));
    }
    for c in "one two".chars() {
        press(&mut state, Key::Char(c));
    }
    press(&mut state, Key::Alt('b'));
    assert_eq!(state.chat_view.caret, 4);
    assert_eq!(shown(&state).as_deref(), Some("nightly-report"));
}

/// No key row draws on the page, so the help panel names the tab keys only where they run: while
/// typing it leaves out the close key the mode yields, and with one tab it names no switch key but
/// the way to the bots. The help panel lists the tab keys and Alt+B/F word motion, never a Ctrl
/// word move.
#[test]
fn help_names_the_tab_keys_only_where_they_run() {
    let mut state = tabs_state(120, 32);
    press(&mut state, Key::Enter);
    // While typing, help leaves out the close key the mode yields to its own keys.
    let typing = bots_tui::state::help_lines(&state).join("\n");
    assert!(!typing.contains("Ctrl+W Close"), "{typing}");
    press(&mut state, Key::Char('?'));
    let shown_help = draw(&state, 120, 32).join("\n");
    assert!(
        shown_help.contains("Ctrl+\u{2190}\u{2192} Tabs"),
        "{shown_help}"
    );
    let help = bots_tui::state::help_lines(&state).join("\n");
    assert!(help.contains("Alt+B/F Word"), "{help}");
    assert!(help.contains("Ctrl+\u{2190}\u{2192} Tabs"), "{help}");
    assert!(!help.contains("Ctrl+\u{2190}\u{2192} word"), "{help}");
    press(&mut state, Key::Esc);
    press(&mut state, Key::Esc);
    let mut one = shell(120, 32);
    one.status.rows.rows = vec![StatusRow {
        kind: "bot".to_string(),
        bot_id: "digest".to_string(),
        ..StatusRow::default()
    }];
    bots_tui::update::tabs::open_or_focus(&mut one, "digest");
    // With one tab help names no switch key, but the way to the bots, and Esc opens the list.
    let help = bots_tui::state::help_lines(&one).join("\n");
    assert!(!help.contains("Tabs"), "{help}");
    assert!(help.contains("Esc Bots"), "{help}");
    press(&mut one, Key::Esc);
    assert!(one.list_open, "Esc opened no bots list");
    press(&mut one, Key::Esc);
    press(&mut one, Key::CtrlRight);
    assert_eq!(
        shown(&one).as_deref(),
        Some("digest"),
        "one tab steps nowhere"
    );
}

/// The terminal's Ctrl+arrow reports map to the tab keys, and a plain arrow keeps its own key.
#[test]
fn tabs_ctrl_arrows_map_from_the_terminal() {
    use crossterm::event::{KeyCode, KeyEvent, KeyModifiers};
    let map = |code, modifiers| bots_tui::event::map_key(KeyEvent::new(code, modifiers));
    assert_eq!(
        map(KeyCode::Left, KeyModifiers::CONTROL),
        Some(Key::CtrlLeft)
    );
    assert_eq!(
        map(KeyCode::Right, KeyModifiers::CONTROL),
        Some(Key::CtrlRight)
    );
    assert_eq!(map(KeyCode::Left, KeyModifiers::NONE), Some(Key::Left));
    assert_eq!(map(KeyCode::Right, KeyModifiers::NONE), Some(Key::Right));
}

/// A click on the health or the settings list only picks the row it lands on. A second click on
/// the picked row does what Enter does, and a click on a blank row or the title does nothing.
#[test]
fn a_click_picks_a_list_row_and_a_second_click_acts() {
    use bots_tui::state::{picked_health, picked_setting, settings_rows, HealthPick, Setting};
    let mut state = shell(80, 24);
    state.status.rows.rows = ["digest", "nightly"]
        .map(|id| StatusRow {
            kind: "bot".to_string(),
            bot_id: id.to_string(),
            state: "needs-reinstall".to_string(),
            fix: Some(format!("bots schedule install {id}")),
            ..StatusRow::default()
        })
        .to_vec();
    press(&mut state, Key::Alt('e'));
    let first = picked_health(&state);
    let frame = draw(&state, 80, 24);
    let (column, title) = cell_of(&frame, 0, "problems");
    click(&mut state, column, title);
    assert_eq!(picked_health(&state), first, "the title picks nothing");
    // The repair line stands under its bot and means that bot.
    let (column, repair) = cell_of(&frame, 0, "bots schedule install nightly");
    click(&mut state, column, repair);
    assert_eq!(
        picked_health(&state),
        Some(HealthPick::Bot("nightly".to_string()))
    );
    assert!(state.health.is_some(), "the first click opens nothing");
    let frame = draw(&state, 80, 24);
    let (column, repair) = cell_of(&frame, 0, "bots schedule install nightly");
    click(&mut state, column, repair);
    assert!(state.health.is_none(), "the second click opens the page");
    assert_eq!(state.chat_view.bot, Some(BotId("nightly".to_string())));

    let mut state = shell(80, 40);
    type_in_menu(&mut state, "settings");
    press(&mut state, Key::Enter);
    let motion = |state: &State| {
        settings_rows(state)
            .into_iter()
            .find(|row| row.setting == Setting::Motion)
            .map(|row| row.value)
            .expect("the setting is listed")
    };
    let frame = draw(&state, 80, 40);
    let (column, row) = cell_of(&frame, 0, "Motion");
    click(&mut state, column, row);
    assert_eq!(picked_setting(&state), Some(Setting::Motion));
    assert_eq!(motion(&state), "on", "the first click changes nothing");
    let frame = draw(&state, 80, 40);
    let (column, row) = cell_of(&frame, 0, "Motion");
    click(&mut state, column, row);
    assert_eq!(
        motion(&state),
        "off",
        "the second click does what Enter does"
    );
}
