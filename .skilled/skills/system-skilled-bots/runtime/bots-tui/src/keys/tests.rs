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
    when: &[When::Options],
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
    when: &[
        When::NoOptions,
        When::NotTyping,
        When::NotGone,
        When::NotSending,
    ],
    action: Action::ApproveOnce,
    label: "y approve once",
    description: "Approve this one request",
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
    let open = Cond {
        has_options: true,
        ..Cond::default()
    };
    let closed = Cond::default();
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
        Some(Action::ApproveOnce)
    );
    let blocked = [
        Cond {
            has_options: true,
            ..Cond::default()
        },
        Cond {
            typing: true,
            ..Cond::default()
        },
        Cond {
            gone: true,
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
        ["Ctrl+C exit", "Ctrl+D exit", "Alt+N next waiting"]
    );
    assert_eq!(
        labels("EX"),
        ["Ctrl+C exit", "Ctrl+D exit", "Alt+N next waiting"]
    );
    assert_eq!(palette_filtered("").len(), palette_entries().len());
    assert_eq!(labels("tabs"), ["Ctrl+←→ tabs"]);
    assert!(palette_filtered("zzz").is_empty());
}

/// Enter runs the first row in table order that is bound where the palette was opened.
#[test]
fn palette_action_takes_the_first_bound_row() {
    let cond = Cond::default();
    assert_eq!(
        palette_action(
            "Alt+N next waiting",
            &[Context::Panel, Context::Main],
            &cond
        ),
        Some(Action::NextNeedsYou)
    );
    assert_eq!(
        palette_action("Alt+N next waiting", &[Context::Main], &cond),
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
        when: &[When::Armed],
        action: Action::SendArmed,
        label: "i open",
        description: "Test row",
        line: FooterLine::One,
    };
    assert!(row_holds(
        &gated,
        &Cond {
            armed: true,
            ..Cond::default()
        }
    ));
    assert!(!row_holds(&gated, &Cond::default()));
    let open = Row {
        context: Context::Main,
        key: KeyMatch::Exact(Key::Char('i')),
        when: &[],
        action: Action::SendArmed,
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
    assert_eq!(SHELL_ROWS.len(), 51);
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
            assert_eq!(resolve(stack, &key, &cond), None, "{key:?} on {stack:?}");
        }
    }
    let card = Cond {
        on_card: true,
        has_options: true,
        ..Cond::default()
    };
    assert_eq!(
        resolve(&[Context::Card, Context::Overlay], &Key::Char('2'), &card),
        Some(Action::Pick(2))
    );
}

/// Tab moves the keys to the other zone from the panel, the page, the message box and the card,
/// and no row anywhere binds Tab to anything else.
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
        .all(|row| row.action == Action::ToggleFocus));
}

/// Esc undoes the nearest thing, never quitting: an armed card disarms, a typed answer on the card
/// goes back to the replies, a card at rest closes, a panel filter comes off, a page at rest gives
/// the keys to the panel, and the panel at rest binds no Esc at all.
#[test]
fn esc_ladder() {
    let armed = Cond {
        on_card: true,
        armed: true,
        ..Cond::default()
    };
    let card = [Context::Card, Context::Overlay];
    assert_eq!(resolve(&card, &Key::Esc, &armed), Some(Action::Disarm));
    let resting = Cond {
        on_card: true,
        ..Cond::default()
    };
    assert_eq!(resolve(&card, &Key::Esc, &resting), Some(Action::Close));
    // A typed answer on the card goes back to the replies before the card closes.
    let typing_on_card = Cond {
        on_card: true,
        typing: true,
        ..Cond::default()
    };
    assert_eq!(
        resolve(&card, &Key::Esc, &typing_on_card),
        Some(Action::StopTyping)
    );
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
    // A panel filter is the next rung down: the filter comes off, and only then do the keys move,
    // on the page and in the panel alike.
    let filtered = Cond {
        filtered: true,
        ..Cond::default()
    };
    assert_eq!(
        resolve(&page, &Key::Esc, &filtered),
        Some(Action::ClearFilter)
    );
    assert_eq!(
        resolve(&[Context::Panel, Context::Main], &Key::Esc, &filtered),
        Some(Action::ClearFilter)
    );
    assert_eq!(
        resolve(
            &[Context::Panel, Context::Main],
            &Key::Esc,
            &Cond::default()
        ),
        None
    );
    // The live view stands over the page, so its Esc closes the view before any rung of the page.
    assert_eq!(
        resolve(&[Context::Live], &Key::Esc, &filtered),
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
    // The six verbs, the print, health, live and settings commands, the three panel filters, the
    // ask and the eighteen keys of the page, the tab switch and tab close named once each.
    let count = crate::state::palette_listed(&state).len();
    assert_eq!(count, 32);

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
    assert_eq!(OVERLAY_ROWS.len(), 45);
    for row in OVERLAY_ROWS {
        let key = row.key;
        assert!(
            matches!(row.context, Context::Overlay | Context::Card),
            "row {key:?}"
        );
        assert!(!row.label.is_empty(), "row {key:?} has no label");
    }
}

/// The prompt's confirm line binds Enter and Esc alone, so no letter key reaches the standing grant.
#[test]
fn ui_30_the_prompt_confirm_line_binds_only_enter_and_esc() {
    let stack = [Context::Overlay];
    let cond = Cond {
        confirming: true,
        ..Cond::default()
    };
    assert_eq!(
        resolve(&stack, &Key::Enter, &cond),
        Some(Action::GrantConfirm)
    );
    assert_eq!(resolve(&stack, &Key::Esc, &cond), Some(Action::GrantBack));
    assert_eq!(resolve(&stack, &Key::Up, &cond), None);
    assert_eq!(resolve(&stack, &Key::Down, &cond), None);
    for c in ('a'..='z').chain('A'..='Z').chain('1'..='9') {
        assert_eq!(resolve(&stack, &Key::Char(c), &cond), None, "key {c}");
    }
    assert_eq!(
        resolve(&stack, &Key::PageDown, &cond),
        Some(Action::PageDown)
    );
    assert_eq!(resolve(&stack, &Key::Ctrl('c'), &cond), Some(Action::Close));
}

/// The standing grant answers to Enter and Esc alone, so no letter key reaches it under any fact set.
#[test]
fn ui_30_no_letter_key_reaches_the_standing_grant() {
    let mut confirms = 0;
    let mut backs = 0;
    for row in rows() {
        match row.action {
            Action::GrantConfirm => {
                confirms += 1;
                assert_eq!(row.key, KeyMatch::Exact(Key::Enter));
            }
            Action::GrantBack => {
                backs += 1;
                assert_eq!(row.key, KeyMatch::Exact(Key::Esc));
            }
            _ => {}
        }
    }
    assert_eq!(confirms, 1);
    assert_eq!(backs, 1);
    let stack = [Context::Overlay];
    let facts = [
        Cond::default(),
        Cond {
            has_options: true,
            ..Cond::default()
        },
        Cond {
            confirming: true,
            ..Cond::default()
        },
    ];
    for cond in facts {
        for c in ('a'..='z').chain('A'..='Z') {
            let action = resolve(&stack, &Key::Char(c), &cond);
            assert!(
                !matches!(action, Some(Action::GrantConfirm) | Some(Action::GrantBack)),
                "key {c} reached {action:?}"
            );
        }
    }
}

/// Text mode pauses every single-key row, so a typed line may begin with a shortcut letter.
#[test]
fn text_mode_pauses_every_single_key_row() {
    let cond = Cond {
        typing: true,
        ..Cond::default()
    };
    for row in OVERLAY_ROWS {
        if matches!(row.key, KeyMatch::Exact(Key::Char(_)) | KeyMatch::Digit) {
            let key = row.key;
            assert!(!row_holds(row, &cond), "row {key:?} holds while typing");
        }
    }
    let labels: Vec<&'static str> = OVERLAY_ROWS
        .iter()
        .filter(|row| matches!(row.key, KeyMatch::Exact(_)))
        .filter(|row| row_holds(row, &cond))
        .map(|row| row.label)
        .collect();
    assert_eq!(
        labels,
        [
            "Enter send",
            "Bksp delete",
            "Esc close",
            "←→ Home End move",
            "←→ Home End move",
            "←→ Home End move",
            "←→ Home End move",
            "Ctrl+A/E line ends",
            "Ctrl+A/E line ends",
            "Ctrl+W delete word",
            "Ctrl+K delete to end",
            "Ctrl+Y put back",
            "Alt+B/F word",
            "Alt+B/F word",
            "Alt+D delete next word",
            "PgUp/PgDn page",
            "PgUp/PgDn page",
            "Ctrl+C close",
            "Ctrl+L redraw",
            "Ctrl+Z suspend",
            "Ctrl+D exit",
            "Alt+N next waiting",
            "Tab bots",
            "Ctrl+P commands",
            "Alt+J/K bots",
            "Alt+J/K bots"
        ]
    );
    for c in ['t', 'y', 'n', '1'] {
        assert_eq!(
            resolve(&[Context::Overlay], &Key::Char(c), &cond),
            Some(Action::TypeChar(c))
        );
    }
}

/// The overlay's rows follow its `Phase`: shortcuts, options, sending and gone.
#[test]
fn overlay_rows_follow_the_phase() {
    let stack = [Context::Overlay];
    let shortcut = Cond::default();
    assert_eq!(
        resolve(&stack, &Key::Char('t'), &shortcut),
        Some(Action::EnterText)
    );
    assert_eq!(
        resolve(&stack, &Key::Char('n'), &shortcut),
        Some(Action::Deny)
    );
    assert_eq!(
        resolve(&stack, &Key::Char('y'), &shortcut),
        Some(Action::ApproveOnce)
    );
    assert_eq!(
        resolve(&stack, &Key::Char('1'), &shortcut),
        Some(Action::Pick(1))
    );
    assert_eq!(
        resolve(&stack, &Key::Enter, &shortcut),
        Some(Action::PickRow)
    );
    assert_eq!(resolve(&stack, &Key::Char('x'), &shortcut), None);
    assert_eq!(resolve(&stack, &Key::Esc, &shortcut), Some(Action::Close));
    assert_eq!(
        resolve(&stack, &Key::Ctrl('c'), &shortcut),
        Some(Action::Close)
    );
    assert_eq!(
        resolve(&stack, &Key::Ctrl('d'), &shortcut),
        Some(Action::Exit(ExitKey::CtrlD))
    );

    let options = Cond {
        has_options: true,
        ..Cond::default()
    };
    assert_eq!(
        resolve(&stack, &Key::Char('3'), &options),
        Some(Action::Pick(3))
    );
    assert_eq!(
        resolve(&stack, &Key::Char('n'), &options),
        Some(Action::Deny)
    );
    assert_eq!(resolve(&stack, &Key::Char('y'), &options), None);
    assert_eq!(
        resolve(&stack, &Key::Char('t'), &options),
        Some(Action::EnterText)
    );

    for cond in [
        Cond {
            sending: true,
            ..Cond::default()
        },
        Cond {
            gone: true,
            ..Cond::default()
        },
    ] {
        for c in ['t', 'n', 'y', '1'] {
            assert_eq!(resolve(&stack, &Key::Char(c), &cond), None);
        }
        assert_eq!(resolve(&stack, &Key::Esc, &cond), Some(Action::Close));
    }
}

/// The chat rows sit between the main context's palette keys and its two quit keys, so the page's own keys draw on line two ahead of the quit keys.
#[test]
fn shell_split_sits_before_the_main_quit_keys() {
    assert_eq!(SHELL_ROWS[SHELL_SPLIT].context, Context::Main);
    assert_eq!(SHELL_ROWS[SHELL_SPLIT].key, KeyMatch::Exact(Key::Ctrl('c')));
    assert_eq!(SHELL_ROWS[SHELL_SPLIT - 1].context, Context::Main);
    assert_eq!(
        SHELL_ROWS[SHELL_SPLIT - 1].key,
        KeyMatch::Exact(Key::Char('r'))
    );
}

/// The chat rows add no palette entry, so the palette's frame is the same on the panel and the page.
#[test]
fn chat_rows_keep_their_count() {
    assert_eq!(CHAT_ROWS.len(), 63);
    assert_eq!(
        CHAT_ROWS
            .iter()
            .filter(|row| row.context == Context::Page)
            .count(),
        10
    );
    assert_eq!(
        CHAT_ROWS
            .iter()
            .filter(|row| row.context == Context::Composer)
            .count(),
        47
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
        on_card: true,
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

/// Ctrl+T opens the live view from the panel, the page and a run's detail, and closes it. A question
/// goes first, and a menu or a list of keys is left first, so there the key opens nothing.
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
    for stack in [
        &[Context::Card, Context::Overlay][..],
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

/// The live view keeps the page's own keys for what they do on the page, and binds no letter that
/// writes, so nothing typed in it reaches a bot.
#[test]
fn the_live_view_binds_its_own_keys() {
    assert_eq!(LIVE_ROWS.len(), 19);
    let stack = [Context::Live];
    let cond = Cond::default();
    for (key, action) in [
        (Key::Up, Action::MoveUp),
        (Key::Down, Action::MoveDown),
        (Key::Enter, Action::LiveFold),
        (Key::PageUp, Action::PageUp),
        (Key::PageDown, Action::PageDown),
        (Key::Home, Action::LiveTop),
        (Key::End, Action::LiveNewest),
        (Key::Alt('n'), Action::NextNeedsYou),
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
    assert_eq!(letters, ['?', 'i', 'r']);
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
