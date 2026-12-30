// ───────────────────────────────────────────────────────────────────
// MODULE: Card Sweep Tests
// ───────────────────────────────────────────────────────────────────

//! One permission in every window from a low strip to a full one, opened there and also shrunk to
//! it. Wherever a yes can be chosen or sent, the card draws what that yes rests on. A no can be sent
//! wherever the card draws at all.

mod common;
#[path = "answer_flow/support.rs"]
mod support;

use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Mutex;

use ratatui::backend::TestBackend;
use ratatui::Terminal;
use serde_json::{json, Value};

use bots_tui::ids::ItemId;
use bots_tui::keys::Key;
use bots_tui::layout::chat::{card_drawn, question_screen_open};
use bots_tui::layout::overlay::card::{card_view, saw};
use bots_tui::screens::buttons::buttons;
use bots_tui::state::card::{Answer, Clock};
use bots_tui::state::{AnswerCall, AnswerError, Button, Effect, FailKind, Msg, Scope, State};
use bots_tui::update::update;
use bots_tui::Options;

use support::{click_blind, item, land_change, page, permission, press_blind, sent, ASKED};

const COLS: [u16; 7] = [20, 25, 30, 40, 60, 80, 120];
const ROWS: [u16; 8] = [6, 8, 9, 10, 12, 14, 24, 40];
const FULL: (u16, u16) = (120, 40);

/// One permission and the parts of it that a yes rests on.
struct Case {
    name: &'static str,
    fields: Value,
    command: String,
    path: String,
}

fn case(name: &'static str, change: impl FnOnce(&mut Value)) -> Case {
    let mut fields = permission();
    fields["standing"] = Value::Null;
    change(&mut fields);
    let text = |value: &Value| value.as_str().expect("a text").to_string();
    Case {
        name,
        command: text(&fields["args"]["command"]),
        path: text(&fields["where"]["path"]),
        fields,
    }
}

fn cases() -> Vec<Case> {
    let long = "rm -rf build/cache dist/assets coverage target/debug ".repeat(12);
    let deep = "~/code/storefront-rebuild/services/checkout-gateway/packages/web-client";
    vec![
        case("plain", |_| {}),
        case("long command", |fields| {
            fields["args"] = json!({ "command": long.trim_end() });
        }),
        case("long path", |fields| fields["where"]["path"] = json!(deep)),
        case("standing offer", |fields| {
            fields["standing"] = permission()["standing"].clone();
        }),
        case("warnings", |fields| {
            fields["clash"] = json!({ "row": "other", "command": "delete", "question": "post" });
        }),
    ]
}

fn resize(state: &mut State, (cols, rows): (u16, u16)) {
    update(state, Msg::Resize { cols, rows });
}

fn frame(state: &mut State) {
    card_drawn(state);
}

fn press(state: &mut State, key: Key) -> Vec<Effect> {
    let effects = press_blind(state, key);
    frame(state);
    effects
}

fn open(case: &Case, size: (u16, u16)) -> State {
    let mut state = page(vec![item(ASKED, "hello", case.fields.clone())]);
    state.mouse = true;
    resize(&mut state, size);
    press(&mut state, Key::Ctrl('n'));
    land_change(&mut state);
    frame(&mut state);
    state
}

/// Whether the card stands on the screen at all.
fn draws(state: &State) -> bool {
    !state.too_small() && card_view(state).is_some()
}

fn squash(text: &str) -> String {
    text.chars()
        .filter(|c| !c.is_whitespace() && !matches!(c, '│' | '↪'))
        .collect()
}

fn shown(state: &State) -> String {
    support::rows(state).join("\n")
}

/// The place and the expiry stand on the card as it is drawn now, and everything was read.
fn holds_facts(case: &Case, state: &State) -> Result<(), String> {
    let text = shown(state);
    let squashed = squash(&text);
    let card = state.card.as_ref().expect("a card");
    let fail = |what: &str| Err(format!("{what}\n{text}"));
    if card.unread().is_some() {
        return fail("a part was not read");
    }
    if !squashed.contains(&squash(&case.path)) {
        return fail("the place is not drawn");
    }
    let deadline = card.deadline(state.now).expect("an expiry");
    if !squashed.contains(&squash(&deadline.text)) && !squashed.contains(&squash(&deadline.short)) {
        return fail("the expiry is not drawn");
    }
    Ok(())
}

/// Everything a yes rests on: the facts, and the whole command or a row that says more of it is
/// out of sight.
fn holds(case: &Case, state: &State) -> Result<(), String> {
    holds_facts(case, state)?;
    let text = shown(state);
    // A mark row of its own, or the short mark at the right end of a drawn row, which is how a
    // window of one row says that more follows.
    let marked = text.lines().any(|row| {
        let row = row.trim_start_matches(['│', ' ']);
        (row.starts_with(['↑', '↓']) && row.contains(" more line"))
            || mark_at_end(row, '↑')
            || mark_at_end(row, '↓')
    });
    if !squash(&text).contains(&squash(&case.command)) && !marked {
        return Err(format!("the command is cut and nothing says so\n{text}"));
    }
    Ok(())
}

fn a_yes(answer: Option<Answer>) -> bool {
    matches!(answer, Some(Answer::Yes | Answer::Standing))
}

fn sends_a_yes(effects: &[Effect]) -> bool {
    sent(effects).is_some_and(|call| call.text != "deny")
}

/// Every yes that can be chosen or sent in this state has what it rests on in the frame. Both are
/// tried on a copy, so what counts is what really happens. A yes chosen by its number brings the
/// command back into a window too low to mark it, so the command is judged in the frame after.
fn check_yes(case: &Case, state: &State) -> Result<(), String> {
    if !draws(state) {
        return Ok(());
    }
    if a_yes(state.card.as_ref().and_then(|card| card.chosen())) {
        let keyed = sends_a_yes(&press(&mut state.clone(), Key::Enter));
        let clicked = click(&mut state.clone(), sends);
        if keyed || clicked.is_some_and(|effects| sends_a_yes(&effects)) {
            holds(case, state)?;
        }
    }
    let numbers = state
        .card
        .as_ref()
        .map_or_else(Vec::new, |card| card.numbers());
    for (key, number) in [('1', 1), ('2', 2)] {
        if !numbers.contains(&number) {
            continue;
        }
        let mut chosen = state.clone();
        press(&mut chosen, Key::Char(key));
        let now = chosen.card.as_ref().and_then(|card| card.chosen());
        if a_yes(now) && now != state.card.as_ref().and_then(|card| card.chosen()) {
            holds_facts(case, state)?;
            holds(case, &chosen)?;
        }
    }
    Ok(())
}

/// The button under the card that sends, or the footer's word for the key that does.
fn sends(button: &Button) -> bool {
    matches!(button, Button::Send(_) | Button::Footer(Key::Enter, _))
}

fn click(state: &mut State, wanted: impl Fn(&Button) -> bool) -> Option<Vec<Effect>> {
    let at = buttons(state)
        .into_iter()
        .find(|(button, _)| wanted(button))
        .map(|(_, cells)| (cells.x, cells.y))?;
    let effects = click_blind(state, at);
    frame(state);
    Some(effects)
}

/// Each answer of the card with its number.
fn answers(state: &State) -> Vec<(usize, Answer)> {
    let clock = Clock {
        now: state.now,
        offset: state.local_offset,
    };
    let card = state.card.as_ref().expect("a card");
    card.rows(clock)
        .iter()
        .map(|row| (row.number, row.answer))
        .collect()
}

/// The number that says no.
fn no_number(state: &State) -> usize {
    answers(state)
        .iter()
        .find(|(_, answer)| *answer == Answer::No)
        .expect("a permission offers a no")
        .0
}

fn check_no(state: &State) -> Result<(), String> {
    if !draws(state) {
        return Ok(());
    }
    let number = no_number(state);
    let denied = |effects: &[Effect]| sent(effects).is_some_and(|call| call.text == "deny");
    let text = shown(state);

    let mut keyed = state.clone();
    press(&mut keyed, Key::Char((b'0' + number as u8) as char));
    let effects = press(&mut keyed, Key::Enter);
    if !denied(&effects) {
        return Err(format!("no does not go by key\n{text}\n{}", shown(&keyed)));
    }

    let mut clicked = state.clone();
    let no = |button: &Button| matches!(button, Button::Answer(_, at) if *at == number);
    // The send line of a chosen answer can stand in place of the answers, so it is let go first.
    if !buttons(&clicked).iter().any(|(button, _)| no(button)) {
        click(&mut clicked, |button| matches!(button, Button::Change(_)));
    }
    click(&mut clicked, no);
    let effects = click(&mut clicked, sends);
    if !effects.is_some_and(|effects| denied(&effects)) {
        return Err(format!(
            "no does not go by click\n{text}\n{}",
            shown(&clicked)
        ));
    }
    Ok(())
}

/// Reads the card to its end, chooses each yes and moves the text under it, checking each frame.
fn walk(case: &Case, mut state: State) -> Result<(), String> {
    check_no(&state)?;
    let mut read_on = false;
    for _ in 0..80 {
        check_yes(case, &state)?;
        let unread = state.card.as_ref().is_some_and(|card| {
            card.unread().is_some() && card.chosen().is_none() && draws(&state)
        });
        if !unread {
            break;
        }
        let before = state.overlay_view.clone();
        read_on = true;
        let effects = press(&mut state, Key::Enter);
        assert!(sent(&effects).is_none(), "reading sent");
        // Where the text moves no further there is nothing more to read.
        if state.overlay_view == before {
            break;
        }
    }
    // Reading moved the text, so this is another frame.
    if read_on {
        check_no(&state)?;
    }
    for key in ['1', '2'] {
        let mut chosen = state.clone();
        press(&mut chosen, Key::Char(key));
        if !a_yes(chosen.card.as_ref().and_then(|card| card.chosen())) {
            continue;
        }
        check_yes(case, &chosen)?;
        for scroll in [Key::Up, Key::Up, Key::PageUp, Key::Down, Key::PageDown] {
            press(&mut chosen, scroll);
            check_yes(case, &chosen)?;
        }
    }
    Ok(())
}

/// The card opened at the size.
fn opened(case: &Case, size: (u16, u16)) -> Result<(), String> {
    walk(case, open(case, size))
}

/// The card opened on a full window, read there and shrunk, with a yes chosen before or not.
fn shrunk(case: &Case, size: (u16, u16), choose: Option<char>) -> Result<(), String> {
    let mut state = open(case, FULL);
    for _ in 0..80 {
        if state
            .card
            .as_ref()
            .is_some_and(|card| card.unread().is_none())
        {
            break;
        }
        press(&mut state, Key::Enter);
    }
    if let Some(key) = choose {
        press(&mut state, Key::Char(key));
    }
    resize(&mut state, size);
    if size == FULL {
        frame(&mut state);
        return walk(case, state);
    }
    // Nothing is chosen or sent before a frame of the new size.
    let before = state.card.as_ref().and_then(|card| card.chosen());
    let mut early = state.clone();
    if sent(&press_blind(&mut early, Key::Enter)).is_some() {
        return Err("an Enter before the frame sent".to_string());
    }
    let mut early = state.clone();
    for key in ['1', '2', '3'] {
        press_blind(&mut early, Key::Char(key));
    }
    if early.card.as_ref().and_then(|card| card.chosen()) != before {
        return Err("a digit before the frame chose".to_string());
    }
    frame(&mut state);
    check_yes(case, &state)?;
    // A yes chosen before the shrink is let go, so from here on this is the card shrunk without
    // one, which is walked on its own.
    if choose.is_some() && !a_yes(state.card.as_ref().and_then(|card| card.chosen())) {
        return check_no(&state);
    }
    walk(case, state)
}

/// Every way one card comes to every height of one width.
fn sweep(case: &Case, cols: u16) -> Vec<String> {
    let mut failures = Vec::new();
    for rows in ROWS {
        let size = (cols, rows);
        let mut note = |how: &str, result: Result<(), String>| {
            if let Err(why) = result {
                failures.push(format!("{} {cols}x{rows} {how}: {why}", case.name));
            }
        };
        note("opened", opened(case, size));
        note("shrunk", shrunk(case, size, None));
        note("shrunk after a yes", shrunk(case, size, Some('1')));
        if case.name == "standing offer" {
            note("shrunk after a standing yes", shrunk(case, size, Some('2')));
        }
    }
    failures
}

#[test]
fn a_yes_rests_on_what_is_drawn_and_a_no_always_goes() {
    let cases = cases();
    let failures: Vec<String> = std::thread::scope(|threads| {
        let runs: Vec<_> = cases
            .iter()
            .flat_map(|case| COLS.map(|cols| threads.spawn(move || sweep(case, cols))))
            .collect();
        runs.into_iter()
            .flat_map(|run| run.join().expect("the sweep runs"))
            .collect()
    });
    let kinds: std::collections::BTreeSet<String> = failures
        .iter()
        .map(|failure| failure.lines().next().unwrap_or_default().to_string())
        .collect();
    assert!(
        failures.is_empty(),
        "{} failures\n{}\n\n{}",
        failures.len(),
        kinds.into_iter().collect::<Vec<_>>().join("\n"),
        failures
            .iter()
            .take(8)
            .cloned()
            .collect::<Vec<_>>()
            .join("\n\n")
    );
}

// ───────────────────────────────────────────────────────────────────
// THE FRAME BEFORE A SENT YES
// ───────────────────────────────────────────────────────────────────

// These cases judge the buffer a terminal drew and not the rows of the card, so what counts is what
// the operator could see when the answer left.

/// The windows each case runs in: every height from 5 to 26, at the widths that hold the windows a
/// yes once went from unseen. `BOTS_SWEEP_FULL=1` adds every other width from 20 to 45 and the wider
/// ones where the layout changes, which takes several minutes. A card is cut anew for every width,
/// so nothing says that the widths left out here behave like the ones beside them.
fn sizes() -> Vec<(u16, u16)> {
    let widths: Vec<u16> = if std::env::var_os("BOTS_SWEEP_FULL").is_some() {
        let wider = [46, 47, 59, 60, 64, 68, 69, 79, 80, 81, 101, 120];
        (20..=45).chain(wider).collect()
    } else {
        vec![20, 24, 32, 34, 36, 40, 80, 120]
    };
    widths
        .into_iter()
        .flat_map(|cols| (5..=26).map(move |rows| (cols, rows)))
        .collect()
}

struct Sim {
    state: State,
    term: Terminal<TestBackend>,
    drawn: Vec<String>,
}

impl Sim {
    fn open(fields: &Value, size: (u16, u16)) -> Sim {
        let mut state = page(vec![item(ASKED, "hello", fields.clone())]);
        state.mouse = true;
        resize(&mut state, size);
        press_blind(&mut state, Key::Ctrl('n'));
        land_change(&mut state);
        let term = Terminal::new(TestBackend::new(size.0, size.1)).expect("a terminal");
        let mut sim = Sim {
            state,
            term,
            drawn: Vec::new(),
        };
        sim.frame();
        sim
    }

    fn fork(&self) -> Sim {
        let size = self.state.size;
        Sim {
            state: self.state.clone(),
            term: Terminal::new(TestBackend::new(size.cols, size.rows)).expect("a terminal"),
            drawn: self.drawn.clone(),
        }
    }

    fn frame(&mut self) {
        let size = self.state.size;
        self.term.backend_mut().resize(size.cols, size.rows);
        let state = &self.state;
        self.term
            .draw(|frame| bots_tui::screens::draw(frame, state, &Options::default()))
            .expect("a frame");
        card_drawn(&mut self.state);
        let buffer = self.term.backend().buffer();
        self.drawn = (0..size.rows)
            .map(|y| {
                (0..size.cols)
                    .map(|x| buffer[(x, y)].symbol())
                    .collect::<String>()
                    .trim_end()
                    .to_string()
            })
            .collect();
    }

    fn press(&mut self, key: Key) -> Vec<Effect> {
        let effects = press_blind(&mut self.state, key);
        self.frame();
        effects
    }

    fn resize(&mut self, size: (u16, u16)) {
        resize(&mut self.state, size);
        self.frame();
    }

    fn fail(&mut self) {
        update(
            &mut self.state,
            Msg::Answered {
                id: ItemId(ASKED.to_string()),
                text: "approve".to_string(),
                scope: Scope::Once,
                outcome: Err(AnswerError {
                    kind: FailKind::Exit(1),
                    refusal: None,
                    rerun: None,
                    line: "bots: broke".to_string(),
                }),
            },
        );
        self.frame();
    }

    fn read_to_end(&mut self) -> Result<(), String> {
        for _ in 0..80 {
            let Some(card) = self.state.card.as_ref() else {
                break;
            };
            if card.unread().is_none() || card.chosen().is_some() || self.state.too_small() {
                break;
            }
            let before = (self.state.overlay_view.clone(), card.turn());
            if sent(&self.press(Key::Enter)).is_some() {
                return Err(self.said("reading sent"));
            }
            let turn = self.state.card.as_ref().map(|card| card.turn());
            if (self.state.overlay_view.clone(), turn) == (before.0, Some(before.1)) {
                break;
            }
        }
        Ok(())
    }

    fn said(&self, what: &str) -> String {
        format!("{what}\n{}", self.drawn.join("\n"))
    }

    /// What `Enter` and a click on the words that send give now, each on a copy with no frame
    /// between, so both act on the buffer that stands.
    fn send_both_ways(&self) -> Vec<AnswerCall> {
        let keyed = press_blind(&mut self.state.clone(), Key::Enter);
        let mut clicked = self.state.clone();
        let cells = buttons(&clicked)
            .into_iter()
            .find(|(button, _)| sends(button))
            .map(|(_, cells)| (cells.x, cells.y));
        let by_click = cells.map_or_else(Vec::new, |at| click_blind(&mut clicked, at));
        [keyed, by_click]
            .iter()
            .filter_map(|effects| sent(effects).cloned())
            .collect()
    }
}

/// The parts of one permission in the order the card draws them, as words no other text holds.
#[derive(Clone)]
struct Asked {
    fields: Value,
    command: Vec<String>,
    beside: Vec<String>,
}

fn asked(words: usize, change: impl FnOnce(&mut Value)) -> Asked {
    let command: Vec<String> = (0..words).map(|n| format!("q{n:02}")).collect();
    let mut fields = permission();
    fields["standing"] = Value::Null;
    fields["args"] = json!({ "command": format!("rm {}", command.join(" ")) });
    change(&mut fields);
    Asked {
        fields,
        command,
        beside: Vec::new(),
    }
}

fn short() -> Asked {
    asked(1, |_| {})
}

fn offered(words: usize) -> Asked {
    asked(words, |fields| {
        fields["standing"] = permission()["standing"].clone();
    })
}

fn warned() -> Asked {
    asked(30, |fields| {
        fields["clash"] = json!({ "row": "other", "command": "delete", "question": "post" });
    })
}

fn with_fields() -> Asked {
    let mut case = asked(1, |_| {});
    case.fields["args"] = json!({ "command": "mail q00", "to": "zto", "text": "ztx" });
    case.beside = vec!["zto".to_string(), "ztx".to_string()];
    case
}

/// Whether the row carries the mark in front of answer `number`, which may stand in a button.
fn marks(row: &str, number: usize) -> bool {
    row.strip_prefix('❯').is_some_and(|rest| {
        rest.trim_start_matches(['[', ' '])
            .starts_with(&number.to_string())
    })
}

/// Whether the row ends in the short mark on this side: the arrow and a count, with the word
/// "more" where the row had room for it. Judged from the drawn cells, not from the card.
fn mark_at_end(row: &str, arrow: char) -> bool {
    let Some(at) = row.rfind(arrow) else {
        return false;
    };
    let rest = row[at + arrow.len_utf8()..].trim_start();
    let count = rest.strip_suffix(" more").unwrap_or(rest);
    !count.is_empty() && count.chars().all(|c| c.is_ascii_digit())
}

/// The frame shows answer `number` as chosen, asks for no more room, shows a row of the command and
/// marks each side on which rows of the command or of its fields are hidden.
fn honest(case: &Asked, number: usize, sim: &Sim) -> Result<(), String> {
    let rows: Vec<&str> = sim
        .drawn
        .iter()
        .map(|row| row.trim_start_matches(['│', ' ']))
        .collect();
    let Some(row) = rows.iter().find(|row| marks(row, number)) else {
        return Err(sim.said("a yes went and the frame shows it not chosen"));
    };
    let asks_for_room =
        |row: &&str| row.contains("Enlarge for Yes") || row.contains("Make the window");
    if row.contains("Needs more room") || rows.iter().any(asks_for_room) {
        return Err(sim.said("a yes went from a frame that asks for more room"));
    }
    let text = squash(&rows.concat());
    let shows = |word: &String| text.contains(word.as_str());
    if !case.command.iter().any(shows) {
        return Err(sim.said("a yes went with no row of the command"));
    }
    // A side is marked where a mark row of its own stands, or where the short mark stands at the
    // right end of a drawn row, which is how a window of one row says that more follows.
    let marked = |arrow: char| {
        rows.iter()
            .any(|row| (row.starts_with(arrow) && row.contains("more")) || mark_at_end(row, arrow))
    };
    let all: Vec<&String> = case.command.iter().chain(&case.beside).collect();
    if !all.first().is_some_and(|word| shows(word)) && !marked('↑') {
        return Err(sim.said("rows above are hidden and no mark says so"));
    }
    if !all.last().is_some_and(|word| shows(word)) && !marked('↓') {
        return Err(sim.said("rows below are hidden and no mark says so"));
    }
    Ok(())
}

/// Every yes that leaves from this frame, by key or by click, left from an honest one.
fn judge_sends(case: &Asked, sim: &Sim) -> Result<(), String> {
    for call in sim.send_both_ways() {
        if call.text != "approve" {
            continue;
        }
        let number = match call.scope {
            Some(Scope::Always { .. }) => 2,
            _ => 1,
        };
        honest(case, number, sim)?;
    }
    Ok(())
}

/// Each yes the card offers is chosen by its number. It stays chosen, the frames after it do not
/// change by themselves and it goes. With the text moved under it, or after a send that failed, a
/// yes still goes only from an honest frame.
fn yes_keys(case: &Asked, sim: &Sim) -> Result<(), String> {
    if !draws(&sim.state) {
        return Ok(());
    }
    let numbers = sim
        .state
        .card
        .as_ref()
        .map_or_else(Vec::new, |card| card.numbers());
    for (key, number) in [('1', 1), ('2', 2)] {
        let mut chosen = sim.fork();
        chosen.press(Key::Char(key));
        let answer = chosen.state.card.as_ref().and_then(|card| card.chosen());
        judge_sends(case, &chosen)?;
        if !numbers.contains(&number) || !a_yes(answer) {
            let offered = numbers.contains(&number)
                && answers(&sim.state)
                    .iter()
                    .any(|(at, answer)| *at == number && a_yes(Some(*answer)));
            if offered {
                return Err(chosen.said("an offered yes was taken back"));
            }
            continue;
        }
        let first = chosen.drawn.clone();
        chosen.frame();
        chosen.frame();
        if chosen.drawn != first {
            return Err(chosen.said("the frame changes with no input"));
        }
        if chosen.send_both_ways().is_empty() {
            return Err(chosen.said("a chosen yes does not go"));
        }
        let mut again = chosen.fork();
        if sent(&again.press(Key::Enter)).is_some() {
            again.fail();
            judge_sends(case, &again)?;
            again.press(Key::Char(key));
            judge_sends(case, &again)?;
        }
        for scroll in [
            Key::Up,
            Key::PageUp,
            Key::Down,
            Key::PageDown,
            Key::PageDown,
        ] {
            chosen.press(scroll);
            judge_sends(case, &chosen)?;
        }
    }
    Ok(())
}

/// The card opened and read at the size, and the card sent on a full window, folded away, refused
/// there and brought back at the size.
fn at_size(case: &Asked, size: (u16, u16)) -> Result<(), String> {
    let mut sim = Sim::open(&case.fields, size);
    check_no(&sim.state)?;
    sim.read_to_end()?;
    judge_sends(case, &sim)?;
    yes_keys(case, &sim)
}

fn brought_back(case: &Asked, size: (u16, u16)) -> Result<(), String> {
    for failed in [true, false] {
        let mut sim = Sim::open(&case.fields, FULL);
        sim.read_to_end()?;
        sim.press(Key::Char('1'));
        if sent(&sim.press(Key::Enter)).is_none() {
            return Err(sim.said("a yes does not go on a full window"));
        }
        sim.press(Key::Ctrl(']'));
        if failed {
            sim.fail();
        }
        sim.resize(size);
        sim.press(Key::Ctrl(']'));
        if !failed && !sim.send_both_ways().is_empty() {
            return Err(sim.said("an answer on its way went twice"));
        }
        judge_sends(case, &sim)?;
        if failed {
            sim.read_to_end()?;
            yes_keys(case, &sim)?;
        }
    }
    Ok(())
}

/// Runs a case at every size, one thread for each core.
fn every_size(run: impl Fn((u16, u16)) -> Result<(), String> + Sync) {
    let sizes = sizes();
    let next = AtomicUsize::new(0);
    let failures = Mutex::new(Vec::new());
    std::thread::scope(|threads| {
        for _ in 0..std::thread::available_parallelism().map_or(4, |cores| cores.get()) {
            threads.spawn(|| {
                while let Some(&(cols, rows)) = sizes.get(next.fetch_add(1, Ordering::Relaxed)) {
                    if let Err(why) = run((cols, rows)) {
                        let mut failures = failures.lock().expect("the list");
                        failures.push(((rows, cols), format!("{cols}x{rows}: {why}")));
                    }
                }
            });
        }
    });
    let mut failures = failures.into_inner().expect("the list");
    failures.sort();
    let at: Vec<String> = failures
        .iter()
        .map(|(_, why)| why.lines().next().unwrap_or_default().to_string())
        .collect();
    let first: Vec<&str> = failures
        .iter()
        .take(4)
        .map(|(_, why)| why.as_str())
        .collect();
    assert!(
        failures.is_empty(),
        "{} failures\n{}\n\n{}",
        at.len(),
        at.join("\n"),
        first.join("\n\n")
    );
}

#[test]
fn a_short_command_takes_a_yes_only_from_a_frame_that_shows_it() {
    let case = short();
    every_size(|size| at_size(&case, size));
}

#[test]
fn a_standing_permission_takes_a_yes_only_from_a_frame_that_shows_it() {
    for case in [offered(1), offered(14)] {
        every_size(|size| at_size(&case, size));
    }
}

#[test]
fn a_long_command_with_warnings_takes_a_yes_only_from_a_frame_that_shows_it() {
    let case = warned();
    every_size(|size| at_size(&case, size));
}

#[test]
fn fields_beside_a_command_are_marked_wherever_a_yes_goes() {
    let case = with_fields();
    every_size(|size| at_size(&case, size));
}

#[test]
fn a_folded_card_brought_back_takes_a_yes_only_from_a_frame_that_shows_it() {
    let case = short();
    every_size(|size| brought_back(&case, size));
}

#[test]
fn a_yes_that_failed_in_another_window_waits_until_the_command_was_read_there() {
    // Too long to be read in one frame of these windows, so the new size leaves a part unread.
    let case = asked(60, |_| {});
    for size in [(32, 10), (40, 12), (80, 12), (120, 14)] {
        let mut sim = Sim::open(&case.fields, FULL);
        sim.press(Key::Char('1'));
        assert!(sent(&sim.press(Key::Enter)).is_some(), "the yes goes");
        sim.resize(size);
        sim.fail();
        let card = sim.state.card.as_ref().expect("a card");
        assert!(card.unread().is_some(), "{size:?}: a part is unread");
        assert_eq!(card.chosen(), None, "{size:?}\n{}", sim.drawn.join("\n"));
        judge_sends(&case, &sim).unwrap_or_else(|why| panic!("{size:?}: {why}"));
    }
}

#[test]
fn a_question_takes_an_answer_only_from_a_frame_that_shows_it_chosen() {
    let replies = support::replies();
    every_size(|size| {
        let mut sim = Sim::open(&replies, size);
        sim.read_to_end()?;
        sim.press(Key::Char('2'));
        let chosen = |row: &String| marks(row.trim_start_matches(['│', ' ']), 2);
        if !sim.send_both_ways().is_empty() && !sim.drawn.iter().any(chosen) {
            return Err(sim.said("an answer went and the frame shows it not chosen"));
        }
        Ok(())
    });
}

#[test]
fn a_batch_sends_only_the_answers_its_frame_lists() {
    let batch = batch();
    every_size(|size| {
        let mut sim = Sim::open(&batch, size);
        for key in [Key::Char('1'), Key::Enter, Key::Char('2'), Key::Tab] {
            sim.read_to_end()?;
            if sent(&sim.press(key)).is_some() {
                return Err(sim.said("a batch went before its Send screen"));
            }
        }
        let text = squash(&sim.drawn.concat());
        let lists = text.contains("zem") && text.contains("zlo");
        match sim.send_both_ways().is_empty() || lists {
            true => Ok(()),
            false => Err(sim.said("a batch went and the frame does not list its answers")),
        }
    });
}

// ── The question screen ────────────────────────────────────────────

/// Two questions with two replies each, under words no other text holds.
fn batch() -> Value {
    let question = |id: &str, text: &str, replies: [&str; 2]| {
        json!({
            "id": id, "text": text, "required": true,
            "options": [{ "label": replies[0] }, { "label": replies[1] }],
            "asks": "answer",
            "facts": { "asks": "answer", "asked": text, "yesNo": false },
        })
    };
    json!({
        "asks": "answer", "asked": "Which way?", "question": "Which way?",
        "options": ["zem", "zch"],
        "questions": [
            question("q1", "Which way?", ["zem", "zch"]),
            question("q2", "How long?", ["zsh", "zlo"]),
        ],
    })
}

/// The batch with these replies picked, on its Send screen.
fn on_send_screen(first: char, size: (u16, u16)) -> Sim {
    let mut sim = Sim::open(&batch(), size);
    for key in [Key::Char(first), Key::Enter, Key::Char('2'), Key::Tab] {
        sim.read_to_end().expect("reading sends nothing");
        sim.press(key);
    }
    sim
}

/// Tells the card of `sim` a frame that was painted for `other`, and nothing may leave on it.
fn takes_no_answer_from(mut sim: Sim, other: &Sim, what: &str) {
    assert!(
        question_screen_open(&other.state),
        "{what}: {}",
        other.said("")
    );
    let mut painted = card_view(&other.state).expect("a frame");
    let card = sim.state.card.as_mut().expect("a card");
    // A frame of an older turn is dropped before its choice is looked at.
    painted.frame.turn = card.turn();
    saw(card, painted);
    assert!(sim.send_both_ways().is_empty(), "{what}: an answer went");
}

#[test]
fn the_question_screen_sends_only_the_answer_its_frame_drew_as_chosen() {
    let size = (80, 24);
    for case in [short(), offered(1)] {
        let open = Sim::open(&case.fields, size);
        let mut chosen = open.fork();
        chosen.press(Key::Char('1'));
        assert!(question_screen_open(&chosen.state));
        assert!(!chosen.send_both_ways().is_empty(), "the yes goes");
        takes_no_answer_from(chosen.fork(), &open, "nothing drawn as chosen");
        let mut no = open.fork();
        no.press(Key::Char('3'));
        takes_no_answer_from(chosen, &no, "a no drawn as chosen");
    }
    let listed = on_send_screen('1', size);
    assert!(question_screen_open(&listed.state));
    assert!(!listed.send_both_ways().is_empty(), "the set goes");
    takes_no_answer_from(listed, &on_send_screen('2', size), "another set drawn");
}

/// The buffer is judged wherever the question screen is what draws, here without the mouse. The sweeps
/// above judge it with the mouse.
#[test]
fn the_question_screen_takes_an_answer_only_from_a_buffer_that_shows_it() {
    let drawn = AtomicUsize::new(0);
    every_size(|size| {
        for case in [short(), offered(1)] {
            for key in ['1', '2'] {
                let mut sim = Sim::open(&case.fields, size);
                sim.state.mouse = false;
                sim.frame();
                sim.read_to_end()?;
                sim.press(Key::Char(key));
                if question_screen_open(&sim.state) {
                    drawn.fetch_add(1, Ordering::Relaxed);
                    judge_sends(&case, &sim)?;
                }
            }
        }
        let mut sim = on_send_screen('1', size);
        sim.state.mouse = false;
        sim.frame();
        if question_screen_open(&sim.state) && !sim.send_both_ways().is_empty() {
            drawn.fetch_add(1, Ordering::Relaxed);
            let text = squash(&sim.drawn.concat());
            if !(text.contains("zem") && text.contains("zlo")) {
                return Err(sim.said("a batch went and the frame does not list its answers"));
            }
        }
        Ok(())
    });
    assert!(
        drawn.load(Ordering::Relaxed) > 0,
        "the question screen never drew"
    );
}

// ── The windows each fault was seen in ─────────────────────────────

#[test]
fn a_yes_the_frame_refuses_is_let_go() {
    for size in [(32, 8), (36, 8), (40, 8), (32, 9)] {
        let case = offered(1);
        let mut sim = Sim::open(&case.fields, size);
        sim.read_to_end().expect("reading sends nothing");
        sim.press(Key::Char('2'));
        judge_sends(&case, &sim).unwrap_or_else(|why| panic!("{size:?}: {why}"));
    }
}

#[test]
fn a_folded_card_is_judged_anew_after_a_new_size() {
    let case = short();
    let mut sim = Sim::open(&case.fields, FULL);
    sim.press(Key::Char('1'));
    sim.press(Key::Enter);
    sim.press(Key::Ctrl(']'));
    sim.fail();
    sim.resize((34, 9));
    sim.press(Key::Ctrl(']'));
    judge_sends(&case, &sim).unwrap_or_else(|why| panic!("{why}"));
}

#[test]
fn a_window_of_two_rows_marks_what_it_hides_of_the_command() {
    for case in [asked(60, |_| {}), warned()] {
        for size in [(24, 9), (24, 10), (32, 9)] {
            let mut sim = Sim::open(&case.fields, size);
            sim.read_to_end().expect("reading sends nothing");
            sim.press(Key::Char('1'));
            judge_sends(&case, &sim).unwrap_or_else(|why| panic!("{size:?}: {why}"));
        }
    }
}

#[test]
fn a_failed_send_goes_again_only_while_the_command_stands() {
    for (case, size) in [(short(), (32, 9)), (offered(1), (36, 8))] {
        for key in ['1', '2'] {
            let mut sim = Sim::open(&case.fields, size);
            sim.read_to_end().expect("reading sends nothing");
            sim.press(Key::Char(key));
            if sent(&sim.press(Key::Enter)).is_none() {
                continue;
            }
            sim.fail();
            judge_sends(&case, &sim).unwrap_or_else(|why| panic!("{size:?}: {why}"));
        }
    }
}

#[test]
fn hidden_fields_are_marked_before_a_yes() {
    let case = with_fields();
    for size in [(24, 8), (80, 10)] {
        let mut sim = Sim::open(&case.fields, size);
        sim.read_to_end().expect("reading sends nothing");
        sim.press(Key::Char('1'));
        judge_sends(&case, &sim).unwrap_or_else(|why| panic!("{size:?}: {why}"));
    }
}
