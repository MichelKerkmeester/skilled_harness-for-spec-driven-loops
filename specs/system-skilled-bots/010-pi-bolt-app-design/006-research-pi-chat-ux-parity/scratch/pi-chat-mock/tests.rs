use super::*;
fn key(a: &mut App, k: K) {
    a.key(KeyEvent::new(k, M::NONE))
}
fn ctrl(a: &mut App, c: char) {
    a.key(KeyEvent::new(K::Char(c), M::CONTROL))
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
        &[30, 31, 38],
    );
}
#[test]
fn questionnaire() {
    let mut a = App::new("ask", false);
    check(
        &mut a,
        include_str!("../../ref/pi-120-20-ask-single.txt"),
        &[33, 38],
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
    ctrl(&mut a, ']');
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
    key(&mut a, K::Enter);
    check(
        &mut a,
        include_str!("../../ref/pi-120-29-ask-sent.txt"),
        &[38],
    );
}
#[test]
fn two_steps() {
    for scene in ["approve", "ask-one"] {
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
    ctrl(&mut a, 'g');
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
                for r in chat.page(80, 24, 0, None) {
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
        (1, 0, DIM),
        (1, 3, OK),
        (3, 10, TREE),
        (14, 12, Color::Rgb(105, 173, 208)),
        (0, 35, RULE),
        (119, 37, RULE),
        (0, 38, QUIET),
    ] {
        assert_eq!(buf.cell((x, y)).map(|c| c.fg), Some(fg), "{x} {y}");
    }
    for (x, y, bg) in [
        (6, 12, 0x0c1611),
        (118, 12, 0x15251c),
        (6, 14, 0x170d0d),
        (118, 14, 0x281616),
    ] {
        assert_eq!(buf.cell((x, y)).map(|c| c.bg), Some(Color::from_u32(bg)));
    }
    assert!(buf
        .cell((3, 36))
        .is_some_and(|c| c.modifier.contains(Modifier::REVERSED)));
    let mut a = App::new("ask", false);
    t.draw(|f| a.draw(f)).unwrap_or_else(|never| match never {});
    for xy in [(119, 0), (3, 18), (19, 18)] {
        assert_eq!(t.backend().buffer().cell(xy).map(|c| c.bg), Some(BAND));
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
