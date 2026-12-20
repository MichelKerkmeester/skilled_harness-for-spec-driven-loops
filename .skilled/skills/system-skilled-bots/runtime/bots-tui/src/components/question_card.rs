// ───────────────────────────────────────────────────────────────────
// MODULE: Question Card
// ───────────────────────────────────────────────────────────────────

//! One open question on a bot's page as a card: who asks and what kind of answer it wants, the
//! question, and the answers it offers. At rest the card is read-only; once the cursor is on it,
//! it draws the answer list, the armed answer and the status the answer flow is in, and after a
//! landed answer the page draws the receipt line this module writes.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::buffer::Buffer;
use ratatui::layout::Rect;
use ratatui::text::{Line, Span};
use ratatui::widgets::Widget;

use crate::components::clip_spans;
use crate::components::timeline_event::split_line;
use crate::layout::chat::card_overlay;
use crate::layout::overlay::{
    card_content, card_width, withdrawn_cause_words, Ink, CARD_MAX_WIDTH,
};
use crate::model::{parse_utc, ItemEntry, ItemState};
use crate::state::{bot_name, Overlay, Receipt, State};
use crate::style::look::{on_top, Ink as SheetInk, Look, Surface};
use crate::text::age::{age_label, day_month};
use crate::text::printable;

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The kind word the card's head names: the item's own kind, or what its answers make it.
pub fn kind_word(card: &ItemEntry) -> String {
    match card.item_kind.as_deref().map(str::trim) {
        Some(kind) if !kind.is_empty() => {
            let kind = printable(kind).replace(['_', '-'], " ");
            let mut chars = kind.chars();
            match chars.next() {
                Some(first) => first.to_uppercase().collect::<String>() + chars.as_str(),
                None => String::new(),
            }
        }
        _ if card.options.is_empty() => "Decision".to_string(),
        _ => "Choice".to_string(),
    }
}

/// The role the card head draws a deadline label in: the faint meta ink, or the stale flag once
/// the deadline is within the hour.
enum DeadlineRole {
    Meta,
    Stale,
}

/// How long the question stays answerable, or that it no longer is, and the role the label draws
/// in. A deadline more than a day out reads as the date it falls on, one within the day as a
/// countdown, and only one within the hour takes the stale flag.
fn expiry(state: &State, card: &ItemEntry) -> Option<(String, DeadlineRole)> {
    if card.state == ItemState::Expired {
        return Some(("expired".to_string(), DeadlineRole::Meta));
    }
    let until = parse_utc(&card.expires_at)?;
    if until <= state.now {
        return Some(("expired".to_string(), DeadlineRole::Meta));
    }
    let left = until - state.now;
    if left > 86_400_000 {
        return Some((
            format!(
                "Expires {}",
                day_month(state.now, until, state.local_offset)
            ),
            DeadlineRole::Meta,
        ));
    }
    let role = if left < 3_600_000 {
        DeadlineRole::Stale
    } else {
        DeadlineRole::Meta
    };
    Some((format!("Expires {}", age_label(state.now, until)), role))
}

/// A read-only preview takes three lines. The active card uses the answer
/// layout's measured rows beneath its title.
pub fn card_line(
    state: &State,
    look: &Look,
    bot: &str,
    card: &ItemEntry,
    row: usize,
    width: usize,
) -> Line<'static> {
    let ellipsis = look.glyph(|glyphs| glyphs.ellipsis);
    let separator = look.glyph(|glyphs| glyphs.separator);
    if let Some(overlay) = card_overlay(state, card) {
        return answer_line(state, look, overlay, card, row, width);
    }
    match row {
        0 => {
            let left = vec![
                Span::styled(
                    look.glyph(|glyphs| glyphs.needs_you),
                    look.role(|roles| roles.mark_needs_you),
                ),
                Span::raw(" "),
                Span::styled(
                    format!("{} asks", printable(&bot_name(state, bot))),
                    look.role(|roles| roles.md_bold),
                ),
                Span::styled(format!(" {separator} "), look.role(|roles| roles.row_meta)),
                Span::styled(kind_word(card), look.role(|roles| roles.mark_needs_you)),
            ];
            let right = deadline(state, look, card);
            split_line(left, right, width, ellipsis)
        }
        1 => clip_spans(
            vec![
                Span::raw("  "),
                Span::styled(printable(&card.question), look.role(|roles| roles.md_bold)),
            ],
            width,
            ellipsis,
        ),
        _ => {
            let mut left = vec![Span::raw("  ")];
            if card.options.is_empty() {
                left.push(Span::styled(
                    format!("approve once {separator} deny"),
                    look.role(|roles| roles.hint),
                ));
            } else {
                for (at, option) in card.options.iter().enumerate() {
                    if at > 0 {
                        left.push(Span::raw("   "));
                    }
                    left.push(Span::styled(
                        format!("{}", at + 1),
                        look.role(|roles| roles.row),
                    ));
                    left.push(Span::styled(
                        format!(" {}", printable(option)),
                        look.role(|roles| roles.hint),
                    ));
                }
            }
            // The answers stand alone on the row: the key that reaches the card is the help
            // panel's to name, so no line repeats it.
            split_line(left, Vec::new(), width, ellipsis)
        }
    }
}

fn deadline(state: &State, look: &Look, card: &ItemEntry) -> Vec<Span<'static>> {
    let separator = look.glyph(|glyphs| glyphs.separator);
    if card.state == ItemState::Withdrawn {
        vec![Span::styled(
            format!(
                "Withdrawn {separator} {}",
                withdrawn_cause_words(card.withdrawn_cause.as_deref())
            ),
            look.role(|roles| roles.row_meta),
        )]
    } else {
        match expiry(state, card) {
            Some((words, DeadlineRole::Stale)) => {
                vec![Span::styled(words, look.role(|roles| roles.flag_stale))]
            }
            Some((words, DeadlineRole::Meta)) => {
                vec![Span::styled(words, look.role(|roles| roles.row_meta))]
            }
            None => Vec::new(),
        }
    }
}

/// The title follows the same order as the next-waiting key.
fn card_rule(
    state: &State,
    look: &Look,
    overlay: &Overlay,
    top: bool,
    width: usize,
) -> Line<'static> {
    let rule = look.glyph(|g| g.rule);
    // Read the corners from the sheet's panel box, even though the timeline
    // renders one line at a time and may scroll either edge out of view.
    let area = Rect::new(0, 0, 2, 2);
    let mut corners = Buffer::empty(area);
    look.panel_box().render(area, &mut corners);
    let y = u16::from(!top);
    let (left, right) = if rule == "-" {
        ("+", "+")
    } else {
        (corners[(0, y)].symbol(), corners[(1, y)].symbol())
    };
    let mut title = String::new();
    if top {
        let kind = if overlay.options.is_empty() {
            "DECISION"
        } else {
            "QUESTION"
        };
        title = format!("{rule} {kind} ");
        if overlay.item.state == ItemState::Open
            && !matches!(
                overlay.phase,
                crate::state::Phase::Sending | crate::state::Phase::Gone
            )
        {
            let waiting = crate::state::waiting_walk(state);
            if let Some(index) = waiting.iter().position(|item| item.id == overlay.item_id) {
                title.push_str(&format!(" {} of {} ", index + 1, waiting.len()));
            } else if waiting.is_empty() {
                title.push_str(" 1 of 1 ");
            }
        }
    }
    let title: String = title.chars().take(width - 2).collect();
    let fill = rule.repeat(width.saturating_sub(2 + title.chars().count()));
    Line::styled(
        format!("{left}{title}{fill}{right}"),
        look.role(|r| r.mark_needs_you),
    )
}

/// Keep the band inside the frame, including on wrapped parts of the selected reply.
fn answer_line(
    state: &State,
    look: &Look,
    overlay: &Overlay,
    card: &ItemEntry,
    row: usize,
    width: usize,
) -> Line<'static> {
    if width < 4 {
        return Line::default();
    }
    let page_width = width;
    let width = page_width.min(CARD_MAX_WIDTH);
    let surface = on_top().on(SheetInk::CardSurface);
    let fill = look.banded(|_| surface).then(|| look.role(|_| surface));
    let inner = card_width(width);
    let content = card_content(state, overlay, inner);
    if row == 0 || row == content.lines.len() {
        let mut rule = card_rule(state, look, overlay, row == 0, width);
        if let Some(fill) = fill {
            rule.style = rule.style.patch(fill);
        }
        return rule;
    }
    let at = row - 1;
    let cursor = state
        .overlay_view
        .cursor
        .and_then(|index| content.rows.get(index).copied());
    let selected = cursor.is_some_and(|(start, end)| (start..end).contains(&at));
    let primary = look.role(|r| r.md_bold);
    let border = look.role(|r| r.mark_needs_you);
    let edge = look.glyph(|g| g.divider);
    let ellipsis = look.glyph(|g| g.ellipsis);
    let body = if at < content.question.0 {
        let name = printable(&bot_name(state, &overlay.item.bot_id));
        split_line(
            vec![Span::styled(format!("{name} asks"), look.role(|r| r.hint))],
            deadline(state, look, card),
            inner + 2,
            ellipsis,
        )
        .spans
    } else {
        let mut spans = Vec::new();
        for (index, run) in content.lines[at].runs.iter().enumerate() {
            if index == 0 && cursor.is_some_and(|(start, _)| at == start) {
                spans.push(Span::styled(
                    format!("{} ", look.glyph(|g| g.overlay_mark)),
                    primary,
                ));
                continue;
            }
            let style = match run.ink {
                _ if selected => primary,
                Ink::Word => look.role(|r| r.row),
                Ink::Strong => primary,
                Ink::Quiet => look.role(|r| r.hint),
                Ink::Muted => look.role(|r| r.row_meta),
                Ink::Review => primary.patch(border),
                Ink::Failed => look.role(|r| r.turn_failed),
            };
            spans.push(Span::styled(run.text.clone(), style));
        }
        spans
    };
    let mut line = clip_spans(body, inner, ellipsis);
    line.spans
        .push(Span::raw(" ".repeat(inner.saturating_sub(line.width()))));
    if selected {
        let band = look
            .surface_style(Surface::Selection)
            .patch(look.role(|r| r.row_band));
        for span in &mut line.spans {
            span.style = span.style.patch(band);
        }
    }
    let pad = if inner + 2 == width { "" } else { " " };
    line.spans
        .insert(0, Span::styled(format!("{edge}{pad}"), border));
    line.spans
        .push(Span::styled(format!("{pad}{edge}"), border));
    if let Some(fill) = fill {
        for span in &mut line.spans {
            span.style = fill.patch(span.style);
        }
        // The page paints selection across the row. Restore the page after the right edge.
        if selected && page_width > width {
            line.spans.push(Span::styled(
                " ".repeat(page_width - width),
                look.ground_style(),
            ));
        }
    }
    line
}

/// A landed answer names the bot it reached.
pub fn receipt_line(state: &State, look: &Look, receipt: &Receipt, width: usize) -> Line<'static> {
    let mark = look.glyph(|g| g.done);
    let bot = printable(&bot_name(state, &receipt.bot));
    clip_spans(
        vec![Span::styled(
            format!("  {mark} {} for {bot}", printable(&receipt.words)),
            look.role(|r| r.mark_done),
        )],
        width,
        look.glyph(|g| g.ellipsis),
    )
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use ratatui::style::Style;

    use crate::ids::ItemId;
    use crate::layout::chat::CARD_LINES;
    use crate::model::{InboxItem, ItemState};
    use crate::state::Phase;
    use crate::style::look::Tier;
    use crate::style::sheet::SHEET;

    fn state() -> State {
        State {
            now: parse_utc("2026-11-25T21:14:04.000Z").expect("a fixed clock"),
            ..State::default()
        }
    }

    fn card(options: &[&str], expires: &str) -> ItemEntry {
        ItemEntry {
            id: ItemId("i1".to_string()),
            at: "2026-11-25T21:12:04.000Z".to_string(),
            question: "Ship the release?".to_string(),
            state: ItemState::Open,
            options: options.iter().map(|option| option.to_string()).collect(),
            expires_at: expires.to_string(),
            ..ItemEntry::default()
        }
    }

    fn lines(card: &ItemEntry, width: usize) -> Vec<String> {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        (0..CARD_LINES)
            .map(|row| {
                card_line(&state(), &look, "hello", card, row, width)
                    .spans
                    .iter()
                    .map(|span| span.content.as_ref())
                    .collect()
            })
            .collect()
    }

    /// The style the card head draws its deadline label in, so a case reads the ink beside the
    /// words.
    fn deadline_style(card: &ItemEntry, width: usize) -> Style {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let head = card_line(&state(), &look, "hello", card, 0, width);
        head.spans
            .iter()
            .find(|span| span.content.starts_with("Expires") || span.content == "expired")
            .map(|span| span.style)
            .unwrap_or_else(|| panic!("the head draws no deadline label: {head:?}"))
    }

    /// A decision names its kind, its question, its two answers and its expiry, with no key
    /// repeated on the answer row.
    #[test]
    fn question_card_draws_a_decision() {
        let drawn = lines(&card(&[], "2026-11-25T21:54:04.000Z"), 70);
        assert!(drawn[0].starts_with("? hello asks · Decision"), "{drawn:?}");
        assert!(drawn[0].ends_with("Expires in 40m"), "{drawn:?}");
        assert_eq!(drawn[1], "  Ship the release?");
        assert_eq!(drawn[2], "  approve once · deny");
        assert!(!drawn[2].contains("Alt+N"), "{drawn:?}");
    }

    /// A deadline more than a day out reads as the date it falls on, in the faint meta ink: a
    /// distant question does not shout for attention it does not need yet.
    #[test]
    fn question_card_reads_a_distant_deadline_as_a_date() {
        let item = card(&[], "2026-12-21T21:14:04.000Z");
        let drawn = lines(&item, 70);
        assert!(drawn[0].ends_with("Expires 21 Dec"), "{drawn:?}");
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        assert_eq!(deadline_style(&item, 70), look.role(|roles| roles.row_meta));
    }

    /// A deadline within the day reads as a countdown in hours, still in the faint meta ink.
    #[test]
    fn question_card_reads_a_deadline_within_the_day_as_hours() {
        let item = card(&[], "2026-11-26T20:14:04.000Z");
        let drawn = lines(&item, 70);
        assert!(drawn[0].ends_with("Expires in 23h"), "{drawn:?}");
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        assert_eq!(deadline_style(&item, 70), look.role(|roles| roles.row_meta));
    }

    /// A deadline within the hour reads as a countdown in minutes and takes the stale flag, the
    /// one deadline that needs the operator now.
    #[test]
    fn question_card_flags_a_deadline_within_the_hour() {
        let item = card(&[], "2026-11-25T21:26:04.000Z");
        let drawn = lines(&item, 70);
        assert!(drawn[0].ends_with("Expires in 12m"), "{drawn:?}");
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        assert_eq!(
            deadline_style(&item, 70),
            look.role(|roles| roles.flag_stale)
        );
    }

    /// A choice numbers its options, and a question past its expiry says it expired and offers no
    /// key to answer it, because an expired item takes no answer.
    #[test]
    fn question_card_draws_a_choice_that_expired() {
        let drawn = lines(&card(&["email", "chat"], "2026-11-25T21:00:00.000Z"), 70);
        assert!(drawn[0].contains("· Choice"), "{drawn:?}");
        assert!(drawn[0].ends_with("expired"), "{drawn:?}");
        assert!(drawn[2].starts_with("  1 email   2 chat"), "{drawn:?}");
        assert!(!drawn[2].contains("answer"), "{drawn:?}");
    }

    /// The item's own kind wins over what its answers make it.
    #[test]
    fn question_card_names_the_items_own_kind() {
        let mut item = card(&[], "");
        item.item_kind = Some("post_approval".to_string());
        assert_eq!(kind_word(&item), "Post approval");
        assert_eq!(
            lines(&item, 40)[0].trim_end(),
            "? hello asks · Post approval"
        );
    }

    /// A state whose prompt answers on the card of this item, in this phase, with the cursor on
    /// the first reply and that reply armed or not.
    fn on_card(card: &ItemEntry, phase: Phase, armed: bool) -> State {
        let mut state = state();
        let item = InboxItem {
            id: card.id.clone(),
            bot_id: "hello".to_string(),
            question: card.question.clone(),
            state: card.state.clone(),
            at: card.at.clone(),
            options: card.options.clone(),
            expires_at: card.expires_at.clone(),
            withdrawn_cause: card.withdrawn_cause.clone(),
            ..InboxItem::default()
        };
        state.overlay = Some(Overlay {
            item_id: item.id.clone(),
            options: item.options.clone(),
            item,
            phase,
            buffer: String::new(),
            caret: 0,
            rerun: None,
        });
        state.overlay_view.on_card = true;
        state.overlay_view.cursor = Some(0);
        state.overlay_view.armed = armed.then(|| card.id.clone());
        state
    }

    /// Every line of a card as one text each, the head first.
    fn card_text(state: &State, card: &ItemEntry, width: usize) -> Vec<Line<'static>> {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        (0..crate::layout::chat::card_rows(state, card, width))
            .map(|row| card_line(state, &look, "hello", card, row, width))
            .collect()
    }

    /// The text of one drawn line.
    fn text(line: &Line<'_>) -> String {
        line.spans
            .iter()
            .map(|span| span.content.as_ref())
            .collect()
    }

    #[test]
    fn card_surface_stops_at_the_frame_and_respects_the_colour_tier() {
        use ratatui::style::Color;
        use ratatui::widgets::Paragraph;

        let item = card(&[], "");
        let state = on_card(&item, Phase::Idle, true);
        for (tier, mono, ascii, surface) in [
            (Tier::Rgb, false, false, Color::Rgb(33, 30, 29)),
            (Tier::C256, false, false, Color::Indexed(234)),
            (Tier::C16, false, false, Color::Reset),
            (Tier::Rgb, true, false, Color::Reset),
            (Tier::Rgb, false, true, Color::Reset),
        ] {
            let look = Look::new(&SHEET, tier, mono, ascii);
            for (width, edge) in [(200, 63), (48, 47), (20, 19)] {
                for row in 0..crate::layout::chat::card_rows(&state, &item, width) {
                    let line = card_line(&state, &look, "hello", &item, row, width);
                    let area = Rect::new(0, 0, width as u16, 1);
                    let mut buf = Buffer::empty(area);
                    let selected = look.stands_on(&line, Surface::Selection);
                    if selected {
                        buf.set_style(area, look.surface_style(Surface::Selection));
                    }
                    Paragraph::new(line).render(area, &mut buf);
                    assert_ne!(buf[(edge, 0)].symbol(), " ");
                    for x in 0..area.width {
                        let inset = if width <= 20 { 1 } else { 2 };
                        let expected = if x > edge {
                            Color::Reset
                        } else if selected && (inset..=edge - inset).contains(&x) {
                            look.fill(Surface::Selection).unwrap()
                        } else {
                            surface
                        };
                        assert_eq!(buf[(x, 0)].bg, expected, "row {row} column {x}");
                    }
                }
            }
        }
    }

    /// The armed reply carries the mark and the selection band, and the status names what the
    /// next Enter sends. An unarmed card shows the range of reply keys.
    #[test]
    fn question_card_draws_the_armed_reply_and_its_status() {
        let item = card(&[], "2026-11-26T21:12:04.000Z");
        let mut armed = on_card(&item, Phase::Idle, true);
        armed.size.rows = 36;
        armed.size.cols = 120;
        let drawn = card_text(&armed, &item, 64);
        let rows: Vec<String> = drawn.iter().map(text).collect();
        assert_eq!(rows[2].trim_matches('│').trim(), "Ship the release?");
        assert_eq!(rows[4].trim_matches('│').trim_end(), " ❯ 1  Approve once");
        assert_eq!(rows[5].trim_matches('│').trim_end(), "   2  Deny");
        assert!(
            rows.iter()
                .any(|row| row.contains("REVIEW   Approve once for hello. Nothing sent yet.")),
            "{rows:#?}"
        );
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let band = look.surface_style(Surface::Selection).bg;
        assert!(
            drawn[4]
                .spans
                .iter()
                .any(|span| span.content == "Approve once" && span.style.bg == band),
            "{:?}",
            drawn[4]
        );
        let surface = look.role(|_| on_top().on(SheetInk::CardSurface));
        let edges = [drawn[4].spans.first(), drawn[4].spans.last()];
        for edge in edges.into_iter().flatten() {
            assert!(edge.content.contains('│'), "{:?}", drawn[4]);
            assert_eq!(edge.style.bg, surface.bg, "{:?}", drawn[4]);
        }

        let resting = on_card(&item, Phase::Idle, false);
        let rows: Vec<String> = card_text(&resting, &item, 70).iter().map(text).collect();
        assert!(
            rows.iter().any(|row| row.contains("1-3 picks a reply")),
            "{rows:#?}"
        );
    }

    #[test]
    fn choice_review_and_sending_name_the_selected_reply() {
        let item = card(&["email", "chat"], "");
        let mut state = on_card(&item, Phase::Idle, true);
        state.overlay_view.cursor = Some(1);
        let rows = card_text(&state, &item, 70);
        assert!(text(&rows[0]).contains("QUESTION  1 of 1"));
        assert!(rows
            .iter()
            .any(|line| text(line).contains("Enter    Send chat")));
        state.overlay.as_mut().unwrap().phase = Phase::Sending;
        state.overlay_view.armed = None;
        let rows = card_text(&state, &item, 70);
        assert!(rows
            .iter()
            .any(|line| text(line).contains("Sending chat to hello…")));
        assert!(!rows.iter().any(|line| text(line).contains("REVIEW")));
    }

    /// A card whose item ran out says it expired, and another card's prompt leaves this one at rest.
    #[test]
    fn question_card_says_expired_on_a_gone_card() {
        let item = card(&[], "2026-11-25T21:00:00.000Z");
        let gone = on_card(&item, Phase::Gone, false);
        let rows: Vec<String> = card_text(&gone, &item, 70).iter().map(text).collect();
        assert!(
            rows.iter()
                .any(|row| row.contains("Expired · Esc leaves the card")),
            "{rows:#?}"
        );

        let mut other = item.clone();
        other.id = ItemId("i2".to_string());
        assert_eq!(card_text(&gone, &other, 70).len(), CARD_LINES);
    }

    /// Both approvals and denials receive a success mark once delivered.
    #[test]
    fn receipt_line_names_the_bot() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let mut receipt = Receipt {
            bot: "hello".to_string(),
            item_id: ItemId("i1".to_string()),
            words: "Approved once".to_string(),
            denied: false,
            next: Some(("digest".to_string(), "Which channel?".to_string())),
        };
        assert_eq!(
            text(&receipt_line(&state(), &look, &receipt, 90)).trim_end(),
            "  ✓ Approved once for hello"
        );
        assert!(!text(&receipt_line(&state(), &look, &receipt, 90)).contains("Alt+N"));
        receipt.words = "Denied".to_string();
        receipt.denied = true;
        receipt.next = None;
        assert_eq!(
            text(&receipt_line(&state(), &look, &receipt, 90)).trim_end(),
            "  ✓ Denied for hello"
        );
    }
}
