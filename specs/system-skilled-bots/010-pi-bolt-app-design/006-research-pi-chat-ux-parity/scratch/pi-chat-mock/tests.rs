use super::*;
fn key(a: &mut App, k: K) {
    a.key(KeyEvent::new(k, M::NONE))
}
fn ctrl(a: &mut App, c: char) {
    a.key(KeyEvent::new(K::Char(c), M::CONTROL))
}
/// Longer than the guard, as a person who reads the confirm line before pressing Enter.
fn wait() {
    std::thread::sleep(Duration::from_millis(400))
}
fn alt(a: &mut App, k: K) {
    a.key(KeyEvent::new(k, M::ALT))
}
fn type_text(a: &mut App, t: &str) {
    for c in t.chars() {
        key(a, K::Char(c))
    }
}
fn render(a: &mut App, w: u16, h: u16) -> Vec<String> {
    let mut t = Terminal::new(TestBackend::new(w, h)).unwrap_or_else(|never| match never {});
    t.draw(|f| a.draw(f)).unwrap_or_else(|never| match never {});
    t.backend()
        .buffer()
        .content
        .chunks(usize::from(w))
        .map(|r| {
            r.iter()
                .map(|c| c.symbol())
                .collect::<String>()
                .trim_end()
                .to_owned()
        })
        .collect()
}
fn check(a: &mut App, reference: &str, skip: &[usize]) {
    let rows = render(a, 120, 40);
    for (i, (r, p)) in rows.iter().zip(reference.lines()).enumerate() {
        if !skip.contains(&i) {
            assert_eq!(r, p, "row {i}")
        }
    }
}
#[test]
fn aligned_frames() {
    check(
        &mut App::new("empty", false),
        include_str!("../../ref/pi-120-01-empty.txt"),
        &[38],
    );
    let mut a = App::new("rest", false);
    check(&mut a, include_str!("../../ref/pi-120-03-done.txt"), &[38]);
    ctrl(&mut a, 'o');
    check(
        &mut a,
        include_str!("../../ref/pi-120-04-expanded.txt"),
        &[22, 38],
    );
    check(
        &mut App::new("command", false),
        include_str!("../../ref/pi-120-05-command-running.txt"),
        &[38],
    );
    check(
        &mut App::new("steer", false),
        include_str!("../../ref/pi-120-06-steering.txt"),
        &[28, 30, 31, 38],
    );
}
#[test]
fn questionnaire() {
    let mut a = App::new("ask", false);
    check(
        &mut a,
        include_str!("../../ref/pi-120-20-ask-single.txt"),
        &[10, 33, 38],
    );
    type_text(&mut a, "nAlso for gift cards.");
    check(
        &mut a,
        include_str!("../../ref/pi-120-22-ask-note.txt"),
        &[8, 10, 33, 38],
    );
    key(&mut a, K::Enter);
    key(&mut a, K::Enter);
    type_text(&mut a, " ");
    key(&mut a, K::Down);
    type_text(&mut a, " ");
    ctrl(&mut a, ']');
    assert!(render(&mut a, 80, 24).join("\n").contains("expand"));
    // A plain terminal delivers Ctrl+] as the byte 0x1D, which crossterm reports as Ctrl+5.
    ctrl(&mut a, '5');
    check(
        &mut a,
        include_str!("../../ref/pi-120-25-ask-multi-checked.txt"),
        &[10, 15, 24, 26, 28, 34, 38],
    );
    key(&mut a, K::Tab);
    key(&mut a, K::Down);
    check(
        &mut a,
        include_str!("../../ref/pi-120-27-ask-preview.txt"),
        &[10, 15, 33, 38],
    );
    let short = render(&mut a, 80, 24).join("\n");
    assert!(short.contains("SPRING10") && short.contains("With the code"));
    type_text(&mut a, "2");
    check(
        &mut a,
        include_str!("../../ref/pi-120-28-ask-review.txt"),
        &[10, 15, 35, 36, 38],
    );
    wait();
    key(&mut a, K::Enter);
    check(
        &mut a,
        include_str!("../../ref/pi-120-29-ask-sent.txt"),
        &[38],
    );
}
#[test]
fn two_steps() {
    for b in [false, true] {
        let mut a = App::new("approve", b);
        // Nothing is focused, so quick presses of Enter choose nothing.
        key(&mut a, K::Enter);
        key(&mut a, K::Enter);
        let page = render(&mut a, 80, 24).join("\n");
        assert!(page.contains("Nothing chosen yet") && !page.contains("❯ 1."));
        assert!(page.contains("Expires in 23h") && page.contains("tomorrow 22:26"));
        key(&mut a, K::Down);
        assert!(render(&mut a, 80, 24).join("\n").contains("❯ 1. Yes"));
        key(&mut a, K::Enter);
        key(&mut a, K::Enter);
        let page = render(&mut a, 80, 24).join("\n");
        assert!(
            page.contains("Waiting") && page.contains("runs once"),
            "{page}"
        );
        key(&mut a, K::Esc);
        type_text(&mut a, "3");
        type_text(&mut a, "Keep the 2025-12 build");
        key(&mut a, K::Enter);
        let page = render(&mut a, 120, 40).join("\n");
        assert!(page.contains("No: Keep the 2025-12 build") && page.contains("Nothing runs"));
        key(&mut a, K::Esc);
        type_text(&mut a, "1");
        wait();
        key(&mut a, K::Enter);
        assert!(!render(&mut a, 80, 24).join("\n").contains("Waiting"));
    }
    for scene in ["ask-one"] {
        for b in [false, true] {
            let mut a = App::new(scene, b);
            key(&mut a, K::Enter);
            let mut repeat = KeyEvent::new(K::Enter, M::NONE);
            repeat.kind = KeyEventKind::Repeat;
            a.key(repeat);
            assert!(render(&mut a, 80, 24).join("\n").contains("Waiting"));
            key(&mut a, K::Esc);
            type_text(&mut a, "1");
            assert!(render(&mut a, 80, 24).join("\n").contains("Waiting"));
            wait();
            key(&mut a, K::Enter);
            assert!(!render(&mut a, 80, 24).join("\n").contains("Waiting"));
        }
    }
}
#[test]
fn drafts_and_switching() {
    let mut a = App::new("other-asks", false);
    type_text(&mut a, "ac");
    ctrl(&mut a, 'b');
    type_text(&mut a, "b");
    a.key(KeyEvent::new(K::Char('n'), M::ALT));
    assert!(render(&mut a, 80, 24).join("\n").contains("Who should see"));
    alt(&mut a, K::Char('s'));
    assert!(render(&mut a, 120, 40)
        .join("\n")
        .contains("Asks who should see"));
    key(&mut a, K::Up);
    key(&mut a, K::Enter);
    assert!(render(&mut a, 80, 24).join("\n").contains("❯ abc"));
    let mut a = App::new("slash", false);
    type_text(&mut a, "mod");
    key(&mut a, K::Tab);
    assert!(render(&mut a, 80, 24).join("\n").contains("/model"));
    key(&mut a, K::Enter);
    assert!(render(&mut a, 80, 24).join("\n").contains("Current model"));
}
#[test]
fn narrow_controls_fit() {
    for scene in SCENES {
        for b in [true, false] {
            let mut a = App::new(scene, b);
            let lines = render(&mut a, 80, 24);
            assert_eq!(lines.len(), 24);
            assert!(lines.get(22).is_some_and(|s| s.contains("shop-helper")));
            if let Some(chat) = a.chats.get_mut(2) {
                for r in chat.page(80, 24, 0, None, true) {
                    assert!(r.width() <= 80, "{scene} {r}")
                }
            }
        }
    }
    let mut a = App::new("ask", false);
    for code in [
        K::Char('n'),
        K::Esc,
        K::Char('1'),
        K::Char(' '),
        K::Tab,
        K::Down,
        K::Char('2'),
        K::Char('n'),
    ] {
        key(&mut a, code);
        if let Some(form) = a.chats.get(2).and_then(|c| c.form.as_ref()) {
            for r in form.render(80, 24) {
                assert!(r.width() <= 80, "{r}")
            }
        }
    }
}
#[test]
fn custom_and_notes() {
    let mut a = App::new("ask", false);
    type_text(&mut a, "4Use the latest");
    key(&mut a, K::Enter);
    type_text(&mut a, "14Invoice");
    key(&mut a, K::Enter);
    key(&mut a, K::Tab);
    key(&mut a, K::BackTab);
    key(&mut a, K::Tab);
    type_text(&mut a, "1nOnly this week");
    key(&mut a, K::Enter);
    key(&mut a, K::Enter);
    let page = render(&mut a, 120, 40).join("\n");
    for text in ["Use the latest", "Cart page, Invoice", "Only this week"] {
        assert!(page.contains(text), "{page}")
    }
}
#[test]
fn live_controls() {
    let mut a = App::new("command", false);
    ctrl(&mut a, 'o');
    assert!(render(&mut a, 80, 24).join("\n").contains("vitest run"));
    ctrl(&mut a, 'o');
    ctrl(&mut a, 't');
    let page = render(&mut a, 80, 24).join("\n");
    assert!(!page.contains("vitest run") && page.contains("ctrl+t"));
    key(&mut a, K::PageUp);
    assert_ne!(page, render(&mut a, 80, 24).join("\n"));
    key(&mut a, K::PageDown);
    assert_eq!(page, render(&mut a, 80, 24).join("\n"));
    type_text(&mut a, "Check taxes");
    key(&mut a, K::Enter);
    assert!(render(&mut a, 80, 24)
        .join("\n")
        .contains("Queued follow-up: Check taxes"));
}
#[test]
fn measured_cells() {
    let mut t = Terminal::new(TestBackend::new(120, 40)).unwrap_or_else(|never| match never {});
    let mut a = App::new("rest", false);
    t.draw(|f| a.draw(f)).unwrap_or_else(|never| match never {});
    let buf = t.backend().buffer();
    for (x, y, fg) in [
        (1, 0, MUTED),
        (1, 3, DONE),
        (3, 10, RULE_SUBTLE),
        (5, 12, ADD_MARK),
        (5, 14, DEL_MARK),
        (0, 35, INPUT_FRAME),
        (119, 37, INPUT_FRAME),
        (0, 38, MUTED),
    ] {
        assert_eq!(buf.cell((x, y)).map(|c| c.fg), Some(fg), "{x} {y}");
    }
    // Syntax roles, found by the word they colour so the check follows the text.
    let col = |y: u16, word: &str| {
        let line: String = (0..120u16)
            .map(|x| buf.cell((x, y)).map_or(" ", |c| c.symbol()))
            .collect();
        let byte = line.find(word).unwrap_or(0);
        u16::try_from(line.get(..byte).map_or(0, |h| h.chars().count())).unwrap_or(0)
    };
    for (y, word, fg) in [
        (12, "const", CODE_KEYWORD),
        (12, "seen", CODE),
        (12, "Set", CODE_FUNCTION),
        (12, "string", CODE_KEYWORD),
        (15, "has", CODE_FUNCTION),
        (13, "discounts", MUTED),
    ] {
        assert_eq!(
            buf.cell((col(y, word), y)).map(|c| c.fg),
            Some(fg),
            "{word}"
        );
    }
    let amp = col(15, "&&");
    for (x, y, bg) in [
        (6, 12, ADD_GUTTER),
        (118, 12, ADD_ROW),
        (6, 14, DEL_GUTTER),
        (118, 14, DEL_ROW),
        (14, 15, ADD_ROW),
        (amp, 15, ADD_WORD),
        (14, 13, TEXT),
    ] {
        assert_eq!(buf.cell((x, y)).map(|c| c.bg), Some(bg), "{x} {y}");
    }
    assert!(buf
        .cell((3, 36))
        .is_some_and(|c| c.modifier.contains(Modifier::REVERSED)));
    let mut a = App::new("ask", false);
    t.draw(|f| a.draw(f)).unwrap_or_else(|never| match never {});
    assert_eq!(
        t.backend().buffer().cell((119, 0)).map(|c| c.bg),
        Some(OWN_BAND)
    );
    for xy in [(3, 18), (19, 18)] {
        assert_eq!(t.backend().buffer().cell(xy).map(|c| c.bg), Some(CHOSEN));
    }
}
#[test]
fn small_references() {
    for (scene, reference, exceptions) in [
        (
            "failed",
            include_str!("../../ref/pi-80-01-failed.txt"),
            vec![22],
        ),
        (
            "rest",
            include_str!("../../ref/pi-80-02-done.txt"),
            vec![17, 22, 23],
        ),
    ] {
        for (i, (r, p)) in render(&mut App::new(scene, false), 80, 24)
            .iter()
            .zip(reference.lines())
            .enumerate()
        {
            if !exceptions.contains(&i) {
                assert_eq!(r, p, "{i}")
            }
        }
    }
}
#[test]
fn multiline_and_live_tail() {
    let mut a = App::new("empty", false);
    type_text(&mut a, "one");
    alt(&mut a, K::Enter);
    type_text(&mut a, "two");
    ctrl(&mut a, 'j');
    type_text(&mut a, "three");
    let rows = render(&mut a, 80, 24);
    assert_eq!(rows.get(18).map(String::as_str), Some(" ❯ one"));
    assert_eq!(rows.get(20).map(String::as_str), Some("   three"));
    key(&mut a, K::Enter);
    assert!(render(&mut a, 80, 24).join("\n").contains("   three"));
    let page = render(&mut App::new("multiline", false), 120, 40);
    assert_eq!(
        page.get(34).map(String::as_str),
        Some(" ❯ Also check the receipt mail.")
    );
    let plain = render(&mut App::new("command", false), 80, 24).join("\n");
    let tail = render(&mut App::new("command", true), 80, 24).join("\n");
    assert!(!plain.contains("tests/cart.test.ts") && tail.contains("└  ● tests/checkout"));
}
#[test]
fn work_names_the_running_call() {
    let page = render(&mut App::new("work", false), 120, 40).join("\n");
    assert!(page.contains("running 1 shell command") && page.contains("Running rg applyDiscounts"));
    assert!(!page.contains("Ionizing") && !page.contains(" 0s)"));
}
#[test]
fn attention_differs_from_work() {
    assert_ne!(ATTENTION, WORK);
    assert_ne!(ATTENTION, DIALOG);
    let mut t = Terminal::new(TestBackend::new(120, 40)).unwrap_or_else(|never| match never {});
    let mut a = App::new("other-asks", false);
    t.draw(|f| a.draw(f)).unwrap_or_else(|never| match never {});
    assert_eq!(
        t.backend().buffer().cell((119, 38)).map(|c| c.fg),
        Some(ATTENTION)
    );
    let mut a = App::new("approve", false);
    t.draw(|f| a.draw(f)).unwrap_or_else(|never| match never {});
    assert_eq!(
        t.backend().buffer().cell((1, 6)).map(|c| c.fg),
        Some(DIALOG)
    );
}
#[test]
fn side_panel_has_one_focus() {
    let reversed = |a: &mut App| {
        let mut t = Terminal::new(TestBackend::new(120, 40)).unwrap_or_else(|never| match never {});
        t.draw(|f| a.draw(f)).unwrap_or_else(|never| match never {});
        t.backend()
            .buffer()
            .content
            .iter()
            .any(|c| c.modifier.contains(Modifier::REVERSED))
    };
    let mut a = App::new("bots", true);
    let page = render(&mut a, 120, 40);
    assert!(
        page.iter().filter(|r| r.contains('❯')).count() == 2,
        "{page:?}"
    );
    assert!(page
        .get(3)
        .is_some_and(|r| r.starts_with(" ❯ ? release-notes")));
    assert!(
        !reversed(&mut a),
        "the editor cursor hides while the list has the keys"
    );
    key(&mut a, K::Esc);
    let page = render(&mut a, 120, 40);
    assert!(
        page.first().is_some_and(|r| r.starts_with(" Bots")),
        "the panel stays"
    );
    assert!(!page.iter().any(|r| r.starts_with(" ❯ ")), "{page:?}");
    assert!(reversed(&mut a));
    type_text(&mut a, "hi");
    assert!(render(&mut a, 120, 40).join("\n").contains("❯ hi"));
    alt(&mut a, K::Char('s'));
    key(&mut a, K::Up);
    key(&mut a, K::Up);
    key(&mut a, K::Enter);
    let page = render(&mut a, 120, 40).join("\n");
    assert!(page.contains("Switched from shop-helper") && page.contains("release-notes · here"));
    let narrow = render(&mut App::new("bots", true), 80, 24).join("\n");
    assert!(narrow.contains("Bots · 3") && !narrow.contains("│ ●"));
}
#[test]
fn receipts_and_wording() {
    let page = render(&mut App::new("work", false), 120, 40).join("\n");
    assert!(page.contains("src/cart") && page.matches("3s").count() >= 2);
    let mut a = App::new("approve", false);
    type_text(&mut a, "1");
    wait();
    key(&mut a, K::Enter);
    let page = render(&mut a, 120, 40).join("\n");
    assert!(
        page.contains("└ Allowed once") && page.contains("· 1 turn)"),
        "{page}"
    );
    let mut a = App::new("failed", false);
    ctrl(&mut a, 'o');
    assert!(render(&mut a, 120, 40)
        .join("\n")
        .contains("No such file or directory"));
    let mut a = App::new("ask-one", true);
    key(&mut a, K::Enter);
    let page = render(&mut a, 120, 40).join("\n");
    assert!(page.contains("Review your answer\n") && page.contains("Submit answer\n"));
    let mut a = App::new("ask", false);
    let small = render(&mut a, 80, 24);
    let tabs = small
        .iter()
        .position(|r| r.contains("Submit  →"))
        .unwrap_or(0);
    assert_eq!(small.get(tabs + 1).map(String::as_str), Some(""));
    ctrl(&mut a, ']');
    assert!(render(&mut a, 120, 40)
        .join("\n")
        .contains("typing queues a follow-up"));
    let page = render(&mut App::new("steer", false), 120, 40).join("\n");
    assert!(page.contains(&format!("{} to edit", crate::ui::alt("Up"))));
    let mut a = App::new("ask", false);
    type_text(&mut a, "1");
    let page = render(&mut a, 120, 40).join("\n");
    assert!(
        page.contains("\n Space to toggle · ↑/↓ to navigate")
            && page.contains("Ctrl+] to collapse")
    );
}
fn pending(a: &App) -> bool {
    a.chats.get(2).is_some_and(Chat::pending)
}
/// Walks to the deciding line of a scene, the way one route of the operator would.
fn reach(scene: &'static str, b: bool, way: &str) -> App {
    let mut a = App::new(scene, b);
    let ask_until_last = |a: &mut App| {
        type_text(a, "1");
        type_text(a, "15");
    };
    match way {
        "digit" => {
            if scene == "ask" {
                ask_until_last(&mut a)
            }
            type_text(&mut a, if scene == "ask" { "2" } else { "1" })
        }
        "arrow" => {
            key(&mut a, K::Down);
            key(&mut a, K::Enter)
        }
        "typed" => {
            if scene == "ask" {
                ask_until_last(&mut a)
            }
            let own = match scene {
                "approve" => "3",
                "ask" => "3",
                _ => "4",
            };
            type_text(&mut a, own);
            type_text(&mut a, "x");
            key(&mut a, K::Enter)
        }
        "tab" => {
            ask_until_last(&mut a);
            type_text(&mut a, "2");
            wait();
            key(&mut a, K::BackTab);
            key(&mut a, K::Tab)
        }
        "back" => {
            type_text(&mut a, "1");
            wait();
            key(&mut a, K::Esc);
            type_text(&mut a, "1")
        }
        "fold" => {
            type_text(&mut a, "1");
            wait();
            ctrl(&mut a, ']');
            ctrl(&mut a, ']')
        }
        "note" => {
            type_text(&mut a, "1");
            wait();
            type_text(&mut a, "nfor gift cards");
            key(&mut a, K::Enter)
        }
        "list" => {
            type_text(&mut a, "1");
            wait();
            alt(&mut a, K::Char('s'));
            key(&mut a, K::Esc)
        }
        "other-bot" => {
            type_text(&mut a, "1");
            wait();
            alt(&mut a, K::Char('s'));
            key(&mut a, K::Up);
            key(&mut a, K::Enter);
            alt(&mut a, K::Char('s'));
            key(&mut a, K::Down);
            key(&mut a, K::Enter)
        }
        _ => unreachable!(),
    }
    a
}
const WAYS: [(&str, bool, &str); 17] = [
    ("approve", false, "digit"),
    ("approve", false, "arrow"),
    ("approve", false, "typed"),
    ("approve", false, "back"),
    ("approve", false, "fold"),
    ("approve", false, "list"),
    ("ask-one", false, "digit"),
    ("ask-one", true, "digit"),
    ("ask-one", false, "arrow"),
    ("ask-one", true, "typed"),
    ("ask-one", false, "note"),
    ("ask-one", false, "fold"),
    ("ask-one", false, "list"),
    ("ask-one", true, "other-bot"),
    ("ask", false, "digit"),
    ("ask", false, "tab"),
    ("ask", false, "typed"),
];
#[test]
fn burst_never_decides() {
    for (scene, b, way) in WAYS {
        let mut a = reach(scene, b, way);
        assert!(
            pending(&a),
            "{scene} {b} {way}: lost before the deciding line"
        );
        key(&mut a, K::Enter);
        assert!(
            pending(&a),
            "{scene} {b} {way}: an Enter in the same burst decided"
        );
    }
}
#[test]
fn deliberate_enter_decides() {
    for (scene, b, way) in WAYS {
        let mut a = reach(scene, b, way);
        // A held Return keeps the guard alive however long it lasts.
        for _ in 0..3 {
            key(&mut a, K::Enter);
            std::thread::sleep(Duration::from_millis(150));
        }
        assert!(pending(&a), "{scene} {b} {way}: a held Return decided");
        wait();
        key(&mut a, K::Enter);
        assert!(
            !pending(&a),
            "{scene} {b} {way}: a deliberate Enter did not decide"
        );
    }
}
#[test]
fn hints_fit_whole() {
    for w in [120u16, 80] {
        let h = if w == 120 { 40 } else { 24 };
        for (scene, b, way) in WAYS {
            let mut a = reach(scene, b, way);
            for r in render(&mut a, w, h) {
                assert!(
                    !r.ends_with('…') && Line::from(r.as_str()).width() <= usize::from(w),
                    "{w} {scene} {way}: {r}"
                );
            }
        }
        let mut a = App::new("ask", false);
        for step in ["", "1", " ", "5", "n"] {
            type_text(&mut a, step);
            for r in render(&mut a, w, h) {
                assert!(!r.ends_with('…'), "{w} ask {step}: {r}");
            }
        }
    }
}
#[test]
fn no_pi_colour_left() {
    // The palette this page used before its theme; none of it may reach the screen.
    let pi: [u32; 17] = [
        0xa798d7, 0xa08ed5, 0x9776e5, 0x213b49, 0x7d7d7e, 0x7e888e, 0x9da5a9, 0xdee0e1, 0x3f3f40,
        0x68b78d, 0xea7f81, 0x15251c, 0x0c1611, 0x281616, 0x170d0d, 0x69add0, 0xcd9a22,
    ];
    for scene in SCENES {
        for b in [false, true] {
            for (w, h) in [(120u16, 40u16), (80, 24)] {
                let mut a = App::new(scene, b);
                let mut t =
                    Terminal::new(TestBackend::new(w, h)).unwrap_or_else(|never| match never {});
                t.draw(|f| a.draw(f)).unwrap_or_else(|never| match never {});
                for c in &t.backend().buffer().content {
                    for color in [c.fg, c.bg] {
                        if let Color::Rgb(r, g, bl) = color {
                            let v = u32::from(r) << 16 | u32::from(g) << 8 | u32::from(bl);
                            assert!(!pi.contains(&v), "{scene} {w}: Pi colour {v:06x}");
                        }
                    }
                }
            }
        }
    }
}
