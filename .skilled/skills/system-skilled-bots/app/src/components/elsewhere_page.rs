// ───────────────────────────────────────────────────────────────────
// MODULE: Elsewhere Page
// ───────────────────────────────────────────────────────────────────

//! The page of a question that waits in another repository. This app cannot answer it, so the
//! page says where to go and with which commands.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::layout::Rect;
use ratatui::text::Line;
use ratatui::widgets::{Clear, Paragraph};
use ratatui::Frame;

use crate::components::permissions_page::wrap;
use crate::state::permissions::{folder, waiting_there, ElsewherePage, Folder, OPEN_COMMAND};
use crate::state::State;
use crate::style::look::Look;
use crate::text::printable;
use crate::text::shown::{self, Role};

// ───────────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Draws the page into `area`, whatever stood there before. It stands in the rectangle of
/// [`crate::components::permissions_page::page_rect`].
pub fn draw(frame: &mut Frame, area: Rect, state: &State, look: &Look) {
    if let Some(page) = state.elsewhere.as_ref() {
        draw_page(frame, area, state, page, look);
    }
}

/// Draws the page of one repository, which is also the preview beside its row in the list.
pub fn draw_page(frame: &mut Frame, area: Rect, state: &State, page: &ElsewherePage, look: &Look) {
    frame.render_widget(Clear, area);
    let lines = lines(state, page, usize::from(area.width), look);
    frame.render_widget(Paragraph::new(lines), area);
}

/// The rows of the page.
fn lines(state: &State, page: &ElsewherePage, width: usize, look: &Look) -> Vec<Line<'static>> {
    let bold = look.role(|roles| roles.pane_title_focus);
    let hint = look.role(|roles| roles.hint);
    let plain = look.role(|roles| roles.row);
    let name = printable(&page.identity);
    let Some(other) = waiting_there(state, page) else {
        return styled(
            wrap(&format!("No question waits in {name} any more"), width),
            bold,
        );
    };
    let title = match other.waiting {
        1 => format!("1 question waits in {name}"),
        many => format!("{many} questions wait in {name}"),
    };
    let mut out = styled(wrap(&title, width), bold);
    out.push(Line::default());
    let them = if other.waiting == 1 { "it" } else { "them" };
    match folder(other) {
        Folder::Known(path) => {
            let words = format!("Answer {them} in that repository:");
            out.extend(styled(wrap(&words, width), hint));
            let path = format!("cd {}", from_home(path, page.home.as_deref()));
            out.extend(styled(code(&path, width), plain));
        }
        Folder::Unknown | Folder::Unsafe => {
            let words = format!("Answer {them} in that repository, in its own folder:");
            out.extend(styled(wrap(&words, width), hint));
        }
    }
    out.extend(styled(code(OPEN_COMMAND, width), plain));
    out
}

fn styled(rows: Vec<String>, style: ratatui::style::Style) -> Vec<Line<'static>> {
    rows.into_iter()
        .map(|row| Line::styled(row, style))
        .collect()
}

/// A command in rows of `width` cells, with each character that would not show drawn by name.
fn code(text: &str, width: usize) -> Vec<String> {
    shown::rows(text, Role::Code, width)
        .into_iter()
        .map(|row| row.pieces.into_iter().map(|piece| piece.text).collect())
        .collect()
}

/// A path with `~` in place of the home folder. Only a whole folder name counts, so the folder
/// of `ann` is not taken for that of `anna`.
fn from_home(path: &str, home: Option<&str>) -> String {
    let rest = home
        .map(|home| home.trim_end_matches('/'))
        .filter(|home| !home.is_empty())
        .and_then(|home| path.strip_prefix(home));
    match rest {
        Some(rest) if rest.is_empty() || rest.starts_with('/') => format!("~{rest}"),
        _ => path.to_string(),
    }
}
