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

use ratatui::text::{Line, Span};

use crate::components::clip_spans;
use crate::components::timeline_event::split_line;
use crate::layout::chat::card_overlay;
use crate::layout::overlay::{card_content, card_width, withdrawn_cause_words, Ink, CARD_INDENT};
use crate::model::{parse_utc, ItemEntry, ItemState};
use crate::state::{bot_name, Overlay, Receipt, State};
use crate::style::look::Look;
use crate::text::age::age_label;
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

/// How long the question stays answerable, or that it no longer is.
fn expiry(state: &State, card: &ItemEntry) -> Option<(String, bool)> {
    if card.state == ItemState::Expired {
        return Some(("expired".to_string(), false));
    }
    let until = parse_utc(&card.expires_at)?;
    if until <= state.now {
        return Some(("expired".to_string(), false));
    }
    Some((format!("expires {}", age_label(state.now, until)), true))
}

/// One line of the card, the head at 0, the question at 1 and the answers at 2, the card's
/// `CARD_LINES`.
///
/// At rest the card is read-only: its answers read as the choices the bot offers, and the head of
/// the answer row names the key that opens the inbox. While the cursor is on the card every line
/// under the head is the answer flow's, and the card takes `card_rows` lines.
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
        if row > 0 {
            return answer_line(state, look, overlay, row - 1, width);
        }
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
            let right = if card.state == ItemState::Withdrawn {
                vec![Span::styled(
                    format!(
                        "Withdrawn {separator} {}",
                        withdrawn_cause_words(card.withdrawn_cause.as_deref())
                    ),
                    look.role(|roles| roles.row_meta),
                )]
            } else {
                match expiry(state, card) {
                    Some((words, true)) => {
                        vec![Span::styled(words, look.role(|roles| roles.flag_stale))]
                    }
                    Some((words, false)) => {
                        vec![Span::styled(words, look.role(|roles| roles.row_meta))]
                    }
                    None => Vec::new(),
                }
            };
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

/// One answer line of the card the cursor is on, under its head: the question, a reply, the
/// confirm, the status or the typed line, as the answer flow lays them out.
///
/// The cursor's reply carries the overlay mark in its indent, and an armed reply draws on the
/// selection band, so the one answer a second `Enter` would send stands apart from the rest.
fn answer_line(
    state: &State,
    look: &Look,
    overlay: &Overlay,
    at: usize,
    width: usize,
) -> Line<'static> {
    let content = card_content(state, overlay, card_width(width));
    let Some(line) = content.lines.get(at) else {
        return Line::from("");
    };
    let cursor = state
        .overlay_view
        .cursor
        .and_then(|index| content.rows.get(index).copied());
    let on_cursor = cursor.is_some_and(|(start, end)| at >= start && at < end);
    let first_of_cursor = cursor.is_some_and(|(start, _)| at == start);
    let armed = on_cursor && state.overlay_view.armed.as_ref() == Some(&overlay.item_id);
    let mut spans = vec![Span::raw(" ".repeat(CARD_INDENT))];
    for (index, run) in line.runs.iter().enumerate() {
        if index == 0 && first_of_cursor {
            // The mark takes the columns the reply's number is indented by, as the panel puts it.
            let mark = look.glyph(|glyphs| glyphs.overlay_mark);
            let pad = " ".repeat(run.text.chars().count().saturating_sub(2));
            spans.push(Span::styled(
                format!("{pad}{mark} "),
                look.role(|roles| roles.mark_needs_you),
            ));
            continue;
        }
        let style = match run.ink {
            _ if armed && index + 1 == line.runs.len() => look.role(|roles| roles.row_band),
            Ink::Word => look.role(|roles| roles.row),
            Ink::Strong => look.role(|roles| roles.md_bold),
            Ink::Quiet => look.role(|roles| roles.hint),
            Ink::Failed => look.role(|roles| roles.turn_failed),
        };
        spans.push(Span::styled(run.text.clone(), style));
    }
    clip_spans(spans, width, look.glyph(|glyphs| glyphs.ellipsis))
}

/// The receipt a landed card answer leaves on its bot's page: the decision in words, then the
/// next item that waits on the operator, or that nothing else waits.
pub fn receipt_line(state: &State, look: &Look, receipt: &Receipt, width: usize) -> Line<'static> {
    let separator = look.glyph(|glyphs| glyphs.separator);
    let (mark, role) = match receipt.denied {
        true => (
            look.glyph(|glyphs| glyphs.stopped),
            look.role(|roles| roles.mark_stopped),
        ),
        false => (
            look.glyph(|glyphs| glyphs.done),
            look.role(|roles| roles.mark_done),
        ),
    };
    let mut spans = vec![
        Span::raw(" ".repeat(CARD_INDENT)),
        Span::styled(format!("{mark} "), role),
        Span::styled(printable(&receipt.words), look.role(|roles| roles.md_bold)),
    ];
    match &receipt.next {
        Some((bot, question)) => {
            spans.push(Span::styled(
                format!(" {separator} next: "),
                look.role(|roles| roles.row_meta),
            ));
            spans.push(Span::styled(
                format!(
                    "{} asks {}",
                    printable(&bot_name(state, bot)),
                    printable(question)
                ),
                look.role(|roles| roles.row),
            ));
        }
        None => spans.push(Span::styled(
            format!(" {separator} nothing else waits on you"),
            look.role(|roles| roles.row_meta),
        )),
    }
    clip_spans(spans, width, look.glyph(|glyphs| glyphs.ellipsis))
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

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

    /// A decision names its kind, its question, its two answers and its expiry, with no key
    /// repeated on the answer row.
    #[test]
    fn question_card_draws_a_decision() {
        let drawn = lines(&card(&[], "2026-11-25T21:54:04.000Z"), 70);
        assert!(drawn[0].starts_with("? hello asks · Decision"), "{drawn:?}");
        assert!(drawn[0].ends_with("expires in 40m"), "{drawn:?}");
        assert_eq!(drawn[1], "  Ship the release?");
        assert_eq!(drawn[2], "  approve once · deny");
        assert!(!drawn[2].contains("Alt+N"), "{drawn:?}");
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

    /// The armed reply carries the mark and the selection band, and the status names what the
    /// next Enter sends; the same card unarmed names what the first Enter arms.
    #[test]
    fn question_card_draws_the_armed_reply_and_its_status() {
        let item = card(&[], "2026-11-26T21:12:04.000Z");
        let armed = on_card(&item, Phase::Idle, true);
        let drawn = card_text(&armed, &item, 70);
        let rows: Vec<String> = drawn.iter().map(text).collect();
        assert_eq!(rows[1].trim_end(), "  Ship the release?");
        assert_eq!(rows[2].trim_end(), "  ❯ 1. Approve once");
        assert_eq!(rows[3].trim_end(), "    2. Deny");
        assert!(
            rows.iter()
                .any(|row| row.contains("armed: Approve once · Enter sends it")),
            "{rows:#?}"
        );
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let band = look.role(|roles| roles.row_band);
        assert!(
            drawn[2]
                .spans
                .iter()
                .any(|span| span.content == "Approve once" && span.style == band),
            "{:?}",
            drawn[2]
        );

        let resting = on_card(&item, Phase::Idle, false);
        let rows: Vec<String> = card_text(&resting, &item, 70).iter().map(text).collect();
        assert!(
            rows.iter()
                .any(|row| row.contains("Enter arms Approve once")),
            "{rows:#?}"
        );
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

    /// The receipt says what was decided and names the next waiting question, or says
    /// nothing else waits; a denial takes the stopped mark.
    #[test]
    fn receipt_line_names_the_next_question() {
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
            "  ✓ Approved once · next: digest asks Which channel?"
        );
        assert!(!text(&receipt_line(&state(), &look, &receipt, 90)).contains("Alt+N"));
        receipt.words = "Denied".to_string();
        receipt.denied = true;
        receipt.next = None;
        assert_eq!(
            text(&receipt_line(&state(), &look, &receipt, 90)).trim_end(),
            "  ⊘ Denied · nothing else waits on you"
        );
    }
}
