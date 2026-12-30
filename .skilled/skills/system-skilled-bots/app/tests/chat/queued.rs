// ───────────────────────────────────────────────────────────────────
// MODULE: Queued Line Take-Back Tests
// ───────────────────────────────────────────────────────────────────

//! The take-back of a queued line: Alt+Up puts it back in front of the draft and sends nothing,
//! and the key does nothing while another surface holds the keys.

use bots_tui::ids::ItemId;
use bots_tui::keys::{self, Action, Cond, Context, Key};
use bots_tui::model::InboxItem;
use bots_tui::state::card::{Card, Opening};
use bots_tui::state::{cond, context_stack, ChatMode, Msg, Overlay, Palette, Phase, State};
use bots_tui::update::update;

use super::support::{base, draw_frame, hello, land_chat, no_question};
use super::{hello_sent, queued_text, type_text};

/// A question card open over the page, the way `Enter` on a waiting question leaves it.
fn card_open(state: &mut State) {
    state.overlay = Some(Overlay {
        item_id: ItemId("x".to_string()),
        options: Vec::new(),
        item: InboxItem::default(),
        phase: Phase::Idle,
        buffer: String::new(),
        caret: 0,
        rerun: None,
    });
    state.overlay_view.on_card = true;
    state.card = Some(Card::open(
        state.card_facts(&InboxItem::default()),
        Opening::Asked,
    ));
}

/// Alt+Up while a line waits behind a send puts the line back in front of the draft, clears the
/// queue and sends nothing, while typing and at rest on the page: no effect leaves the screen,
/// the send that is out stays out, and the queued row is gone from the frame.
#[test]
fn alt_up_takes_the_queued_line_back_into_the_draft() {
    let mut state = hello_sent();
    type_text(&mut state, "next one");
    update(&mut state, Msg::Key(Key::Enter));
    assert_eq!(queued_text(&state).as_deref(), Some("next one"));
    type_text(&mut state, "draft");

    let effects = update(&mut state, Msg::Key(Key::AltUp));
    assert_eq!(
        effects,
        Vec::new(),
        "the take-back sends nothing: {effects:?}"
    );
    assert_eq!(queued_text(&state), None, "the queue is cleared");
    assert_eq!(
        state.chat_view.draft, "next one draft",
        "the queued line stands in front of the draft"
    );
    assert_eq!(
        state.chat_view.caret,
        state.chat_view.draft.chars().count(),
        "the caret stands after the taken-back line"
    );
    assert!(
        state.chat_view.sending.is_some(),
        "the send that was out stays out"
    );

    let frame = draw_frame(&state, 80, 24).join("\n");
    assert!(
        !frame
            .lines()
            .any(|row| row.contains("queued") && row.contains("next one")),
        "the queued row is gone:\n{frame}"
    );
    assert!(
        frame.contains("next one draft"),
        "the draft draws the taken-back line:\n{frame}"
    );

    // The same key answers at rest on the page, where the queued row draws too: the line goes
    // back into the draft, the mode stays at rest and nothing sends.
    let mut state = hello_sent();
    type_text(&mut state, "next one");
    update(&mut state, Msg::Key(Key::Enter));
    update(&mut state, Msg::Key(Key::Esc));
    assert_eq!(state.chat_view.mode, ChatMode::Main);
    let effects = update(&mut state, Msg::Key(Key::AltUp));
    assert_eq!(
        effects,
        Vec::new(),
        "the take-back at rest sends nothing: {effects:?}"
    );
    assert_eq!(queued_text(&state), None, "the queue is cleared at rest");
    assert_eq!(
        state.chat_view.draft, "next one",
        "the line stands in the draft at rest"
    );
    assert_eq!(
        state.chat_view.mode,
        ChatMode::Main,
        "the mode stays at rest"
    );
}

/// The take-back key does nothing while a card holds the keys, and the same holds while a
/// question, the bots list or the command menu holds them: the queue and the draft stay as they
/// were and no effect leaves the screen.
#[test]
fn the_take_back_key_does_nothing_while_a_card_holds_the_keys() {
    let mut state = hello_sent();
    type_text(&mut state, "next one");
    update(&mut state, Msg::Key(Key::Enter));
    type_text(&mut state, "keep");
    assert_eq!(queued_text(&state).as_deref(), Some("next one"));

    card_open(&mut state);
    assert_eq!(
        context_stack(&state),
        vec![Context::Card, Context::Overlay],
        "the card holds the keys"
    );
    let effects = update(&mut state, Msg::Key(Key::AltUp));
    assert_eq!(effects, Vec::new(), "the card takes the key: {effects:?}");
    assert_eq!(queued_text(&state).as_deref(), Some("next one"));
    assert_eq!(state.chat_view.draft, "keep");

    // The other surfaces that hold the keys refuse the key at the table, so nothing reaches the
    // queue through them either.
    let mut question = state.clone();
    question.card = None;
    question.overlay_view.on_card = false;
    let mut list = state.clone();
    list.card = None;
    list.overlay = None;
    bots_tui::state::open_list(&mut list);
    let mut menu = state.clone();
    menu.card = None;
    menu.overlay = None;
    menu.palette = Some(Palette::default());
    for (name, holder) in [
        ("a question", question),
        ("the bots list", list),
        ("the command menu", menu),
    ] {
        assert!(
            keys::resolve(&context_stack(&holder), &Key::AltUp, &cond(&holder)).is_none(),
            "{name} binds Alt+Up: {:?}",
            context_stack(&holder)
        );
        let mut held = holder;
        let effects = update(&mut held, Msg::Key(Key::AltUp));
        assert_eq!(effects, Vec::new(), "{name} takes the key: {effects:?}");
        assert_eq!(
            queued_text(&held).as_deref(),
            Some("next one"),
            "{name} leaves the queue"
        );
        assert_eq!(held.chat_view.draft, "keep", "{name} leaves the draft");
    }
}

/// Shift+Enter still adds a line feed while a draft is typed and never sends. The hint now names
/// Ctrl+J, but the binding stays, so a terminal that reports Shift+Enter gets a new line rather
/// than the send the plain Enter would have been.
#[test]
fn shift_enter_never_sends() {
    let typing = Cond {
        typing: true,
        ..Cond::default()
    };
    assert_eq!(
        keys::resolve(&[Context::Composer], &Key::ShiftEnter, &typing),
        Some(Action::TypeChar('\n')),
        "the binding stays after the hint changed"
    );

    let mut state = base(80, 24);
    no_question(&mut state);
    land_chat(&mut state, "chat-transcript.json");
    state.chat_view.bot = Some(hello());
    update(&mut state, Msg::Key(Key::Enter));
    assert_eq!(state.chat_view.mode, ChatMode::Typing);
    type_text(&mut state, "one");
    let effects = update(&mut state, Msg::Key(Key::ShiftEnter));
    assert_eq!(
        effects,
        Vec::new(),
        "Shift+Enter sends nothing: {effects:?}"
    );
    assert_eq!(state.chat_view.draft, "one\n");

    // While a send is out the key still adds a line feed and neither sends nor queues.
    let mut state = hello_sent();
    type_text(&mut state, "two");
    let effects = update(&mut state, Msg::Key(Key::ShiftEnter));
    assert_eq!(
        effects,
        Vec::new(),
        "Shift+Enter sends nothing: {effects:?}"
    );
    assert_eq!(state.chat_view.draft, "two\n");
    assert_eq!(queued_text(&state), None, "Shift+Enter queues nothing");
}

/// A line sent while a reply is out stands whole as `Queued:`, with what becomes of it and the key
/// that takes it back on the row under it, at both approved sizes.
#[test]
fn the_queued_block_says_when_the_line_goes() {
    for (cols, rows) in [(120u16, 40u16), (80, 24)] {
        let mut state = hello_sent();
        state.size = bots_tui::state::Size { cols, rows };
        type_text(&mut state, "next one");
        update(&mut state, Msg::Key(Key::Enter));
        let frame = draw_frame(&state, cols, rows);
        let at = frame
            .iter()
            .position(|row| row.trim_end() == " Queued: next one")
            .unwrap_or_else(|| panic!("{cols}x{rows}:\n{}", frame.join("\n")));
        assert_eq!(
            frame[at + 1].trim_end(),
            " \u{21b3} Sends when this reply is in \u{b7} Option+Up takes it back"
        );
    }
}
