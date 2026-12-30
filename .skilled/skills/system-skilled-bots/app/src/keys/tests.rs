// ───────────────────────────────────────────────────────────────────
// MODULE: Key Table Tests
// ───────────────────────────────────────────────────────────────────

//! The key table's tests: precedence, conditions, labels and the palette.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use super::*;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

const TEST_ROWS: &[Row] = &[
    Row {
        context: Context::Main,
        key: KeyMatch::Exact(Key::Char('q')),
        when: &[],
        action: Action::Quit,
        label: "q quit",
        description: "Test row",
        line: FooterLine::One,
    },
    Row {
        context: Context::Panel,
        key: KeyMatch::Exact(Key::Down),
        when: &[],
        action: Action::MoveDown,
        label: "down move",
        description: "Test row",
        line: FooterLine::One,
    },
    Row {
        context: Context::Main,
        key: KeyMatch::Exact(Key::Down),
        when: &[],
        action: Action::ToggleFocus,
        label: "down next",
        description: "Test row",
        line: FooterLine::One,
    },
];

const DIGIT_ROWS: &[Row] = &[Row {
    context: Context::Overlay,
    key: KeyMatch::Digit,
    when: &[When::NotTyping],
    action: Action::Pick(0),
    label: "1-9 pick",
    description: "Pick the reply with that number",
    line: FooterLine::Two,
}];

const PRINTABLE_ROWS: &[Row] = &[Row {
    context: Context::Palette,
    key: KeyMatch::Printable,
    when: &[],
    action: Action::PaletteType(' '),
    label: "type filter",
    description: "Test row",
    line: FooterLine::One,
}];

const GATED_ROWS: &[Row] = &[Row {
    context: Context::Overlay,
    key: KeyMatch::Exact(Key::Char('y')),
    when: &[When::NotTyping, When::NotSending],
    action: Action::CardEnter,
    label: "y test",
    description: "Test row",
    line: FooterLine::Two,
}];

const PALETTE_ROWS: &[Row] = &[
    Row {
        context: Context::Main,
        key: KeyMatch::Exact(Key::Char('x')),
        when: &[],
        action: Action::Quit,
        label: "Ctrl+D exit",
        description: "Press twice to leave the screen, the second press quits",
        line: FooterLine::One,
    },
    Row {
        context: Context::Main,
        key: KeyMatch::Exact(Key::Char('q')),
        when: &[],
        action: Action::Quit,
        label: "Ctrl+D exit",
        description: "Press twice to leave the screen, the second press quits",
        line: FooterLine::One,
    },
    Row {
        context: Context::Panel,
        key: KeyMatch::Exact(Key::Up),
        when: &[],
        action: Action::MoveUp,
        label: "↑↓ select",
        description: "Select the entry above or below in the menu",
        line: FooterLine::One,
    },
    Row {
        context: Context::Overlay,
        key: KeyMatch::Exact(Key::Esc),
        when: &[],
        action: Action::Close,
        label: "Esc close",
        description: "Close the open panel or prompt",
        line: FooterLine::One,
    },
];

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[test]
fn resolve_walks_the_context_stack() {
    let cond = Cond::default();
    assert_eq!(
        resolve_in(
            TEST_ROWS.iter(),
            &[Context::Panel, Context::Main],
            &Key::Down,
            &cond
        ),
        Some(Action::MoveDown)
    );
    assert_eq!(
        resolve_in(
            TEST_ROWS.iter(),
            &[Context::Main, Context::Panel],
            &Key::Down,
            &cond
        ),
        Some(Action::ToggleFocus)
    );
    assert_eq!(
        resolve_in(TEST_ROWS.iter(), &[Context::Page], &Key::Down, &cond),
        None
    );
    assert_eq!(
        resolve_in(TEST_ROWS.iter(), &[Context::Main], &Key::Char('x'), &cond),
        None
    );
}

#[test]
fn digit_row_returns_the_pressed_digit() {
    let open = Cond::default();
    let closed = Cond {
        typing: true,
        ..Cond::default()
    };
    let stack = [Context::Overlay];
    assert_eq!(
        resolve_in(DIGIT_ROWS.iter(), &stack, &Key::Char('3'), &open),
        Some(Action::Pick(3))
    );
    assert_eq!(
        resolve_in(DIGIT_ROWS.iter(), &stack, &Key::Char('9'), &open),
        Some(Action::Pick(9))
    );
    assert_eq!(
        resolve_in(DIGIT_ROWS.iter(), &stack, &Key::Char('0'), &open),
        None
    );
    assert_eq!(
        resolve_in(DIGIT_ROWS.iter(), &stack, &Key::Char('3'), &closed),
        None
    );
}

#[test]
fn printable_row_returns_the_pressed_char() {
    let cond = Cond::default();
    let stack = [Context::Palette];
    assert_eq!(
        resolve_in(PRINTABLE_ROWS.iter(), &stack, &Key::Char('k'), &cond),
        Some(Action::PaletteType('k'))
    );
    assert_eq!(
        resolve_in(PRINTABLE_ROWS.iter(), &stack, &Key::Char('\u{7}'), &cond),
        None
    );
}

#[test]
fn when_conditions_gate_a_row() {
    let stack = [Context::Overlay];
    let key = Key::Char('y');
    assert_eq!(
        resolve_in(GATED_ROWS.iter(), &stack, &key, &Cond::default()),
        Some(Action::CardEnter)
    );
    let blocked = [
        Cond {
            typing: true,
            ..Cond::default()
        },
        Cond {
            sending: true,
            ..Cond::default()
        },
    ];
    for cond in blocked {
        assert_eq!(resolve_in(GATED_ROWS.iter(), &stack, &key, &cond), None);
    }
}

#[test]
fn palette_lists_one_row_per_label() {
    let entries = palette_entries_in(PALETTE_ROWS.iter());
    assert_eq!(entries.len(), 2);
    assert_eq!(entries[0].label, "Ctrl+D exit");
    assert_eq!(entries[1].label, "↑↓ select");
}

/// The palette filter keeps the matching labels in table order and ignores case.
#[test]
fn palette_filter_keeps_matching_labels() {
    let labels = |filter: &str| -> Vec<&'static str> {
        palette_filtered(filter)
            .into_iter()
            .map(|row| row.label)
            .collect()
    };
    assert_eq!(
        labels("ex"),
        ["Ctrl+C Exit", "Ctrl+D Exit", "Ctrl+N Next question"]
    );
    assert_eq!(
        labels("EX"),
        ["Ctrl+C Exit", "Ctrl+D Exit", "Ctrl+N Next question"]
    );
    assert_eq!(palette_filtered("").len(), palette_entries().len());
    assert_eq!(labels("tabs"), ["Ctrl+←→ Tabs"]);
    assert!(palette_filtered("zzz").is_empty());
}

/// Enter runs the first row in table order that is bound where the palette was opened.
#[test]
fn palette_action_takes_the_first_bound_row() {
    let cond = Cond::default();
    assert_eq!(
        palette_action(
            "Ctrl+N Next question",
            &[Context::Panel, Context::Main],
            &cond
        ),
        Some(Action::NextNeedsYou)
    );
    assert_eq!(
        palette_action("Ctrl+N Next question", &[Context::Main], &cond),
        Some(Action::NextNeedsYou)
    );
    const LIST_ONLY: &[Row] = &[Row {
        context: Context::Panel,
        key: KeyMatch::Exact(Key::Down),
        when: &[],
        action: Action::MoveDown,
        label: "down move",
        description: "Test row",
        line: FooterLine::One,
    }];
    assert_eq!(
        palette_action_in(LIST_ONLY.iter(), "down move", &[Context::Main], &cond),
        None
    );
    assert_eq!(
        palette_action_in(
            LIST_ONLY.iter(),
            "down move",
            &[Context::Main, Context::Panel],
            &cond
        ),
        Some(Action::MoveDown)
    );
}

/// A row holds only when every condition it carries holds, and a row with none always holds.
#[test]
fn row_holds_reads_the_conditions() {
    let gated = Row {
        context: Context::Main,
        key: KeyMatch::Exact(Key::Char('i')),
        when: &[When::Confirming],
        action: Action::CardEnter,
        label: "i open",
        description: "Test row",
        line: FooterLine::One,
    };
    assert!(row_holds(
        &gated,
        &Cond {
            confirming: true,
            ..Cond::default()
        }
    ));
    assert!(!row_holds(&gated, &Cond::default()));
    let open = Row {
        context: Context::Main,
        key: KeyMatch::Exact(Key::Char('i')),
        when: &[],
        action: Action::CardEnter,
        label: "i open",
        description: "Test row",
        line: FooterLine::One,
    };
    assert!(row_holds(&open, &Cond::default()));
}

/// Every row carries a label, and the shell's rows stay inside the five shell contexts.
#[test]
fn every_row_has_a_label() {
    for row in rows() {
        let key = row.key;
        assert!(!row.label.is_empty(), "row {key:?} has no label");
    }
    for row in SHELL_ROWS {
        let context = row.context;
        let key = row.key;
        assert!(
            matches!(
                context,
                Context::Main
                    | Context::Panel
                    | Context::Page
                    | Context::Palette
                    | Context::TooSmall
                    | Context::Help
            ),
            "shell row {key:?} sits in {context:?}"
        );
    }
    assert_eq!(SHELL_ROWS.len(), 57);
}

/// No tab is left to switch, so Alt plus a digit and the brackets bind nothing in the panel or
/// on the page, and a digit binds only on a card, where it picks an answer.
#[test]
fn alt_digits_and_brackets_bind_nothing() {
    let cond = Cond::default();
    let stacks: [&[Context]; 2] = [
        &[Context::Panel, Context::Main],
        &[Context::Page, Context::Main],
    ];
    for stack in stacks {
        for key in [
            Key::Alt('1'),
            Key::Alt('2'),
            Key::Alt('3'),
            Key::Alt('4'),
            Key::Char('['),
            Key::Char(']'),
            Key::Char('1'),
        ] {
            // On the list a plain character is typed into its search.
            let typed = match key {
                Key::Char(c) if stack[0] == Context::Panel => Some(Action::SearchType(c)),
                _ => None,
            };
            assert_eq!(resolve(stack, &key, &cond), typed, "{key:?} on {stack:?}");
        }
    }
    assert_eq!(
        resolve(&[Context::Card, Context::Overlay], &Key::Char('2'), &cond),
        Some(Action::Pick(2))
    );
}

/// Tab moves the keys to the other zone from the panel, the page, the message box and the card,
/// and only the tabs of a card with several questions take it for themselves.
#[test]
fn tab_toggles_focus_from_every_zone() {
    let cond = Cond::default();
    let stacks: [&[Context]; 4] = [
        &[Context::Panel, Context::Main],
        &[Context::Page, Context::Main],
        &[Context::Composer],
        &[Context::Card, Context::Overlay],
    ];
    for stack in stacks {
        assert_eq!(
            resolve(stack, &Key::Tab, &cond),
            Some(Action::ToggleFocus),
            "{stack:?}"
        );
    }
    assert!(rows()
        .filter(|row| row.key == KeyMatch::Exact(Key::Tab))
        .all(|row| match row.action {
            Action::ToggleFocus => true,
            Action::NextQuestionTab => row.when == [When::Batch],
            _ => false,
        }));
}

/// Shift+Tab goes back a question on a card that asks several and reads as Tab everywhere else.
#[test]
fn shift_tab_reads_as_tab_outside_a_card_of_several_questions() {
    let card = [Context::Card, Context::Overlay];
    let batch = Cond {
        batch: true,
        ..Cond::default()
    };
    assert_eq!(
        resolve(&card, &Key::ShiftTab, &batch),
        Some(Action::PrevQuestionTab)
    );
    assert_eq!(
        resolve(&card, &Key::Tab, &batch),
        Some(Action::NextQuestionTab)
    );
    for stack in [
        &card[..],
        &[Context::Composer],
        &[Context::Panel, Context::Main],
    ] {
        assert_eq!(
            resolve(stack, &Key::ShiftTab, &Cond::default()),
            Some(Action::ToggleFocus),
            "{stack:?}"
        );
    }
}

/// Esc undoes the nearest thing, never quitting: a card goes one step back, a panel filter comes
/// off, a page at rest opens the bots list, and the open list closes on the next Esc.
#[test]
fn esc_ladder() {
    // The card decides what one step back means, so one row binds it in every state of the card.
    let card = [Context::Card, Context::Overlay];
    let states = [
        Cond::default(),
        Cond {
            typing: true,
            ..Cond::default()
        },
    ];
    for cond in states {
        assert_eq!(resolve(&card, &Key::Esc, &cond), Some(Action::CardEsc));
    }
    let typing = Cond {
        typing: true,
        ..Cond::default()
    };
    assert_eq!(
        resolve(&[Context::Composer], &Key::Esc, &typing),
        Some(Action::Close)
    );
    let page = [Context::Page, Context::Main];
    assert_eq!(
        resolve(&page, &Key::Esc, &Cond::default()),
        Some(Action::FocusPanel)
    );
    assert_eq!(
        resolve(
            &[Context::Panel, Context::Main],
            &Key::Esc,
            &Cond::default()
        ),
        // The open list closes on Esc, giving the keys back to the page.
        Some(Action::ToggleBotsList)
    );
    // The live view stands over the page, so its Esc closes the view before any rung of the page.
    assert_eq!(
        resolve(&[Context::Live], &Key::Esc, &Cond::default()),
        Some(Action::Close)
    );
    assert!(rows()
        .filter(|row| row.key == KeyMatch::Exact(Key::Esc))
        .all(|row| !matches!(row.action, Action::Quit | Action::Exit(_))));
}

/// Ctrl+P opens the palette from the main, the inbox and the chat stacks, and the question mark opens help there.
#[test]
fn ctrl_p_opens_palette_and_question_mark_opens_help() {
    let cond = Cond::default();
    let stacks: [&[Context]; 3] = [
        &[Context::Page, Context::Main],
        &[Context::Panel, Context::Main],
        &[Context::Main],
    ];
    for stack in stacks {
        assert_eq!(
            resolve(stack, &Key::Ctrl('p'), &cond),
            Some(Action::OpenPalette)
        );
        assert_eq!(
            resolve(stack, &Key::Char('?'), &cond),
            Some(Action::OpenHelp)
        );
    }
}

/// Ctrl+D asks to leave from every context the shell binds, and only the too-small screen leaves on one press.
#[test]
fn ctrl_d_quits() {
    let cond = Cond::default();
    let stacks: [&[Context]; 4] = [
        &[Context::Main],
        &[Context::Page, Context::Main],
        &[Context::Panel, Context::Main],
        &[Context::Palette],
    ];
    for stack in stacks {
        assert_eq!(
            resolve(stack, &Key::Ctrl('d'), &cond),
            Some(Action::Exit(ExitKey::CtrlD))
        );
    }
    assert_eq!(
        resolve(&[Context::TooSmall], &Key::Ctrl('d'), &cond),
        Some(Action::Quit)
    );
}

/// Ctrl+C asks to leave outside the palette, closes the palette, and is unbound on the too-small screen.
#[test]
fn ctrl_c_quits_and_emits_no_answer() {
    let cond = Cond::default();
    assert_eq!(
        resolve(&[Context::Page, Context::Main], &Key::Ctrl('c'), &cond),
        Some(Action::Exit(ExitKey::CtrlC))
    );
    assert_eq!(
        resolve(&[Context::Panel, Context::Main], &Key::Ctrl('c'), &cond),
        Some(Action::Exit(ExitKey::CtrlC))
    );
    assert_eq!(
        resolve(&[Context::Palette], &Key::Ctrl('c'), &cond),
        Some(Action::Close)
    );
    assert_eq!(resolve(&[Context::TooSmall], &Key::Ctrl('c'), &cond), None);

    // A 0x0 size is the too-small context, where Ctrl+C is unbound, so the size is set here.
    let mut state = crate::state::State {
        size: crate::state::Size { cols: 80, rows: 24 },
        ..crate::state::State::default()
    };
    let effects = crate::update::update(&mut state, crate::state::Msg::Key(Key::Ctrl('c')));
    assert!(effects.is_empty());
    let effects = crate::update::update(&mut state, crate::state::Msg::Key(Key::Ctrl('c')));
    assert_eq!(effects, vec![crate::state::Effect::Quit { code: 0 }]);
    assert!(!effects
        .iter()
        .any(|effect| matches!(effect, crate::state::Effect::Answer { .. })));
}

/// Typing in the palette filters the list, so a key that binds outside it never fires while the filter is open.
#[test]
fn palette_filter_pauses_shortcuts() {
    // A 0x0 size is the too-small context, where only Ctrl+D is bound, so the size is set here.
    let mut state = crate::state::State {
        size: crate::state::Size { cols: 80, rows: 24 },
        ..crate::state::State::default()
    };
    crate::update::update(&mut state, crate::state::Msg::Key(Key::Ctrl('p')));
    for c in ['e', 'x', ']', '[', '?'] {
        crate::update::update(&mut state, crate::state::Msg::Key(Key::Char(c)));
    }
    let palette = state.palette.as_ref().expect("the palette is open");
    assert_eq!(palette.filter, "ex][?");
    assert_eq!(
        resolve(&[Context::Palette], &Key::Char(']'), &Cond::default()),
        Some(Action::PaletteType(']'))
    );

    crate::update::update(&mut state, crate::state::Msg::Key(Key::Backspace));
    let palette = state.palette.as_ref().expect("the palette is open");
    assert_eq!(palette.filter, "ex][");
}

/// The palette's arrows move the selection, stop at both ends and keep the selection inside the drawn window.
#[test]
fn palette_up_and_down_move_the_selection() {
    // A 0x0 size is the too-small context, where only Ctrl+D is bound, so the size is set here.
    let mut state = crate::state::State {
        size: crate::state::Size { cols: 80, rows: 24 },
        ..crate::state::State::default()
    };
    // The shown bot names the bot its six verbs act on, so the menu holds more than two entries.
    state.chat_view.bot = Some(crate::ids::BotId("digest".to_string()));
    crate::update::update(&mut state, crate::state::Msg::Key(Key::Ctrl('p')));
    // The six verbs, the commands that open something, what a letter does
    // in the bots list and the other keys of the page, each named once. The output toggle keeps
    // its key entry, and the transcript stands apart as a command with no key, where the
    // transcript alone stood before.
    let count = crate::state::palette_listed(&state).len();
    assert_eq!(count, 30);

    crate::update::update(&mut state, crate::state::Msg::Key(Key::Down));
    let palette = state.palette.as_ref().expect("the palette is open");
    assert_eq!(palette.selected, 1);

    for _ in 0..40 {
        crate::update::update(&mut state, crate::state::Msg::Key(Key::Down));
    }
    let palette = state.palette.as_ref().expect("the palette is open");
    assert_eq!(palette.selected, count - 1);
    assert!(palette.scroll <= palette.selected);
    assert!(palette.selected < palette.scroll + crate::layout::palette::palette_visible(&state));

    crate::update::update(&mut state, crate::state::Msg::Key(Key::Up));
    let palette = state.palette.as_ref().expect("the palette is open");
    assert_eq!(palette.selected, count - 2);

    for _ in 0..40 {
        crate::update::update(&mut state, crate::state::Msg::Key(Key::Up));
    }
    let palette = state.palette.as_ref().expect("the palette is open");
    assert_eq!(palette.selected, 0);
    assert_eq!(palette.scroll, 0);
}

/// Every overlay row binds in the overlay context and carries a label the footer can draw.
#[test]
fn overlay_bindings_carry_labels() {
    assert_eq!(OVERLAY_ROWS.len(), 51);
    for row in OVERLAY_ROWS {
        let key = row.key;
        assert!(
            matches!(row.context, Context::Overlay | Context::Card),
            "row {key:?}"
        );
        assert!(!row.label.is_empty(), "row {key:?} has no label");
    }
}

/// A yes leaves only through `Enter`: no letter and no number is a command on a card.
#[test]
fn only_enter_sends_from_a_card() {
    let stack = [Context::Card, Context::Overlay];
    let cond = Cond::default();
    assert_eq!(resolve(&stack, &Key::Enter, &cond), Some(Action::CardEnter));
    assert_eq!(resolve(&stack, &Key::Esc, &cond), Some(Action::CardEsc));
    for c in ('a'..='z').chain('A'..='Z') {
        assert_eq!(
            resolve(&stack, &Key::Char(c), &cond),
            Some(Action::TypeChar(c)),
            "key {c}"
        );
    }
    for c in '1'..='9' {
        let digit = c.to_digit(10).map(|n| Action::Pick(n as u8));
        assert_eq!(resolve(&stack, &Key::Char(c), &cond), digit, "key {c}");
    }
}

/// The standing permission is a row of the card, so no key of its own and no letter reaches it.
#[test]
fn no_row_sends_a_permission_by_itself() {
    assert!(rows()
        .filter(|row| row.action == Action::CardEnter)
        .all(|row| row.key == KeyMatch::Exact(Key::Enter)));
}

/// While words are typed every letter is text, and the keys that edit a line hold.
#[test]
fn typing_on_a_card_takes_every_letter_as_text() {
    let cond = Cond {
        typing: true,
        ..Cond::default()
    };
    assert!(OVERLAY_ROWS
        .iter()
        .all(|row| !matches!(row.key, KeyMatch::Exact(Key::Char(_)))));
    for c in ['t', 'y', 'n'] {
        assert_eq!(
            resolve(&[Context::Overlay], &Key::Char(c), &cond),
            Some(Action::TypeChar(c))
        );
    }
    assert_eq!(
        resolve(&[Context::Overlay], &Key::Ctrl('j'), &cond),
        Some(Action::TypeChar('\n'))
    );
    assert_eq!(
        resolve(&[Context::Overlay], &Key::Ctrl('j'), &Cond::default()),
        None
    );
}

/// A card binds the same keys in each phase. Letters are text and the card decides what `Enter`
/// and `Esc` do.
#[test]
fn a_card_reads_letters_as_text() {
    let stack = [Context::Overlay];
    for cond in [
        Cond::default(),
        Cond {
            sending: true,
            ..Cond::default()
        },
    ] {
        for c in ['t', 'n', 'y'] {
            assert_eq!(
                resolve(&stack, &Key::Char(c), &cond),
                Some(Action::TypeChar(c))
            );
        }
        assert_eq!(resolve(&stack, &Key::Esc, &cond), Some(Action::CardEsc));
        assert_eq!(resolve(&stack, &Key::Ctrl('c'), &cond), Some(Action::Close));
        assert_eq!(
            resolve(&stack, &Key::Ctrl('d'), &cond),
            Some(Action::Exit(ExitKey::CtrlD))
        );
    }
}

/// The chat rows sit between the main context's palette keys and its two quit keys, so the page's own keys draw on line two ahead of the quit keys.
#[test]
fn shell_split_sits_before_the_main_quit_keys() {
    assert_eq!(SHELL_ROWS[SHELL_SPLIT].context, Context::Main);
    assert_eq!(SHELL_ROWS[SHELL_SPLIT].key, KeyMatch::Exact(Key::Ctrl('c')));
    assert_eq!(SHELL_ROWS[SHELL_SPLIT - 1].context, Context::Panel);
    assert_eq!(SHELL_ROWS[SHELL_SPLIT - 1].key, KeyMatch::Printable);
}

/// The chat rows add no palette entry, so the palette's frame is the same on the panel and the page.
#[test]
fn chat_rows_keep_their_count() {
    assert_eq!(CHAT_ROWS.len(), 77);
    assert_eq!(
        CHAT_ROWS
            .iter()
            .filter(|row| row.context == Context::Page)
            .count(),
        16
    );
    assert_eq!(
        CHAT_ROWS
            .iter()
            .filter(|row| row.context == Context::Composer)
            .count(),
        53
    );
    let listed: Vec<&'static str> = palette_entries().iter().map(|row| row.label).collect();
    let shell: Vec<&'static str> = SHELL_ROWS
        .iter()
        .chain(OVERLAY_ROWS)
        .map(|row| row.label)
        .collect();
    for row in CHAT_ROWS {
        if shell.contains(&row.label) {
            continue;
        }
        assert!(
            !listed.contains(&row.label),
            "{} reached the palette",
            row.label
        );
    }
}

/// A composer that types resolves against its own context alone, so the health and palette pages
/// stay one key away while a line is being written, and Alt+T opens nothing.
#[test]
fn the_composer_binds_health_and_palette_keys() {
    // A 0x0 size is the too-small context, where only Ctrl+D is bound, so the size is set here.
    let mut state = crate::state::State {
        size: crate::state::Size { cols: 80, rows: 24 },
        ..crate::state::State::default()
    };
    state.chat_view.mode = crate::state::ChatMode::Typing;
    let stack = crate::state::context_stack(&state);
    assert_eq!(stack, vec![Context::Composer]);
    let cond = crate::state::cond(&state);
    assert!(cond.typing, "the composer is not typing");
    assert_eq!(resolve(&stack, &Key::Alt('t'), &cond), None);
    assert_eq!(
        resolve(&stack, &Key::Alt('s'), &cond),
        Some(Action::ToggleBotsList)
    );
    assert_eq!(
        resolve(&stack, &Key::Alt('e'), &cond),
        Some(Action::OpenHealth)
    );
    assert_eq!(
        resolve(&stack, &Key::Ctrl('p'), &cond),
        Some(Action::OpenPalette)
    );
    // The live view shows a bot's run, so its key waits until the page shows a bot.
    assert_eq!(resolve(&stack, &Key::Ctrl('t'), &cond), None);
    state.chat_view.bot = Some(crate::ids::BotId("hello".to_string()));
    assert_eq!(
        resolve(&stack, &Key::Ctrl('t'), &crate::state::cond(&state)),
        Some(Action::OpenLive)
    );
    // Ctrl+K keeps cutting to the end of the line while typing and opens no menu.
    assert_eq!(
        resolve(&stack, &Key::Ctrl('k'), &cond),
        Some(Action::DeleteToEnd)
    );
}

/// The slash opens the command menu from the panel and the page, and types a slash in the message
/// box and in a card's typed answer, so no slash is ever lost where text is typed.
#[test]
fn slash_opens_the_menu_only_outside_text_fields() {
    let rest = Cond::default();
    for stack in [
        &[Context::Panel, Context::Main][..],
        &[Context::Page, Context::Main][..],
    ] {
        assert_eq!(
            resolve(stack, &Key::Char('/'), &rest),
            Some(Action::OpenPalette),
            "{stack:?}"
        );
    }
    let typing = Cond {
        typing: true,
        ..Cond::default()
    };
    assert_eq!(
        resolve(&[Context::Composer], &Key::Char('/'), &typing),
        Some(Action::TypeChar('/'))
    );
    let answering = Cond {
        typing: true,
        ..Cond::default()
    };
    assert_eq!(
        resolve(
            &[Context::Card, Context::Overlay],
            &Key::Char('/'),
            &answering
        ),
        Some(Action::TypeChar('/'))
    );
    // Ctrl+K opens no menu anywhere.
    assert!(rows()
        .filter(|row| row.key == KeyMatch::Exact(Key::Ctrl('k')))
        .all(|row| row.action != Action::OpenPalette));
}

/// A letter on the page starts a message, so none of the letters the bots list acts on is a command
/// there. The slash and the question mark keep theirs only while the box is empty.
#[test]
fn a_letter_on_the_page_is_text() {
    let page = [Context::Page, Context::Main];
    let empty = Cond {
        bot_shown: true,
        empty_draft: true,
        ..Cond::default()
    };
    let written = Cond {
        empty_draft: false,
        ..empty
    };
    for c in ('!'..='~').filter(|c| !"/?".contains(*c)) {
        assert_eq!(
            resolve(&page, &Key::Char(c), &empty),
            Some(Action::TypeChar(c))
        );
    }
    for (c, action) in [('/', Action::OpenPalette), ('?', Action::OpenHelp)] {
        assert_eq!(resolve(&page, &Key::Char(c), &empty), Some(action));
        assert_eq!(
            resolve(&page, &Key::Char(c), &written),
            Some(Action::TypeChar(c))
        );
    }
    let list = [Context::Panel, Context::Main];
    // On the list a letter is text for the search, and the two keys that lead on stay.
    for c in ['a', 'e', 'p', 'r'] {
        assert_eq!(
            resolve(&list, &Key::Char(c), &empty),
            Some(Action::SearchType(c))
        );
    }
    for (c, action) in [('/', Action::OpenPalette), ('?', Action::OpenHelp)] {
        assert_eq!(resolve(&list, &Key::Char(c), &empty), Some(action));
    }
}

/// Ctrl+T opens the steps from the panel, the page, an open card and a run's detail, and closes
/// them. A menu or a list of keys is left first, so there the key opens nothing.
#[test]
fn ctrl_t_opens_the_live_view_only_where_nothing_goes_before_it() {
    let shown = Cond {
        bot_shown: true,
        ..Cond::default()
    };
    for stack in [
        &[Context::Panel, Context::Main][..],
        &[Context::Page, Context::Main][..],
    ] {
        assert_eq!(
            resolve(stack, &Key::Ctrl('t'), &shown),
            Some(Action::OpenLive),
            "{stack:?}"
        );
        assert_eq!(resolve(stack, &Key::Ctrl('t'), &Cond::default()), None);
    }
    let run = Cond {
        run_open: true,
        ..shown
    };
    assert_eq!(
        resolve(&[Context::Health], &Key::Ctrl('t'), &run),
        Some(Action::OpenLive)
    );
    assert_eq!(
        resolve(&[Context::Live], &Key::Ctrl('t'), &shown),
        Some(Action::Close)
    );
    assert_eq!(
        resolve(&[Context::Card, Context::Overlay], &Key::Ctrl('t'), &shown),
        Some(Action::OpenLive)
    );
    for stack in [
        &[Context::Overlay][..],
        &[Context::Palette][..],
        &[Context::Help][..],
        &[Context::Health][..],
    ] {
        assert_eq!(
            resolve(stack, &Key::Ctrl('t'), &shown),
            None,
            "{stack:?} opened the view"
        );
    }
}

/// Alt+S over an open card folds the question away and opens the bots list, where on the page and
/// in the message box it only opens the list, and the other ways to another bot keep their actions
/// on the card.
#[test]
fn alt_s_over_a_card_folds_it_for_the_list() {
    let cond = Cond::default();
    let card = [Context::Card, Context::Overlay];
    assert_eq!(
        resolve(&card, &Key::Alt('s'), &cond),
        Some(Action::FoldToList)
    );
    assert_eq!(resolve(&card, &Key::Alt('j'), &cond), Some(Action::NextBot));
    assert_eq!(resolve(&card, &Key::Alt('k'), &cond), Some(Action::PrevBot));
    assert_eq!(
        resolve(&card, &Key::Alt('n'), &cond),
        Some(Action::NextNeedsYou)
    );
    assert_eq!(
        resolve(&[Context::Page, Context::Main], &Key::Alt('s'), &cond),
        Some(Action::ToggleBotsList)
    );
    assert_eq!(
        resolve(&[Context::Composer], &Key::Alt('s'), &cond),
        Some(Action::ToggleBotsList)
    );
    assert_eq!(
        resolve(&[Context::Panel, Context::Main], &Key::Alt('s'), &cond),
        Some(Action::ToggleBotsList)
    );
}

/// The live view keeps the page's own keys for what they do on the page, and binds no letter that
/// writes, so nothing typed in it reaches a bot.
#[test]
fn the_live_view_binds_its_own_keys() {
    assert_eq!(LIVE_ROWS.len(), 26);
    let stack = [Context::Live];
    let cond = Cond::default();
    for (key, action) in [
        (Key::Up, Action::MoveUp),
        (Key::Down, Action::MoveDown),
        (Key::Enter, Action::LiveFold),
        (Key::Ctrl('f'), Action::LiveFind),
        (Key::Char('n'), Action::LiveOlder),
        (Key::Char('N'), Action::LiveNewer),
        (Key::Char('c'), Action::LiveCopy),
        (Key::PageUp, Action::PageUp),
        (Key::PageDown, Action::PageDown),
        (Key::Home, Action::LiveTop),
        (Key::End, Action::LiveNewest),
        (Key::Ctrl('n'), Action::NextNeedsYou),
        (Key::Alt('n'), Action::NextNeedsYou),
        (Key::Ctrl('o'), Action::OpenAll),
        (Key::Alt('j'), Action::NextBot),
        (Key::Alt('k'), Action::PrevBot),
        (Key::Char('i'), Action::OpenRun),
        (Key::Char('r'), Action::Refresh),
        (Key::Char('?'), Action::OpenHelp),
        (Key::Ctrl('c'), Action::Close),
        (Key::Ctrl('d'), Action::Exit(ExitKey::CtrlD)),
    ] {
        assert_eq!(resolve(&stack, &key, &cond), Some(action), "{key:?}");
    }
    let letters: Vec<char> = ('!'..='~')
        .filter(|c| resolve(&stack, &Key::Char(*c), &cond).is_some())
        .collect();
    assert_eq!(letters, ['?', 'N', 'c', 'i', 'n', 'r']);
    let at_work = Cond {
        at_work: true,
        ..Cond::default()
    };
    assert_eq!(
        resolve(&stack, &Key::Ctrl('c'), &at_work),
        Some(Action::AskStop)
    );
    assert_eq!(resolve(&stack, &Key::Ctrl('c'), &cond), Some(Action::Close));
}

/// Alt+J and Alt+K show the next and the previous bot in the open live view, and the follow moves
/// with them.
#[test]
fn alt_j_and_k_keep_the_live_view_open_on_another_bot() {
    let mut state = crate::state::State {
        size: crate::state::Size { cols: 80, rows: 24 },
        ..crate::state::State::default()
    };
    state.status.rows.rows = ["digest", "hello"]
        .iter()
        .map(|id| crate::model::StatusRow {
            kind: "bot".to_string(),
            bot_id: (*id).to_string(),
            ..crate::model::StatusRow::default()
        })
        .collect();
    state.chat_view.bot = Some(crate::ids::BotId("digest".to_string()));
    let mut press = |key| {
        let effects = crate::update::update(&mut state, crate::state::Msg::Key(key));
        let followed: Vec<String> = effects
            .into_iter()
            .filter_map(|effect| match effect {
                crate::state::Effect::Follow { bot, .. } => Some(bot.0),
                _ => None,
            })
            .collect();
        (state.live.is_some(), followed)
    };
    assert_eq!(press(Key::Ctrl('t')), (true, vec!["digest".to_string()]));
    assert_eq!(press(Key::Alt('j')), (true, vec!["hello".to_string()]));
    assert_eq!(press(Key::Alt('k')), (true, vec!["digest".to_string()]));
}
