// ───────────────────────────────────────────────────────────────────
// MODULE: Overlay
// ───────────────────────────────────────────────────────────────────

//! The answer panel's data and the rows its list shows.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::ids::{EpochMs, ItemId};
use crate::model::InboxItem;

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// How many hours a standing grant the prompt offers lasts. The runtime refuses a grant longer
/// than 24 hours, and the prompt asks for the shortest one, so a grant outlives the operator's
/// intent by as little as it can.
pub const GRANT_HOURS: u32 = 1;

/// The lengths a bypass the prompt offers can take, shortest first. The runtime caps a bypass at 24
/// hours as it caps a grant, and the prompt starts on the shortest, so the operator lengthens it on
/// purpose.
pub const BYPASS_HOURS: [u32; 4] = [1, 4, 8, 24];

/// The kinds no grant and no bypass ever answers: each still asks with its own single-use approval.
pub const UNGATED_KINDS: [&str; 4] = ["send", "merge", "deploy", "credentials"];

/// The decision or choice overlay, when one is open.
#[derive(Clone, Debug, PartialEq)]
pub struct Overlay {
    /// The item id captured on open, the only id an answer from here carries.
    pub item_id: ItemId,
    /// The options captured on open, empty for the decision shape.
    pub options: Vec<String>,
    /// The item as it stood on open.
    pub item: InboxItem,
    /// Where the overlay is in the answer flow.
    pub phase: Phase,
    /// The typed line, kept through a refusal so a retry does not retype it.
    pub buffer: String,
    /// The caret, a character index into the typed line from 0 to its length.
    pub caret: usize,
    /// The command that re-runs the write, kept when the failure left the outcome unknown.
    pub rerun: Option<String>,
}

/// Where the prompt's cursor rests, kept beside the overlay so the overlay's own fields stay as they are.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct OverlayView {
    /// The list row under the cursor, none when the cursor rests on no row.
    pub cursor: Option<usize>,
    /// The first content line the prompt's view shows.
    pub top: usize,
    /// Whether the grant row's confirm line is open, so `Enter` sends the standing approval it
    /// names and `Esc` goes back to the list.
    pub confirm: bool,
    /// The text the last word or line delete took from the typed answer, which the put back
    /// inserts.
    pub killed: String,
    /// The prompt answers on the question card of the bot's page rather than in the docked panel,
    /// so `Enter` arms before it sends and a landed answer leaves a receipt on the page.
    pub on_card: bool,
    /// The item the card's first `Enter` armed. The second `Enter` sends only while this names the
    /// overlay's own item, so no refresh between the two presses can carry an answer to another.
    pub armed: Option<ItemId>,
    /// The transcript scroll the page last moved to so the card shows, absent until it first
    /// moves. While the scroll still equals it the operator has not scrolled away, so a read that
    /// lands keeps the card in view.
    pub revealed_at: Option<usize>,
    /// The page last moved to draw the reply under the card's cursor, on a card taller than the
    /// window. While the scroll still stands there, the window draws the card's lines down to the
    /// cursor's reply, so the reply an `Enter` would arm or send is always in sight.
    pub follows_cursor: bool,
    /// Where the bypass row's length stands in `BYPASS_HOURS`, the shortest until the operator
    /// moves it on the confirm line.
    pub bypass_length: usize,
}

impl OverlayView {
    /// How many hours the bypass the prompt would give lasts.
    pub fn bypass_hours(&self) -> u32 {
        BYPASS_HOURS[self.bypass_length.min(BYPASS_HOURS.len() - 1)]
    }
}

/// The line a landed card answer leaves on its bot's page: what was decided, in words, and the
/// next item that waits on the operator.
#[derive(Clone, Debug, PartialEq)]
pub struct Receipt {
    /// The bot the answer went to, whose page draws the line.
    pub bot: String,
    /// The item the answer went to.
    pub item_id: ItemId,
    /// The decision in words: `Approved once`, `Denied`, the chosen reply.
    pub words: String,
    /// Whether the answer denied, which the line marks apart from an approval.
    pub denied: bool,
    /// The next waiting item's bot and question, absent when nothing else waits.
    pub next: Option<(String, String)>,
}

/// Where the overlay is in the answer flow.
#[derive(Clone, Debug, PartialEq)]
pub enum Phase {
    /// The overlay is open and its shortcuts are live.
    Idle,
    /// Every printable key is text.
    Typing,
    /// An answer is out and every answer key is a no-op.
    Sending,
    /// The refusal's first stderr line, and the answer keys are live again.
    Refused(String),
    /// The item is gone and every answer key is disabled.
    Gone,
}

// ───────────────────────────────────────────────────────────────────
// 3. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// When a standing grant given now would end, `GRANT_HOURS` from the tick time.
pub fn grant_expiry(now: EpochMs) -> EpochMs {
    now.saturating_add(i64::from(GRANT_HOURS).saturating_mul(3_600_000))
}

/// When a bypass of `hours` given now would end.
pub fn bypass_expiry(now: EpochMs, hours: u32) -> EpochMs {
    now.saturating_add(i64::from(hours).saturating_mul(3_600_000))
}

/// Whether the open confirm line is the bypass row's rather than the grant row's: the row that
/// opened it keeps the cursor until the line closes.
pub fn confirming_bypass(overlay: &Overlay, view: &OverlayView) -> bool {
    view.confirm
        && view
            .cursor
            .and_then(|index| list_rows(overlay).get(index).copied())
            == Some(ListRow::Bypass)
}

/// One row of the prompt's numbered list.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ListRow {
    /// Approve the decision once.
    Approve,
    /// Approve the decision and stop asking for its kind from its bot until the grant ends.
    Grant,
    /// Approve the decision and every later question from its bot, except the ungated kinds, until
    /// the bypass ends.
    Bypass,
    /// The option at this index of the captured options.
    Choice(usize),
    /// Deny the item.
    Deny,
    /// Open the typed line.
    Type,
}

/// The prompt's rows in the order the list draws them.
pub fn list_rows(overlay: &Overlay) -> Vec<ListRow> {
    if overlay.options.is_empty() {
        // The grant row is offered only on a decision item that carries a grant, and never beside
        // a typed answer, because a typed line always sends once. An item the runtime raised
        // itself carries a kind, and no grant answers one. The fallback kind other covers every
        // question the word lists cannot place, so no grant names it.
        let decision = overlay.item.kind.is_none() && overlay.phase != Phase::Typing;
        let grant = overlay.item.grants.as_ref();
        let mut rows = vec![ListRow::Approve];
        if decision && grant.is_some_and(|grant| grant.kind != "other") {
            rows.push(ListRow::Grant);
        }
        // A bypass covers the kind other too, but an ungated question still asks each time, so the
        // row is never offered on one.
        if decision && grant.is_some_and(|grant| !UNGATED_KINDS.contains(&grant.kind.as_str())) {
            rows.push(ListRow::Bypass);
        }
        rows.push(ListRow::Deny);
        rows.push(ListRow::Type);
        return rows;
    }
    let mut rows: Vec<ListRow> = (0..overlay.options.len()).map(ListRow::Choice).collect();
    rows.push(ListRow::Deny);
    rows.push(ListRow::Type);
    rows
}

/// The text one row draws. The grant row names the bot by `bot`, its alias with its id when it has
/// one, and the end of the grant it would give, from the tick time, in the zone the state reads, so
/// the operator meets the hour their own clock will show. The bypass row names the bot and the
/// `hours` its length stands at.
pub fn row_label(
    overlay: &Overlay,
    row: ListRow,
    bot: &str,
    hours: u32,
    now: EpochMs,
    offset: fn(EpochMs) -> i64,
) -> String {
    match row {
        ListRow::Approve => "Approve once".to_string(),
        ListRow::Grant => {
            let kind = overlay
                .item
                .grants
                .as_ref()
                .map_or("", |grant| grant.kind.as_str());
            format!(
                "Approve and stop asking for {} from {} until {}",
                crate::text::printable(kind),
                crate::text::printable(bot),
                crate::text::age::short_date(now, grant_expiry(now), offset)
            )
        }
        ListRow::Bypass => format!(
            "Approve all from {} for {hours} h",
            crate::text::printable(bot)
        ),
        ListRow::Choice(index) => crate::text::printable(&overlay.options[index]),
        ListRow::Deny => "Deny".to_string(),
        ListRow::Type => "Type an answer\u{2026}".to_string(),
    }
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    /// A standing grant given now ends one hour later, the shortest grant the runtime accepts.
    #[test]
    fn ui_30_grant_expiry_is_one_hour_after_now() {
        assert_eq!(GRANT_HOURS, 1);
        assert_eq!(grant_expiry(1_795_641_244_000), 1_795_644_844_000);
    }
}
