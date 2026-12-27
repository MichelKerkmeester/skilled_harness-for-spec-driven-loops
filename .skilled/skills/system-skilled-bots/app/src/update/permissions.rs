// ───────────────────────────────────────────────────────────────────
// MODULE: Permissions Actions
// ───────────────────────────────────────────────────────────────────

//! The reducer of the permissions page and of the page of another repository.
//!
//! The page takes a permission back and has no way to give one.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use crate::keys::Action;
use crate::model::ItemState;
use crate::state::permissions::{
    at_work_on, commands, is_active, waiting_there, ElsewherePage, PermissionsPage, TakenBack,
};
use crate::state::{
    bot_name, next_card, AnswerError, Effect, Payload, PermissionRevoked, Read, ReadError, State,
    Toast, TOAST_MS,
};
use crate::text::printable;

use super::lists::{open_card, show_bot};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Opens the page of standing permissions and reads them.
pub fn open(state: &mut State) -> Vec<Effect> {
    state.elsewhere = None;
    state.health = None;
    state.chat_detail = false;
    state.selection = None;
    state.press = None;
    state.permissions = Some(PermissionsPage::default());
    refresh(state).into_iter().collect()
}

/// Opens the page of a repository whose questions wait for its own app.
pub fn open_elsewhere(state: &mut State, identity: &str) {
    state.permissions = None;
    state.selection = None;
    state.press = None;
    state.elsewhere = Some(elsewhere(identity));
}

/// The page of one repository, with the home folder its path is drawn under.
pub(super) fn elsewhere(identity: &str) -> ElsewherePage {
    ElsewherePage {
        identity: identity.to_string(),
        home: std::env::var("HOME").ok().filter(|home| !home.is_empty()),
    }
}

/// Closes both pages.
pub fn close(state: &mut State) {
    state.permissions = None;
    state.elsewhere = None;
    state.selection = None;
    state.press = None;
}

/// Reads the permissions again while their page is open.
pub fn refresh(state: &mut State) -> Option<Effect> {
    let now = u64::try_from(state.now).unwrap_or(0);
    let list = &mut state.permissions.as_mut()?.list;
    // A page that was closed and opened again starts its count at zero. The clock in it keeps a
    // reply to the page before from passing for this one's.
    list.generation = now.max(list.generation + 1);
    list.in_flight = true;
    Some(Effect::FetchPermissions {
        generation: list.generation,
    })
}

/// The actions of both pages. Absent for an action that is not theirs, which then does what it
/// does everywhere.
pub fn on_action(state: &mut State, action: Action) -> Option<Vec<Effect>> {
    if action == Action::OpenPermissions {
        return Some(open(state));
    }
    if state.permissions.is_none() && state.elsewhere.is_none() {
        return None;
    }
    // Both lead away from the page, so it does not come back once they are done.
    if action == Action::OpenPalette
        || (action == Action::NextNeedsYou && next_card(state, None).is_some())
    {
        close(state);
        return None;
    }
    if is_covered(state) {
        return None;
    }
    match state.permissions.is_some() {
        true => on_permissions(state, action),
        false => on_elsewhere(state, action),
    }
}

/// Moves the pick one row with the wheel. While the page asks, the wheel leaves the row in place.
pub fn on_wheel(state: &mut State, up: bool) {
    if state
        .permissions
        .as_ref()
        .is_some_and(|page| page.asking.is_none())
    {
        move_pick(state, up);
    }
}

/// Picks the permission under a click. Another row than the one the page asks about closes that
/// question.
pub fn on_click(state: &mut State, column: u16, row: u16) {
    let Some(id) = crate::components::permissions_page::permission_at(state, column, row) else {
        return;
    };
    if let Some(page) = state.permissions.as_mut() {
        page.asking = page.asking.take().filter(|asking| *asking == id);
        page.outcome = None;
        page.picked = Some(id);
    }
}

/// Takes the reply of the read. A failed one keeps the last list and says so on the page.
pub fn on_listed(state: &mut State, generation: u64, outcome: Result<Read, ReadError>) {
    let now = state.now;
    let Some(page) = state.permissions.as_mut() else {
        return;
    };
    if generation != page.list.generation {
        return;
    }
    page.list.in_flight = false;
    match outcome {
        Ok(Read {
            payload: Payload::Permissions(rows),
            ..
        }) => {
            page.list.rows = rows;
            page.list.last_ok_at = Some(now);
            page.list.error = None;
            // The pick stays with its permission, and a question about one that ended goes.
            let standing = page.asking.as_ref().is_some_and(|id| stands(page, id, now));
            if !standing {
                page.asking = None;
            }
        }
        Ok(_) => {}
        Err(error) => page.list.error = Some(error.line),
    }
}

/// Takes the reply to a permission that was taken back.
pub fn on_taken(
    state: &mut State,
    grant_id: &str,
    outcome: Result<PermissionRevoked, AnswerError>,
) -> Vec<Effect> {
    let now = state.now;
    let grant = state
        .permissions
        .as_ref()
        .and_then(|page| page.list.rows.iter().find(|row| row.grant_id == grant_id))
        .cloned();
    let bot = grant.as_ref().map_or_else(
        || "The bot".to_string(),
        |grant| printable(&bot_name(state, &grant.bot_id)),
    );
    let came = match &outcome {
        Ok(done) if done.reopened.is_some() => TakenBack::Reopened,
        Ok(_) if grant.as_ref().is_some_and(|grant| at_work_on(state, grant)) => {
            TakenBack::AtWork { bot }
        }
        Ok(_) => TakenBack::AsksAgain { bot },
        // The command to run again is there only when nobody knows whether the first one landed.
        Err(error) if error.rerun.is_some() => TakenBack::Unknown,
        Err(_) => TakenBack::Failed,
    };
    if outcome.is_ok() {
        // The mark for a bot that asks nothing reads this list and may not outlive the pass.
        state.grants.rows.retain(|row| row.grant_id != grant_id);
        // An opened question shows with the next read, so that read comes now.
        state.next_poll_at = now;
    }
    let Some(page) = state.permissions.as_mut() else {
        state.toast = Some(Toast {
            text: came.lines().join(" "),
            failed: outcome.is_err(),
            until: now.saturating_add(TOAST_MS),
        });
        return Vec::new();
    };
    if outcome.is_ok() {
        // The pick stays in its place in the list, on the one that moves up, and does not follow
        // the ended one down.
        let at = page.listed(now).position(Some(grant_id));
        let was_picked = page
            .picked(now)
            .is_some_and(|picked| picked.grant_id == grant_id);
        if let Some(row) = page
            .list
            .rows
            .iter_mut()
            .find(|row| row.grant_id == grant_id)
        {
            row.state = Some("ended".to_string());
            row.ended_because = Some("taken-back".to_string());
        }
        if was_picked {
            let listed = page.listed(now);
            let next = listed.get(at.min(listed.active.len().saturating_sub(1)));
            page.picked = next.map(|next| next.grant_id.clone());
        }
    }
    if page.taking.as_deref() == Some(grant_id) {
        page.taking = None;
    }
    page.outcome = Some(came);
    refresh(state).into_iter().collect()
}

/// Whether something stands over the pages and takes the keys first.
fn is_covered(state: &State) -> bool {
    state.too_small()
        || state.card.is_some()
        || state.overlay.is_some()
        || state.palette.is_some()
        || state.help.is_some()
        || state.health.is_some()
        || state.live.is_some()
}

/// Whether a permission is listed and still stands.
fn stands(page: &PermissionsPage, id: &str, now: crate::ids::EpochMs) -> bool {
    page.list
        .rows
        .iter()
        .any(|grant| grant.grant_id == id && is_active(grant, now))
}

fn on_permissions(state: &mut State, action: Action) -> Option<Vec<Effect>> {
    let now = state.now;
    let page = state.permissions.as_mut()?;
    // One that ran out while the question stood is gone, so there is nothing left to answer.
    if let Some(id) = page.asking.take() {
        if stands(page, &id, now) {
            page.asking = Some(id);
        } else if matches!(action, Action::OpenLastUse | Action::ConfirmTakeBack) {
            return Some(Vec::new());
        }
    }
    let asking = page.asking.is_some();
    match action {
        Action::AskTakeBack => {
            page.outcome = None;
            let picked = page.picked(now).filter(|grant| is_active(grant, now));
            let id = picked.map(|grant| grant.grant_id.clone());
            if page.taking.is_none() && id.is_some() {
                page.picked.clone_from(&id);
                page.asking = id;
            }
        }
        Action::ConfirmTakeBack | Action::OpenLastUse if asking => {
            let grant_id = page.asking.take()?;
            page.taking = Some(grant_id.clone());
            return Some(vec![Effect::TakePermission { grant_id }]);
        }
        Action::KeepPermission | Action::Close if asking => page.asking = None,
        Action::Close => close(state),
        Action::MoveUp | Action::MoveDown => {
            page.asking = None;
            move_pick(state, action == Action::MoveUp);
        }
        Action::OpenLastUse => return Some(open_last_use(state)),
        // An answer to a question that no longer stands does nothing.
        Action::ConfirmTakeBack | Action::KeepPermission => {}
        _ => return None,
    }
    Some(Vec::new())
}

fn on_elsewhere(state: &mut State, action: Action) -> Option<Vec<Effect>> {
    match action {
        Action::CopyCommands => {
            let page = state.elsewhere.as_ref()?;
            let text = waiting_there(state, page).and_then(commands);
            Some(text.map(|text| Effect::Copy { text }).into_iter().collect())
        }
        Action::Close => {
            close(state);
            Some(Vec::new())
        }
        _ => None,
    }
}

fn move_pick(state: &mut State, up: bool) {
    let now = state.now;
    let Some(page) = state.permissions.as_mut() else {
        return;
    };
    page.outcome = None;
    let listed = page.listed(now);
    let at = listed.position(page.picked.as_deref());
    let to = match up {
        true => at.saturating_sub(1),
        false => (at + 1).min(listed.len().saturating_sub(1)),
    };
    page.picked = listed.get(to).map(|grant| grant.grant_id.clone());
}

/// Opens the steps of the run that used the picked permission last. One that was never used leads
/// to the question it came from.
fn open_last_use(state: &mut State) -> Vec<Effect> {
    let Some(page) = state.permissions.as_mut() else {
        return Vec::new();
    };
    if page.taking.is_some() {
        return Vec::new();
    }
    page.outcome = None;
    let Some(grant) = page.picked(state.now).cloned() else {
        return Vec::new();
    };
    if let Some(run) = grant.last_run_id {
        // This page stays open under the steps, so their way back leads here.
        let effects = show_bot(state, &grant.bot_id);
        if state.steps.bot.as_ref().map(|bot| bot.0.as_str()) != Some(grant.bot_id.as_str()) {
            // The steps read so far are another bot's, and a run named beside them would be
            // taken for a run of that bot and dropped.
            state.steps.bot = None;
        }
        super::live::open(state, Some(run));
        return effects;
    }
    let Some(item) = grant.item_id else {
        return Vec::new();
    };
    close(state);
    // The question the grant came from opens on its card, so the list closes over the page.
    crate::state::close_list(state);
    let open = state
        .inbox
        .rows
        .iter()
        .find(|row| row.id.0 == item && row.state == ItemState::Open)
        .map(|row| row.id.clone());
    match open {
        Some(id) => open_card(state, id),
        None => show_bot(state, &grant.bot_id),
    }
}
