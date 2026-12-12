// ───────────────────────────────────────────────────────────────────
// MODULE: Question Card
// ───────────────────────────────────────────────────────────────────

//! One open question on a bot's page as a read-only card: who asks and what kind of answer it
//! wants, the question, and the answers it offers with where to give one.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::text::{Line, Span};

use crate::components::clip_spans;
use crate::components::timeline_event::split_line;
use crate::model::{parse_utc, ItemEntry};
use crate::state::{bot_name, State};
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
    let until = parse_utc(&card.expires_at)?;
    if until <= state.now {
        return Some(("expired".to_string(), false));
    }
    Some((format!("expires {}", age_label(state.now, until)), true))
}

/// One line of the card, the head at 0, the question at 1 and the answers at 2, the card's
/// `CARD_LINES`.
///
/// The card is read-only: its answers read as the choices the bot offers, and the head of the
/// answer row names the key that opens the inbox, where the answer is given.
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
            let right = match expiry(state, card) {
                Some((words, true)) => {
                    vec![Span::styled(words, look.role(|roles| roles.flag_stale))]
                }
                Some((words, false)) => {
                    vec![Span::styled(words, look.role(|roles| roles.row_meta))]
                }
                None => Vec::new(),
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
            let arrow = look.glyph(|glyphs| glyphs.arrow_to);
            let right = vec![Span::styled(
                format!("{} {arrow} inbox", crate::keys::inbox_key()),
                look.role(|roles| roles.hint),
            )];
            split_line(left, right, width, ellipsis)
        }
    }
}

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::ids::ItemId;
    use crate::layout::chat::CARD_LINES;
    use crate::model::ItemState;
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

    /// A decision names its kind, its question, its two answers and its expiry.
    #[test]
    fn question_card_draws_a_decision() {
        let drawn = lines(&card(&[], "2026-11-25T21:54:04.000Z"), 70);
        assert!(drawn[0].starts_with("? hello asks · Decision"), "{drawn:?}");
        assert!(drawn[0].ends_with("expires in 40m"), "{drawn:?}");
        assert_eq!(drawn[1], "  Ship the release?");
        assert!(drawn[2].starts_with("  approve once · deny"), "{drawn:?}");
        assert!(drawn[2].ends_with("inbox"), "{drawn:?}");
    }

    /// A choice numbers its options, and a question past its expiry says it expired.
    #[test]
    fn question_card_draws_a_choice_that_expired() {
        let drawn = lines(&card(&["email", "chat"], "2026-11-25T21:00:00.000Z"), 70);
        assert!(drawn[0].contains("· Choice"), "{drawn:?}");
        assert!(drawn[0].ends_with("expired"), "{drawn:?}");
        assert!(drawn[2].starts_with("  1 email   2 chat"), "{drawn:?}");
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
}
