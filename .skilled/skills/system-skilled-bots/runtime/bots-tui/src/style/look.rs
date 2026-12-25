// ───────────────────────────────────────────────────────────────────
// MODULE: Look
// ───────────────────────────────────────────────────────────────────

//! The sheet's types, their const builders and the resolver.
//!
//! A colour carries its three tiers so one value can draw differently per terminal, and a role
//! names an ink rather than a colour, so a palette is a change to the inks alone. Every builder
//! is `const fn`, so a bad hex or a missing field fails the build at the line that holds it.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use ratatui::style::{Color, Modifier, Style};
use ratatui::widgets::{Block, Padding};

use super::metrics::PANEL_PADDING;

/// The ink names, so a sheet line reads `role(Text)` rather than `role(Ink::Text)`.
pub use self::Ink::*;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The terminal's own foreground, which keeps the reader's palette.
pub const DEFAULT: Colour = word(Color::Reset);

/// The terminal's black.
pub const BLACK: Colour = word(Color::Black);

/// The terminal's red.
pub const RED: Colour = word(Color::Red);

/// The terminal's green.
pub const GREEN: Colour = word(Color::Green);

/// The terminal's yellow.
pub const YELLOW: Colour = word(Color::Yellow);

/// The terminal's blue.
pub const BLUE: Colour = word(Color::Blue);

/// The terminal's magenta.
pub const MAGENTA: Colour = word(Color::Magenta);

/// The terminal's cyan.
pub const CYAN: Colour = word(Color::Cyan);

/// The terminal's grey, which most palettes draw close to the plain foreground.
pub const GRAY: Colour = word(Color::Gray);

/// The terminal's dark grey, the usual shade for secondary text.
pub const DARK_GRAY: Colour = word(Color::DarkGray);

/// The terminal's white.
pub const WHITE: Colour = word(Color::White);

/// The plain border, one unbroken line on each side.
pub const PLAIN: BorderKind = BorderKind::Plain;

/// How long one spinner frame stands before the next, in milliseconds.
pub const SPINNER_STEP_MS: i64 = 250;

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// A colour of three tiers, so one name can draw on a plain terminal and a rich one alike.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Colour {
    /// The 16-colour tier, the one a plain terminal takes.
    pub c16: Color,
    /// The 256-colour tier.
    pub c256: Color,
    /// The truecolor tier.
    pub rgb: Color,
}

/// A named colour a role draws in.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Ink {
    /// Ordinary text.
    Text,
    /// Secondary text, quieter than the foreground.
    Dim,
    /// The accented part of a line, such as the composer while a key is in it.
    Accent,
    /// A reading the shell could not refresh.
    Stale,
    /// Something that went wrong.
    Error,
    /// A run waiting for an answer from the operator.
    NeedsYou,
    /// A run in progress.
    Working,
    /// A run that has not started.
    Scheduled,
    /// A run that finished.
    Done,
    /// A run that was stopped.
    Stopped,
    /// A run that repeats on a schedule.
    Recurring,
    /// A state word this build does not know.
    Unknown,
    /// Code a reply quotes inline.
    Code,
    /// A word a highlighted language reserves.
    Keyword,
    /// A quoted literal in highlighted code.
    Literal,
    /// A line a highlighted diff adds.
    Added,
    /// The grey of a rule that frames the screen and parts its panes.
    Rule,
    /// The faint grey of a dashed rule inside a prompt.
    Dash,
    /// The grey band behind the operator's own turn.
    Band,
    /// The quietest text that still reads: times, meta and the words beside a key.
    Faint,
    /// The dot in front of a failed run, a deeper red than the failed word beside it.
    FailedDot,
    /// The faint fill behind inline code.
    Hover,
    /// The band behind the question chip, where the ANSWER mode's mark draws.
    QuestionBand,
    /// The surface a decision card draws on.
    CardSurface,
    /// The surface an error outcome block draws on.
    ErrorSurface,
    /// The fill behind a button at rest.
    Button,
    /// The fill behind the chosen button and the one under the pointer.
    ButtonLit,
    /// A bot's thinking.
    Thought,
    /// What a tool printed, on the ground of its box.
    BoxText,
    /// A failure and a removed line, on the ground of a box.
    BoxError,
    /// The ground of a tool that runs.
    BoxRunning,
    /// The ground of a tool that worked.
    BoxDone,
    /// The ground of a tool that did not.
    BoxFailed,
    /// The ground of a line a diff adds.
    AddRow,
    /// The ground of the number column of a line a diff adds.
    AddGutter,
    /// The ground of a word an added line changed.
    AddWord,
    /// The ground of a line a diff removes.
    DelRow,
    /// The ground of the number column of a line a diff removes.
    DelGutter,
    /// The ground of a word a removed line changed.
    DelWord,
}

/// One colour per ink, so a role names a meaning and the palette decides the value.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Inks {
    /// Ordinary text.
    pub text: Colour,
    /// Secondary text.
    pub dim: Colour,
    /// The accent the shell uses for focus.
    pub accent: Colour,
    /// The header's stale warning, and a danger or a hidden part on a card.
    pub stale: Colour,
    /// An error.
    pub error: Colour,
    /// A run waiting for an answer.
    pub needs_you: Colour,
    /// A run in progress.
    pub working: Colour,
    /// A run that has not started.
    pub scheduled: Colour,
    /// A run that finished.
    pub done: Colour,
    /// A run that was stopped.
    pub stopped: Colour,
    /// A run that repeats on a schedule.
    pub recurring: Colour,
    /// A state word this build does not know.
    pub unknown: Colour,
    /// Code a reply quotes inline.
    pub code: Colour,
    /// A word a highlighted language reserves.
    pub keyword: Colour,
    /// A quoted literal in highlighted code.
    pub literal: Colour,
    /// A line a highlighted diff adds.
    pub added: Colour,
    /// The grey of a rule that frames the screen and parts its panes.
    pub rule: Colour,
    /// The faint grey of a dashed rule inside a prompt, which sets the asked text apart from the
    /// replies without the weight of a full rule.
    pub dash: Colour,
    /// The grey band behind the operator's own turn, which the 16-colour tier leaves to the
    /// terminal's own background, so no band shows there.
    pub band: Colour,
    /// The quietest text that still reads: times, meta and the words beside a key.
    pub faint: Colour,
    /// The dot in front of a failed run.
    pub failed_dot: Colour,
    /// The faint fill behind inline code, none at the 16-colour tier.
    pub hover: Colour,
    /// The band behind the question chip, none at the 16-colour tier, where the chip's word and
    /// weight carry it alone.
    pub question_band: Colour,
    /// The surface a decision card draws on, none at the 16-colour tier.
    pub card_surface: Colour,
    /// The surface an error outcome block draws on, none at the 16-colour tier.
    pub error_surface: Colour,
    /// The fill behind a button at rest, none at the 16-colour tier, where brackets hold it.
    pub button: Colour,
    /// The fill behind the chosen button and the one under the pointer, none at the 16-colour
    /// tier.
    pub button_lit: Colour,
    /// A bot's thinking.
    pub thought: Colour,
    /// What a tool printed, on the ground of its box.
    pub box_text: Colour,
    /// A failure and a removed line, on the ground of a box.
    pub box_error: Colour,
    /// The ground of a tool that runs, none at the 16-colour tier.
    pub box_running: Colour,
    /// The ground of a tool that worked, none at the 16-colour tier.
    pub box_done: Colour,
    /// The ground of a tool that did not, none at the 16-colour tier.
    pub box_failed: Colour,
    /// The ground of a line a diff adds, none at the 16-colour tier.
    pub add_row: Colour,
    /// The ground of the number column of a line a diff adds, none at the 16-colour tier.
    pub add_gutter: Colour,
    /// The ground of a word an added line changed, none at the 16-colour tier.
    pub add_word: Colour,
    /// The ground of a line a diff removes, none at the 16-colour tier.
    pub del_row: Colour,
    /// The ground of the number column of a line a diff removes, none at the 16-colour tier.
    pub del_gutter: Colour,
    /// The ground of a word a removed line changed, none at the 16-colour tier.
    pub del_word: Colour,
}

/// A plane a part draws on, from the frame's chrome to a raised panel.
///
/// A part names the plane rather than a colour, so the sheet decides what each plane draws. The
/// page lifts no plane but the picked row's band, so only the selection draws a fill.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Surface {
    /// The frame around the work: its rules and its dividers.
    Chrome,
    /// A panel or a prompt that sits above the page.
    Raised,
    /// A row or a run of cells the operator picked out.
    Selection,
    /// A question put to the operator, drawn through the chrome pair.
    Ask,
}

/// The colours one surface draws in: its fill and the inks that read on it.
///
/// A fill changes what every ink over it can hold, so the inks travel with the fill instead of
/// standing in the palette. A reader then meets a set chosen against the plane it sits on.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Pair {
    /// The colour behind the surface.
    pub fill: Colour,
    /// Ordinary text on the surface.
    pub text: Colour,
    /// Secondary text on the surface.
    pub muted: Colour,
    /// A question put to the operator on the surface.
    pub question: Colour,
    /// A run in progress on the surface.
    pub working: Colour,
    /// A run that failed on the surface.
    pub failed: Colour,
}

/// The pair each of the three fills draws in, so a plane is read as a set and never a colour at a
/// time.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct PairSet {
    /// The frame's chrome.
    pub chrome: Pair,
    /// A panel or a prompt above the page.
    pub raised: Pair,
    /// A row or a run of cells the operator picked out.
    pub selection: Pair,
}

/// What part of the screen is drawn in: an ink, a background and the weights it adds.
///
/// A role with no ink patches the colours of what it lies on, which is how a selected row keeps
/// the ink of the row beneath it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Role {
    /// The ink the part draws in, or none when it only patches what it lies on.
    pub ink: Option<Ink>,
    /// The ink behind the part, or none to keep the background it lies on.
    pub on: Option<Ink>,
    /// The weights added at every tier.
    pub weights: Modifier,
    /// The weights added at the 16-colour tier, where a colour alone cannot carry a meaning.
    pub weights16: Modifier,
}

/// One role per part of the screen, so a component names a part and the sheet decides its look.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Roles {
    /// The product name at the top of the frame.
    pub app_title: Role,
    /// The header's flag for a failed run.
    pub flag_failed: Role,
    /// The header's warning that the readings are stale.
    pub flag_stale: Role,
    /// The words on a bot that asks no questions, on the bots panel and the bot page.
    pub flag_bypass: Role,
    /// The thin rounded rule around a pane that does not hold the keys.
    pub pane_rule: Role,
    /// The rule around the pane that holds the keys.
    pub pane_rule_focus: Role,
    /// The title of the pane that holds the keys, drawn on its rule.
    pub pane_title_focus: Role,
    /// A key on the status bar, ahead of its quiet label.
    pub footer_key: Role,
    /// The mode chip the footer opens with, on the band the operator's own turns stand on.
    pub footer_mode: Role,
    /// The mode chip while a question card holds the keys, on the question band.
    pub footer_mode_review: Role,
    /// The mode chip where no band can draw, which takes reverse video instead.
    pub footer_mode_flat: Role,
    /// The footer's primary key, the first key the mode draws, in bold primary ink.
    pub footer_key_primary: Role,
    /// Regular weight keeps the other keys distinct from the first action.
    pub footer_key_plain: Role,
    /// Secondary ink keeps labels quieter than their keys.
    pub footer_key_secondary: Role,
    /// The title of a pane.
    pub pane_title: Role,
    /// The column between two panes.
    pub divider: Role,
    /// A heading over a group of rows.
    pub group_heading: Role,
    /// The name of a day on the page, in bold secondary ink.
    pub day_heading: Role,
    /// A row of a list.
    pub row: Role,
    /// A row's age and the muted second lines under it.
    pub row_meta: Role,
    /// The initial tile a bot is named by, one letter on its band.
    pub tile: Role,
    /// The row the cursor is on, which patches the row it lies over.
    pub row_selected: Role,
    /// The selected row on its band: the selected weight, drawn through the selection surface, which
    /// carries the band's fill, so the parts that use the selected weight as plain bold stay
    /// unbanded.
    pub row_band: Role,
    /// The cells an in-app text selection covers, which patches the cells it lies over.
    pub selection: Role,
    /// A line of a detail column.
    pub detail: Role,
    /// The mark for a run waiting for an answer.
    pub mark_needs_you: Role,
    /// The mark for a run in progress.
    pub mark_working: Role,
    /// The mark for a run that has not started.
    pub mark_scheduled: Role,
    /// The mark for a run that finished.
    pub mark_done: Role,
    /// The mark for a run that was stopped.
    pub mark_stopped: Role,
    /// The mark for a run that failed.
    pub mark_failed: Role,
    /// The mark for a run that repeats on a schedule.
    pub mark_recurring: Role,
    /// The mark for a state word this build does not know.
    pub mark_unknown: Role,
    /// The words of a turn of the transcript.
    pub turn_text: Role,
    /// The speaker a turn's head names, in bold primary ink.
    pub turn_head: Role,
    /// The reason a chat send failed, on its row above the input.
    pub turn_failed: Role,
    /// The rounded frame around the chat input.
    pub composer_frame: Role,
    /// The bar in front of each line the operator wrote.
    pub turn_bar: Role,
    /// The line the operator types on.
    pub composer: Role,
    /// The rule above the composer while it rests.
    pub composer_rule: Role,
    /// The rule above the composer while a key is in it.
    pub composer_rule_typing: Role,
    /// A hint under a list or a prompt.
    pub hint: Role,
    /// A note beside the shell.
    pub note: Role,
    /// The status line.
    pub status: Role,
    /// The status line when the last reading failed.
    pub status_failed: Role,
    /// The footer key line.
    pub footer: Role,
    /// A panel's body.
    pub panel: Role,
    /// The rule a docked panel draws across its top, which sets it apart from the pane above.
    pub panel_rule: Role,
    /// A reply's bold run.
    pub md_bold: Role,
    /// A reply's italic run.
    pub md_italic: Role,
    /// A reply's inline code run.
    pub md_code: Role,
    /// A reply's heading line.
    pub md_heading: Role,
    /// The mark that opens an item of a reply's list.
    pub md_bullet: Role,
    /// A line of a fenced block in a reply.
    pub md_block: Role,
    /// A reserved word in a highlighted block.
    pub code_keyword: Role,
    /// A quoted literal in a highlighted block.
    pub code_string: Role,
    /// A comment in a highlighted block.
    pub code_comment: Role,
    /// A number in a highlighted block.
    pub code_number: Role,
    /// A line a highlighted diff adds.
    pub code_added: Role,
    /// A line a highlighted diff removes.
    pub code_removed: Role,
    /// The ink the words of the row the cursor is on take over their own weight, where no band
    /// marks the row: nothing on a sheet that bands it.
    pub row_picked: Role,
    /// The band behind the operator's own turn, drawn only where its ink holds a background.
    pub turn_band: Role,
    /// The dashed rules a prompt draws above and below the text it asks about.
    pub panel_dash: Role,
    /// A bot's thinking.
    pub thought: Role,
    /// What a tool printed, on the ground of its box.
    pub box_text: Role,
    /// A failure and a removed line, on the ground of a box.
    pub box_error: Role,
    /// The ground of a tool that runs.
    pub box_running: Role,
    /// The ground of a tool that worked.
    pub box_done: Role,
    /// The ground of a tool that failed, was refused or never ended.
    pub box_failed: Role,
    /// A word an edit changed inside its line.
    pub word_changed: Role,
    /// The ground of a line a diff adds.
    pub add_row: Role,
    /// The ground of the number column of a line a diff adds, quieter than the row.
    pub add_gutter: Role,
    /// The ground of a word an added line changed, stronger than the row.
    pub add_word: Role,
    /// The ground of a line a diff removes.
    pub del_row: Role,
    /// The ground of the number column of a line a diff removes, quieter than the row.
    pub del_gutter: Role,
    /// The ground of a word a removed line changed, stronger than the row.
    pub del_word: Role,
}

/// A glyph, the stand-in an ASCII terminal draws in its place and the Nerd Font icon a terminal
/// told it has the font draws instead of the glyph.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Glyph {
    /// The glyph a Unicode terminal draws.
    pub glyph: &'static str,
    /// The ASCII stand-in a terminal draws where it cannot take the glyph.
    pub stand_in: &'static str,
    /// The Nerd Font icon drawn in the glyph's place under `--nerd-font`, absent for a glyph that
    /// has none. The font is never detected, so the icon is drawn only when the screen is told.
    pub icon: Option<&'static str>,
}

/// One glyph per mark, rule and bracket the screen draws.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Glyphs {
    /// A run waiting for an answer.
    pub needs_you: Glyph,
    /// A run in progress.
    pub working: Glyph,
    /// A run that has not started.
    pub scheduled: Glyph,
    /// A run that finished.
    pub done: Glyph,
    /// A run that was stopped.
    pub stopped: Glyph,
    /// A run that failed.
    pub failed: Glyph,
    /// A run that repeats on a schedule.
    pub recurring: Glyph,
    /// A state word this build does not know.
    pub unknown: Glyph,
    /// The mark in front of the focused row.
    pub focus_mark: Glyph,
    /// The prompt in front of the composer.
    pub composer_prompt: Glyph,
    /// The mark that opens a bot's reply.
    pub reply: Glyph,
    /// A horizontal rule.
    pub rule: Glyph,
    /// The column between two panes.
    pub divider: Glyph,
    /// The dot between two pieces of one line.
    pub separator: Glyph,
    /// The mark that hangs a detail under the line it belongs to.
    pub nested: Glyph,
    /// An arrow pointing at a result.
    pub arrow_to: Glyph,
    /// An arrow pointing up.
    pub arrow_up: Glyph,
    /// An arrow pointing down.
    pub arrow_down: Glyph,
    /// The mark that stands for text cut short, which `clip` measures.
    pub ellipsis: Glyph,
    /// The mark that opens an item of a reply's list.
    pub list_bullet: Glyph,
    /// The bar a block quote's lines start with in a reply.
    pub quote_bar: Glyph,
    /// The mark after a bot that never ran, in the bots column.
    pub idle: Glyph,
    /// The mark before a folded group's heading.
    pub fold_closed: Glyph,
    /// The mark before a folded group's heading while the group is open.
    pub fold_open: Glyph,
    /// The dashed rule a prompt draws above and below the text it asks about.
    pub dash: Glyph,
}

/// The frames a moving mark steps through, with the ASCII frames drawn in their place.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Frames {
    /// The frames a Unicode terminal draws, in order.
    pub frames: &'static [&'static str],
    /// The ASCII frames a terminal draws where it cannot take the glyphs, in order.
    pub stand_ins: &'static [&'static str],
}

/// The border a panel draws.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum BorderKind {
    /// One unbroken line on each side.
    Plain,
}

/// The border every panel draws.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Borders {
    /// The border of the panels the shell draws.
    pub panel: BorderKind,
}

/// The column widths the drawing code reads.
///
/// Sizes the key logic also reads stay in `metrics`, because a width the keys measure with has to
/// move with the key that reads it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Spacing {
    /// The columns a chat detail's label takes.
    pub chat_detail_label: usize,
    /// The columns a palette entry's name takes.
    pub palette_name: usize,
}

/// Every value the screen draws with, one entry per line.
///
/// The structs inside are closed lists, so a role, a glyph or a width that the sheet does not
/// name does not compile.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Sheet {
    /// The named colours every role draws in.
    pub colors: Inks,
    /// The ink and weights of every part that draws.
    pub roles: Roles,
    /// The marks, rules and brackets, each with its ASCII stand-in.
    pub glyphs: Glyphs,
    /// The frames the working mark steps through while a chat send is out.
    pub spinner: Frames,
    /// The star frames the working line steps through while a run works. The star shapes stand
    /// for that line only; every other working mark keeps the spinner above.
    pub star: Frames,
    /// The border each panel draws.
    pub borders: Borders,
    /// The column widths the drawing code reads.
    pub spacing: Spacing,
    /// The pair each surface draws in.
    pub surfaces: PairSet,
}

/// The theme the screen draws in, picked by `--theme`.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum ThemeName {
    /// The dark sheet, the default an old launch line still names.
    #[default]
    System,
    /// The dark sheet.
    Dark,
    /// No colour at all, so every glyph and word carries its meaning alone.
    Mono,
}

impl ThemeName {
    /// The theme a `--theme` value names, or None for a value no theme answers to.
    pub fn parse(value: &str) -> Option<ThemeName> {
        match value {
            "system" => Some(ThemeName::System),
            "dark" => Some(ThemeName::Dark),
            "mono" => Some(ThemeName::Mono),
            _ => None,
        }
    }
}

/// The colour tier a terminal can take.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Tier {
    /// The 16 terminal words.
    #[default]
    C16,
    /// The 256-colour table.
    C256,
    /// 24-bit colour.
    Rgb,
}

/// What one frame draws with: a sheet, a tier and the two drawing flags.
///
/// A component takes a look and never a value, so every colour, glyph and width it draws comes
/// from the sheet.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Look {
    /// The sheet every value comes from.
    sheet: &'static Sheet,
    /// The colour tier the terminal takes.
    tier: Tier,
    /// Draw without colour.
    mono: bool,
    /// Draw with the ASCII stand-ins.
    ascii: bool,
    /// The surface this look is scoped to, or none for the page itself.
    surface: Option<Surface>,
    /// Whether the selection draws no band, as when a panel holds the keys and the list's mark is
    /// hidden.
    held: bool,
    /// Whether the terminal is known to read an OSC 8 hyperlink pair, which a mono or an ASCII
    /// frame never writes.
    links: bool,
    /// Whether the working mark stands still, so the spinner returns the working glyph.
    still: bool,
    /// Whether the terminal was told it has a Nerd Font, so a glyph with an icon draws the icon.
    nerd_font: bool,
    /// Whether the frame is tall enough to give each pane a title row of its own.
    titled: bool,
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// A colour whose three tiers are the same terminal word.
const fn word(color: Color) -> Colour {
    Colour {
        c16: color,
        c256: color,
        rgb: color,
    }
}

/// A colour from the 256-colour table, drawn at that index at every tier.
pub const fn idx(n: u8) -> Colour {
    word(Color::Indexed(n))
}

/// A colour from `#rrggbb`, read at compile time so a bad hex fails the build at its line.
///
/// # Panics
///
/// Panics when the text is not a `#` and six hex digits.
pub const fn hex(text: &str) -> Colour {
    let bytes = text.as_bytes();
    if bytes.len() != 7 || bytes[0] != b'#' {
        panic!("a colour is #RRGGBB, with hex digits only");
    }
    let mut channels = [0u8; 3];
    let mut at = 0;
    while at < 3 {
        let high = hex_digit(bytes[1 + at * 2]);
        let low = hex_digit(bytes[2 + at * 2]);
        channels[at] = (high << 4) | low;
        at += 1;
    }
    word(Color::Rgb(channels[0], channels[1], channels[2]))
}

/// One hex digit's value, refusing anything a colour may not hold.
const fn hex_digit(byte: u8) -> u8 {
    match byte {
        b'0'..=b'9' => byte - b'0',
        b'a'..=b'f' => byte - b'a' + 10,
        b'A'..=b'F' => byte - b'A' + 10,
        _ => panic!("a colour is #RRGGBB, with hex digits only"),
    }
}

/// A colour with each tier taken from its argument, for a value that draws differently per tier.
pub const fn tiers(c16: Colour, c256: Colour, rgb: Colour) -> Colour {
    Colour {
        c16: c16.c16,
        c256: c256.c256,
        rgb: rgb.rgb,
    }
}

/// One surface's fill and its five inks, in the order the pair holds them.
pub const fn pair(
    fill: Colour,
    text: Colour,
    muted: Colour,
    question: Colour,
    working: Colour,
    failed: Colour,
) -> Pair {
    Pair {
        fill,
        text,
        muted,
        question,
        working,
        failed,
    }
}

/// A role drawn in one ink, with no weights and no background.
pub const fn role(ink: Ink) -> Role {
    Role {
        ink: Some(ink),
        on: None,
        weights: Modifier::empty(),
        weights16: Modifier::empty(),
    }
}

/// The run detail sheet's diagnosis headline for a failed run: the failure ink bold on the error
/// surface, so the outcome reads as the page's own trouble.
pub const DIAGNOSIS_FAILED: Role = role(Ink::Error).on(Ink::ErrorSurface).bold();

/// The run detail sheet's diagnosis headline for a clean run: the done ink bold.
pub const DIAGNOSIS_DONE: Role = role(Ink::Done).bold();

/// The reason beside a failed diagnosis headline, in the primary ink on the error surface.
pub const DIAGNOSIS_REASON: Role = role(Ink::Text).on(Ink::ErrorSurface);

/// The consequence under a failed diagnosis, in the secondary ink on the error surface.
pub const DIAGNOSIS_CONSEQUENCE: Role = role(Ink::Dim).on(Ink::ErrorSurface);

/// The rows of a command a permission would delete with: the error ink bold, so the action a yes
/// would run reads as the page's own trouble, on the ground the rows stand on.
pub const COMMAND_DELETE: Role = role(Ink::Error).bold();

/// A role with no ink of its own, which patches the colours of what it lies on.
pub const fn on_top() -> Role {
    Role {
        ink: None,
        on: None,
        weights: Modifier::empty(),
        weights16: Modifier::empty(),
    }
}

/// What a button lays over its words: a fill where the look has one, a line under the words where
/// it has none and the pointer is on them, and reverse video while the mouse button is down.
pub const fn button(fill: Option<Ink>, underlined: bool, pressed: bool) -> Role {
    let mut role = on_top();
    role.on = fill;
    if underlined {
        role = role.underlined();
    }
    if pressed {
        role = role.reversed();
    }
    role
}

/// A glyph and the ASCII stand-in that draws where a terminal cannot take the glyph.
pub const fn glyph(glyph: &'static str, stand_in: &'static str) -> Glyph {
    Glyph {
        glyph,
        stand_in,
        icon: None,
    }
}

/// A mark that exists only as a Nerd Font icon: no glyph and no stand-in, so a terminal that was
/// not told it has the font, and every ASCII frame, draw nothing in its place.
pub const fn icon(icon: &'static str) -> Glyph {
    Glyph {
        glyph: "",
        stand_in: "",
        icon: Some(icon),
    }
}

impl Inks {
    /// The colour for an ink, so a caller can reach every ink without naming each field.
    pub const fn get(&self, ink: Ink) -> Colour {
        match ink {
            Ink::Text => self.text,
            Ink::Dim => self.dim,
            Ink::Accent => self.accent,
            Ink::Stale => self.stale,
            Ink::Error => self.error,
            Ink::NeedsYou => self.needs_you,
            Ink::Working => self.working,
            Ink::Scheduled => self.scheduled,
            Ink::Done => self.done,
            Ink::Stopped => self.stopped,
            Ink::Recurring => self.recurring,
            Ink::Unknown => self.unknown,
            Ink::Code => self.code,
            Ink::Keyword => self.keyword,
            Ink::Literal => self.literal,
            Ink::Added => self.added,
            Ink::Rule => self.rule,
            Ink::Dash => self.dash,
            Ink::Band => self.band,
            Ink::Faint => self.faint,
            Ink::FailedDot => self.failed_dot,
            Ink::Hover => self.hover,
            Ink::QuestionBand => self.question_band,
            Ink::CardSurface => self.card_surface,
            Ink::ErrorSurface => self.error_surface,
            Ink::Button => self.button,
            Ink::ButtonLit => self.button_lit,
            Ink::Thought => self.thought,
            Ink::BoxText => self.box_text,
            Ink::BoxError => self.box_error,
            Ink::BoxRunning => self.box_running,
            Ink::BoxDone => self.box_done,
            Ink::BoxFailed => self.box_failed,
            Ink::AddRow => self.add_row,
            Ink::AddGutter => self.add_gutter,
            Ink::AddWord => self.add_word,
            Ink::DelRow => self.del_row,
            Ink::DelGutter => self.del_gutter,
            Ink::DelWord => self.del_word,
        }
    }
}

impl Tier {
    /// The value this tier takes out of a colour.
    const fn of(self, colour: Colour) -> Color {
        match self {
            Tier::C16 => colour.c16,
            Tier::C256 => colour.c256,
            Tier::Rgb => colour.rgb,
        }
    }
}

impl Role {
    /// This role with one more weight at every tier.
    const fn weigh(self, weight: Modifier) -> Role {
        Role {
            ink: self.ink,
            on: self.on,
            weights: self.weights.union(weight),
            weights16: self.weights16,
        }
    }

    /// This role with one more weight at the 16-colour tier only.
    const fn narrow(self, weight: Modifier) -> Role {
        Role {
            ink: self.ink,
            on: self.on,
            weights: self.weights,
            weights16: self.weights16.union(weight),
        }
    }

    /// Adds bold at every tier.
    pub const fn bold(self) -> Role {
        self.weigh(Modifier::BOLD)
    }

    /// Adds dim at every tier.
    pub const fn dim(self) -> Role {
        self.weigh(Modifier::DIM)
    }

    /// Adds italic at every tier.
    pub const fn italic(self) -> Role {
        self.weigh(Modifier::ITALIC)
    }

    /// Adds an underline at every tier.
    pub const fn underlined(self) -> Role {
        self.weigh(Modifier::UNDERLINED)
    }

    /// Adds reverse video at every tier.
    pub const fn reversed(self) -> Role {
        self.weigh(Modifier::REVERSED)
    }

    /// Adds bold at the 16-colour tier only, where a colour alone cannot carry the meaning.
    pub const fn bold16(self) -> Role {
        self.narrow(Modifier::BOLD)
    }

    /// Adds dim at the 16-colour tier only.
    pub const fn dim16(self) -> Role {
        self.narrow(Modifier::DIM)
    }

    /// Adds italic at the 16-colour tier only.
    pub const fn italic16(self) -> Role {
        self.narrow(Modifier::ITALIC)
    }

    /// Adds an underline at the 16-colour tier only.
    pub const fn underlined16(self) -> Role {
        self.narrow(Modifier::UNDERLINED)
    }

    /// Adds reverse video at the 16-colour tier only.
    pub const fn reversed16(self) -> Role {
        self.narrow(Modifier::REVERSED)
    }

    /// Draws the role on one background ink.
    pub const fn on(self, ink: Ink) -> Role {
        Role {
            ink: self.ink,
            on: Some(ink),
            weights: self.weights,
            weights16: self.weights16,
        }
    }
}

impl Look {
    /// A look over one sheet, at one tier, with the two drawing flags.
    pub const fn new(sheet: &'static Sheet, tier: Tier, mono: bool, ascii: bool) -> Look {
        Look {
            sheet,
            tier,
            mono,
            ascii,
            surface: None,
            held: false,
            links: false,
            still: false,
            nerd_font: false,
            titled: false,
        }
    }

    /// This look scoped to one surface, so the parts drawn under it take that plane's colours.
    ///
    /// A later `on` replaces the earlier one, because a part drawn inside a panel is drawn on the
    /// innermost plane, and the plane around it is only what the part lies over.
    pub const fn on(self, surface: Surface) -> Look {
        Look {
            sheet: self.sheet,
            tier: self.tier,
            mono: self.mono,
            ascii: self.ascii,
            surface: Some(surface),
            held: self.held,
            links: self.links,
            still: self.still,
            nerd_font: self.nerd_font,
            titled: self.titled,
        }
    }

    /// The look an open ask draws with: the ask surface where this look stands on the page or on a
    /// raised sheet, so the ask reads as the one filled block of a detail pane, and this look
    /// unchanged on any other plane.
    pub const fn asking(self) -> Look {
        match self.surface {
            None | Some(Surface::Raised) => self.on(Surface::Ask),
            _ => self,
        }
    }

    /// The look a list behind an open panel draws with, where the selection surface draws no band
    /// and no reverse video stands in for one, so the selected row keeps its weight and its page
    /// inks and no fill marks it.
    pub const fn held(self) -> Look {
        Look {
            sheet: self.sheet,
            tier: self.tier,
            mono: self.mono,
            ascii: self.ascii,
            surface: self.surface,
            held: true,
            links: self.links,
            still: self.still,
            nerd_font: self.nerd_font,
            titled: self.titled,
        }
    }

    /// This look with the working mark held still when `on`, so the spinner returns the working
    /// glyph rather than a frame.
    pub const fn stilled(self, on: bool) -> Look {
        Look { still: on, ..self }
    }

    /// This look with the Nerd Font icons drawn when `on`, so a glyph that carries an icon draws
    /// the icon in its place. An ASCII frame still draws the stand-in.
    pub const fn with_nerd_font(self, on: bool) -> Look {
        Look {
            nerd_font: on,
            ..self
        }
    }

    /// This look on a frame that gives each pane a title row of its own when `on`.
    pub const fn titled(self, on: bool) -> Look {
        Look { titled: on, ..self }
    }

    /// Whether each pane's title stands on a row of its own under the frame's rule rather than on
    /// the rule itself.
    pub fn titles_rows(&self) -> bool {
        self.titled
    }

    /// This look with the terminal's link support set to `on`.
    ///
    /// The bit records only what the environment learned about the terminal, so `links` still
    /// answers false under a mono or an ASCII frame, where a link is never written.
    pub const fn linked(self, on: bool) -> Look {
        Look {
            sheet: self.sheet,
            tier: self.tier,
            mono: self.mono,
            ascii: self.ascii,
            surface: self.surface,
            held: self.held,
            links: on,
            still: self.still,
            nerd_font: self.nerd_font,
            titled: self.titled,
        }
    }

    /// Whether this look may wrap a web link in an OSC 8 hyperlink pair.
    ///
    /// A mono frame draws every meaning in its words and glyphs alone, and an ASCII frame keeps
    /// every byte below 0x80, so neither one writes a link.
    pub fn links(&self) -> bool {
        self.links && !self.mono && !self.ascii
    }

    /// Whether the look paints the band under the picked row: a tier that holds a background, with
    /// neither colour nor glyphs dropped.
    fn bands_selection(&self) -> bool {
        !self.mono && !self.ascii && self.tier != Tier::C16
    }

    /// Whether the picked row draws in reverse video, because the look holds no band to put
    /// behind it: the 16-colour tier and mono.
    pub fn reverses_selection(&self) -> bool {
        self.mono || self.tier == Tier::C16
    }

    /// The mark in front of the picked row. A look whose band or reverse video marks the row
    /// draws a blank in its place, so the row itself says which one is picked; only an ASCII
    /// frame with colours but no band keeps the mark, because nothing else would say it there.
    pub fn focus_mark(&self) -> &'static str {
        if self.bands_selection() || self.reverses_selection() {
            return " ";
        }
        self.glyph(|glyphs| glyphs.focus_mark)
    }

    /// The colour behind a surface, or none where the surfaces draw nothing.
    ///
    /// The page lifts no plane but the picked row's band, which it draws in its own fixed grey
    /// wherever the tier holds a background, so the row reads as picked by the band and the weight
    /// of its name and never by a colour.
    pub fn fill(&self, surface: Surface) -> Option<Color> {
        // A held look draws a list behind an open panel, where the focus mark is hidden, so the
        // band under it goes too and the row keeps its selected weight alone.
        if self.held && surface == Surface::Selection {
            return None;
        }
        (surface == Surface::Selection && self.bands_selection())
            .then(|| self.tier.of(self.sheet.surfaces.selection.fill))
    }

    /// Whether a line stands on a surface's fill: its own style carries it, as a line styled whole
    /// does, or one of its spans does. Where the surface draws no fill no line stands on it.
    pub fn stands_on(&self, line: &ratatui::text::Line<'_>, surface: Surface) -> bool {
        let Some(fill) = self.fill(surface) else {
            return false;
        };
        line.style.bg == Some(fill) || line.spans.iter().any(|span| span.style.bg == Some(fill))
    }

    /// The style a surface's whole rectangle is painted with: its fill, or none where the surfaces
    /// draw nothing. A part paints the blanks between its runs with it, so no component names a
    /// colour of its own.
    pub fn surface_style(&self, surface: Surface) -> Style {
        match self.fill(surface) {
            Some(fill) => Style::new().bg(fill),
            None => Style::new(),
        }
    }

    /// The fill alone of a banded role, for a part that paints a band's whole rectangle under rows
    /// that bring their own inks. Empty where the tier draws no band, so nothing is filled there.
    pub fn band_fill_style(&self, pick: impl Fn(&Roles) -> Role) -> Style {
        match self.role(pick).bg {
            Some(fill) => Style::new().bg(fill),
            None => Style::new(),
        }
    }

    /// The style that gives cells the terminal's own ground back, for a part drawn over a band it
    /// must not sit on, such as a box's border on a banded row.
    pub fn ground_style(&self) -> Style {
        Style::new().bg(Color::Reset)
    }

    /// Keep terminal reverse video in mono and supply both colours on colour terminals.
    pub(crate) fn open_tab(&self) -> Style {
        let style = self.role(|roles| roles.pane_title_focus.reversed());
        if self.mono {
            style
        } else {
            style.bg(self.tier.of(super::sheet::TAB_INK))
        }
    }

    /// The cell that says a row is picked where the row keeps the ground of its state.
    pub(crate) fn picked_cell(&self) -> Style {
        self.role(|roles| roles.turn_head.reversed())
    }

    /// The style for one role.
    ///
    /// The picker names the field, `|roles| roles.row`, so no lookup by string exists and a
    /// role the sheet does not hold does not compile.
    pub fn role(&self, pick: impl Fn(&Roles) -> Role) -> Style {
        let role = pick(&self.sheet.roles);
        let mut style = Style::new();
        if let Some(ink) = role.ink {
            style = style.fg(self.tier.of(self.sheet.colors.get(ink)));
        }
        if let Some(ink) = role.on {
            style = style.bg(self.tier.of(self.sheet.colors.get(ink)));
        }
        style = style.add_modifier(role.weights);
        if self.tier == Tier::C16 {
            style = style.add_modifier(role.weights16);
        }
        // A role that names its own background patches the cells it lies over, so the surface
        // reaches only a part drawn straight on it and a selected row keeps the ink beneath it.
        if let Some(surface) = self.surface.filter(|_| role.on.is_none()) {
            // The page's inks each clear its one band as they stand, so a state keeps its own hue
            // on the picked row.
            if let Some(fill) = self.fill(surface) {
                style = style.bg(fill);
            }
        }
        if self.mono {
            // Mono drops every colour after the sheet is resolved, so no value can put one back,
            // and it keeps both weight sets, so a meaning colour carried still shows.
            style = Style::new()
                .add_modifier(role.weights)
                .add_modifier(role.weights16);
        }
        // A list behind an open panel loses its reverse video along with its band, because the
        // reverse is the band's stand-in where no band can draw, and only the panel's own list
        // says where the keys act.
        if self.held
            && role.weights16.contains(Modifier::REVERSED)
            && !role.weights.contains(Modifier::REVERSED)
        {
            style = style.remove_modifier(Modifier::REVERSED);
        }
        style
    }

    /// Whether a role draws a background at this look's tier.
    ///
    /// A part that needs a background to read, such as the initial tile, draws a bracketed
    /// stand-in where the tier has none, because mono drops every background and a tier can leave
    /// a band to the terminal's own.
    pub fn filled(&self, pick: impl Fn(&Roles) -> Role) -> bool {
        let role = pick(&self.sheet.roles);
        !self.mono
            && role
                .on
                .is_some_and(|ink| self.tier.of(self.sheet.colors.get(ink)) != Color::Reset)
    }

    /// Whether the band a role names draws at this look.
    ///
    /// A band is a background, so it shows only where the look keeps one: never under mono, never
    /// at the 16-colour tier whose pair falls back to the terminal's own background and never in
    /// an ASCII frame, where the mark in front of the turn carries it alone.
    pub fn banded(&self, pick: impl Fn(&Roles) -> Role) -> bool {
        !self.ascii && self.filled(pick)
    }

    /// The ground a role draws behind a whole block, absent where no band draws.
    pub fn ground(&self, pick: impl Fn(&Roles) -> Role) -> Option<Style> {
        self.banded(&pick).then(|| self.role(&pick))
    }

    /// The glyph for one sheet entry: its ASCII stand-in under `ascii`, its Nerd Font icon on a look
    /// told the font is there, and the glyph itself otherwise.
    pub fn glyph(&self, pick: impl Fn(&Glyphs) -> Glyph) -> &'static str {
        let glyph = pick(&self.sheet.glyphs);
        if self.ascii {
            glyph.stand_in
        } else if self.nerd_font {
            glyph.icon.unwrap_or(glyph.glyph)
        } else {
            glyph.glyph
        }
    }

    /// The spinner frame for an instant in milliseconds, one step per quarter second, wrapping.
    ///
    /// The frame is read from the instant rather than counted, so the same instant always draws
    /// the same frame and a test can name it.
    pub fn spinner(&self, at_ms: i64) -> &'static str {
        if self.still {
            return self.glyph(|glyphs| glyphs.working);
        }
        let frames = if self.ascii {
            self.sheet.spinner.stand_ins
        } else {
            self.sheet.spinner.frames
        };
        let step = at_ms
            .div_euclid(SPINNER_STEP_MS)
            .rem_euclid(frames.len() as i64) as usize;
        frames[step]
    }

    /// The star frame of the working line for an instant in milliseconds, one step per quarter
    /// second, wrapping. A look that holds the mark still draws the first frame, so the line
    /// keeps its star rather than the working glyph.
    pub fn star_spinner(&self, at_ms: i64) -> &'static str {
        let frames = if self.ascii {
            self.sheet.star.stand_ins
        } else {
            self.sheet.star.frames
        };
        if self.still {
            return frames[0];
        }
        let step = at_ms
            .div_euclid(SPINNER_STEP_MS)
            .rem_euclid(frames.len() as i64) as usize;
        frames[step]
    }

    /// The column widths the drawing code reads.
    pub fn spacing(&self) -> &'static Spacing {
        &self.sheet.spacing
    }

    /// The bordered box a panel draws its rows inside.
    ///
    /// The match names every border kind the sheet holds, so a new kind cannot reach a panel
    /// without a shape of its own. The padding is the one the palette measures its inner rows
    /// with, so the box and the arithmetic that stands in for it cannot drift apart.
    pub fn panel_box(&self) -> Block<'static> {
        match self.sheet.borders.panel {
            BorderKind::Plain => Block::bordered().padding(Padding::horizontal(PANEL_PADDING)),
        }
    }
}

// ───────────────────────────────────────────────────────────────────
// 5. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    use crate::style::sheet::SHEET;

    /// Every ink, so a sweep can try each one without naming a role.
    const INKS: [Ink; 19] = [
        Ink::Text,
        Ink::Dim,
        Ink::Accent,
        Ink::Stale,
        Ink::Error,
        Ink::NeedsYou,
        Ink::Working,
        Ink::Scheduled,
        Ink::Done,
        Ink::Stopped,
        Ink::Recurring,
        Ink::Unknown,
        Ink::Code,
        Ink::Keyword,
        Ink::Literal,
        Ink::Added,
        Ink::Rule,
        Ink::Dash,
        Ink::Band,
    ];

    /// Every surface, so a sweep can try each one.
    const SURFACES: [Surface; 4] = [
        Surface::Chrome,
        Surface::Raised,
        Surface::Selection,
        Surface::Ask,
    ];

    /// A hex reads six digits of either case into one colour at all three tiers, so a palette line
    /// cannot depend on which tier the terminal takes.
    #[test]
    fn hex_reads_six_digits() {
        let grey = hex("#808080");
        assert_eq!(
            Tier::C16.of(grey),
            Color::Rgb(128, 128, 128),
            "the grey at the 16-colour tier"
        );
        assert_eq!(
            Tier::C256.of(grey),
            Color::Rgb(128, 128, 128),
            "the grey at the 256-colour tier"
        );
        assert_eq!(
            Tier::Rgb.of(grey),
            Color::Rgb(128, 128, 128),
            "the grey at the truecolor tier"
        );
        assert_eq!(
            Tier::Rgb.of(hex("#0A0b0C")),
            Color::Rgb(10, 11, 12),
            "upper and lower case digits read alike"
        );
    }

    /// A colour of the wrong length panics at the line that holds it, so a truncated value cannot
    /// reach a frame as a colour of its own.
    #[test]
    #[should_panic(expected = "a colour is #RRGGBB")]
    fn hex_refuses_a_short_value() {
        let _ = hex("#80808");
    }

    /// A digit outside the hex set panics at the line that holds it, so a typo cannot reach a frame
    /// as a colour of its own.
    #[test]
    #[should_panic(expected = "a colour is #RRGGBB")]
    fn hex_refuses_a_bad_digit() {
        let _ = hex("#80808g");
    }

    /// Each tier takes its own argument, so one value can draw as a terminal word, a table index
    /// or a channel triple, which is the whole reason the three arguments exist.
    #[test]
    fn tiers_reads_one_value_per_tier() {
        let colour = tiers(RED, idx(244), hex("#808080"));
        assert_eq!(
            Tier::C16.of(colour),
            Color::Red,
            "the 16-colour tier takes the terminal word"
        );
        assert_eq!(
            Tier::C256.of(colour),
            Color::Indexed(244),
            "the 256-colour tier takes the table index"
        );
        assert_eq!(
            Tier::Rgb.of(colour),
            Color::Rgb(128, 128, 128),
            "the truecolor tier takes the channel triple"
        );
    }

    /// A role resolves its colours at the look's own tier, so a sheet line that names three values
    /// draws the one each terminal can show and never the 16-colour word everywhere.
    #[test]
    fn role_resolves_each_tier() {
        let mut copy = SHEET;
        copy.colors.dim = tiers(RED, idx(244), hex("#808080"));
        let sheet: &'static Sheet = Box::leak(Box::new(copy));
        for (tier, want) in [
            (Tier::C16, Color::Red),
            (Tier::C256, Color::Indexed(244)),
            (Tier::Rgb, Color::Rgb(128, 128, 128)),
        ] {
            let look = Look::new(sheet, tier, false, false);
            assert_eq!(
                look.role(|_| role(Ink::Dim)).fg,
                Some(want),
                "the foreground at {tier:?}"
            );
            assert_eq!(
                look.role(|_| role(Ink::Text).on(Ink::Dim)).bg,
                Some(want),
                "the background at {tier:?}"
            );
        }
    }

    /// A weight the 16-colour tier holds alone carries a meaning its colour cannot, while the
    /// richer tiers leave it off so a weight and an ink never say the same thing twice.
    #[test]
    fn sixteen_colour_weights_hold_only_at_sixteen() {
        let dim = role(Ink::Dim).dim16();
        let sixteen = Look::new(&SHEET, Tier::C16, false, false).role(|_| dim);
        let table = Look::new(&SHEET, Tier::C256, false, false).role(|_| dim);
        let truecolor = Look::new(&SHEET, Tier::Rgb, false, false).role(|_| dim);
        assert!(
            sixteen.add_modifier.contains(Modifier::DIM),
            "the 16-colour tier drops the weight its colour cannot carry"
        );
        assert_eq!(
            table.fg,
            Some(SHEET.colors.dim.c256),
            "the dim ink does not reach the 256-colour tier"
        );
        assert!(
            !table.add_modifier.contains(Modifier::DIM),
            "the 256-colour tier takes a weight its colour already carries"
        );
        assert!(
            !truecolor.add_modifier.contains(Modifier::DIM),
            "the truecolor tier takes a weight its colour already carries"
        );
    }

    /// A background a role names reaches the style, so a part can patch the colours of what it
    /// lies on.
    #[test]
    fn on_sets_the_background() {
        let style =
            Look::new(&SHEET, Tier::C256, false, false).role(|_| role(Ink::Text).on(Ink::Dim));
        assert_eq!(
            style.bg,
            Some(SHEET.colors.dim.c256),
            "the dim ink drawn behind text"
        );
    }

    /// Mono drops both colours at every tier and keeps the 16-colour weights, so a meaning never
    /// rides on a colour that a mono terminal cannot draw.
    #[test]
    fn mono_drops_colour_at_every_tier() {
        for tier in [Tier::C16, Tier::C256, Tier::Rgb] {
            let style =
                Look::new(&SHEET, tier, true, false).role(|_| role(Ink::Dim).on(Ink::Text).dim16());
            assert_eq!(style.fg, None, "a foreground survives mono at {tier:?}");
            assert_eq!(style.bg, None, "a background survives mono at {tier:?}");
            assert!(
                style.add_modifier.contains(Modifier::DIM),
                "the 16-colour weight is lost under mono at {tier:?}"
            );
        }
    }

    /// The exact foreground and weights each designed role resolves to at every tier, so a palette
    /// line that drifts from the design, or a weight that reaches a tier it does not belong to,
    /// fails here rather than in a frame a reader has to eyeball.
    #[test]
    fn vr_01_theme_roles_hold_the_designed_values() {
        // Rule: the operator's pane divider, far under the text, the terminal's dark grey dimmed
        // where a colour cannot carry it.
        for (tier, fg, dim) in [
            (Tier::C16, Some(Color::DarkGray), true),
            (Tier::C256, Some(Color::Indexed(238)), false),
            (Tier::Rgb, Some(Color::Rgb(0x3f, 0x3f, 0x46)), false),
        ] {
            let style = Look::new(&SHEET, tier, false, false).role(|r| r.pane_rule);
            assert_eq!(style.fg, fg, "rule at {tier:?}");
            assert_eq!(style.add_modifier.contains(Modifier::DIM), dim);
            assert!(!style.add_modifier.contains(Modifier::BOLD));
        }
        let muted = Look::new(&SHEET, Tier::C256, true, false).role(|r| r.pane_rule);
        assert_eq!(muted.fg, None, "muted keeps a colour under mono");
        assert!(
            muted.add_modifier.contains(Modifier::DIM),
            "muted loses its dim under mono"
        );

        // Attention: Orca's pale yellow, bold at the 16-colour tier, where it takes the terminal's
        // yellow apart from a failure's red and the weight and the glyph carry it besides.
        for (tier, fg, bold) in [
            (Tier::C16, Some(Color::Yellow), true),
            (Tier::C256, Some(Color::Indexed(229)), false),
            (Tier::Rgb, Some(Color::Rgb(0xfe, 0xfd, 0xc2)), false),
        ] {
            let style = Look::new(&SHEET, tier, false, false).role(|r| r.mark_needs_you);
            assert_eq!(style.fg, fg, "attention at {tier:?}");
            assert_eq!(style.add_modifier.contains(Modifier::BOLD), bold);
            assert!(!style.add_modifier.contains(Modifier::DIM));
        }
        let attention = Look::new(&SHEET, Tier::C256, true, false).role(|r| r.mark_needs_you);
        assert_eq!(attention.fg, None, "attention keeps a colour under mono");
        assert!(
            attention.add_modifier.contains(Modifier::BOLD),
            "attention loses its bold under mono"
        );

        // Working: Orca's light blue at every tier and no weight, so a mono frame reads it by its
        // glyph alone.
        for (tier, fg) in [
            (Tier::C16, Some(Color::Blue)),
            (Tier::C256, Some(Color::Indexed(153))),
            (Tier::Rgb, Some(Color::Rgb(0xa5, 0xd5, 0xfe))),
        ] {
            let style = Look::new(&SHEET, tier, false, false).role(|r| r.mark_working);
            assert_eq!(style.fg, fg, "working at {tier:?}");
            assert!(!style.add_modifier.contains(Modifier::BOLD));
            assert!(!style.add_modifier.contains(Modifier::DIM));
        }
        let working = Look::new(&SHEET, Tier::C256, true, false).role(|r| r.mark_working);
        assert_eq!(working.fg, None, "working keeps a colour under mono");
        assert!(!working.add_modifier.contains(Modifier::BOLD));
        assert!(!working.add_modifier.contains(Modifier::DIM));

        // Done: green at every tier, so a finished run reads apart from a quiet one.
        for (tier, fg) in [
            (Tier::C16, Some(Color::Green)),
            (Tier::C256, Some(Color::Indexed(155))),
            (Tier::Rgb, Some(Color::Rgb(0xb4, 0xfa, 0x72))),
        ] {
            let style = Look::new(&SHEET, tier, false, false).role(|r| r.mark_done);
            assert_eq!(style.fg, fg, "done at {tier:?}");
            assert!(!style.add_modifier.contains(Modifier::DIM));
            assert!(!style.add_modifier.contains(Modifier::BOLD));
        }

        // Failed: the page's error red and no weight, so the glyph carries it without colour.
        for (tier, fg) in [
            (Tier::C16, Some(Color::Red)),
            (Tier::C256, Some(Color::Indexed(209))),
            (Tier::Rgb, Some(Color::Rgb(0xff, 0x82, 0x72))),
        ] {
            let style = Look::new(&SHEET, tier, false, false).role(|r| r.mark_failed);
            assert_eq!(style.fg, fg, "error at {tier:?}");
            assert!(!style.add_modifier.contains(Modifier::BOLD));
            assert!(!style.add_modifier.contains(Modifier::DIM));
        }

        // Text: the page's near white at the two rich tiers and the terminal's own foreground at
        // sixteen colours, and the brand takes it in bold, never a colour.
        for (tier, white) in [
            (Tier::C16, Color::Reset),
            (Tier::C256, Color::Indexed(255)),
            (Tier::Rgb, Color::Rgb(0xf0, 0xf0, 0xf0)),
        ] {
            let text = Look::new(&SHEET, tier, false, false).role(|r| r.row);
            assert_eq!(text.fg, Some(white), "text at {tier:?}");
            let brand = Look::new(&SHEET, tier, false, false).role(|r| r.app_title);
            assert_eq!(brand.fg, Some(white), "the brand at {tier:?}");
            assert!(
                brand.add_modifier.contains(Modifier::BOLD),
                "the brand loses its bold at {tier:?}"
            );
        }

        // Glyphs: the Unicode mark a reader sees, then the ASCII one that stands in for it.
        for (ascii, glyphs) in [
            (false, ["?", "◐", "◌", "⊘", "❯", "❯"]),
            (true, ["!", "*", "o", "-", ">", ">"]),
        ] {
            let look = Look::new(&SHEET, Tier::C16, false, ascii);
            assert_eq!(look.glyph(|g| g.needs_you), glyphs[0], "needs_you {ascii}");
            assert_eq!(look.glyph(|g| g.working), glyphs[1], "working {ascii}");
            assert_eq!(look.glyph(|g| g.scheduled), glyphs[2], "scheduled {ascii}");
            assert_eq!(look.glyph(|g| g.stopped), glyphs[3], "stopped {ascii}");
            assert_eq!(
                look.glyph(|g| g.focus_mark),
                glyphs[4],
                "focus_mark {ascii}"
            );
            assert_eq!(
                look.glyph(|g| g.composer_prompt),
                glyphs[5],
                "composer {ascii}"
            );
        }
    }

    /// A frame is read from the instant rather than counted, so one instant draws one frame, a
    /// step holds a quarter second and the last frame wraps back to the first.
    #[test]
    fn tx_07_spinner_steps_every_quarter_second() {
        let unicode = Look::new(&SHEET, Tier::C16, false, false);
        assert_eq!(unicode.spinner(0), "⠋", "the first frame");
        assert_eq!(unicode.spinner(249), "⠋", "a step holds to the last ms");
        assert_eq!(unicode.spinner(250), "⠙", "the second frame");
        assert_eq!(unicode.spinner(500), "⠹", "the third frame");
        assert_eq!(unicode.spinner(2_500), "⠋", "ten frames wrap");
        let ascii = Look::new(&SHEET, Tier::C16, false, true);
        assert_eq!(ascii.spinner(0), "|", "the first ASCII frame");
        assert_eq!(ascii.spinner(250), "/", "the second ASCII frame");
        assert_eq!(ascii.spinner(500), "-", "the third ASCII frame");
        assert_eq!(ascii.spinner(750), "\\", "a backslash draws fourth");
        assert_eq!(ascii.spinner(1_000), "|", "four frames wrap");
    }

    /// The working line's star steps through its own frames, one per quarter second, and wraps
    /// after four. A still look draws the first frame so the line keeps its star, and an ASCII
    /// frame draws the stand-in.
    #[test]
    fn the_working_lines_star_steps_and_wraps() {
        let unicode = Look::new(&SHEET, Tier::C16, false, false);
        assert_eq!(unicode.star_spinner(0), "✻", "the first frame");
        assert_eq!(
            unicode.star_spinner(249),
            "✻",
            "a step holds to the last ms"
        );
        assert_eq!(unicode.star_spinner(250), "✽", "the second frame");
        assert_eq!(unicode.star_spinner(500), "✶", "the third frame");
        assert_eq!(unicode.star_spinner(750), "✢", "the fourth frame");
        assert_eq!(unicode.star_spinner(1_000), "✻", "four frames wrap");
        let still = unicode.stilled(true);
        assert_eq!(
            still.star_spinner(250),
            "✻",
            "a still look draws the first frame"
        );
        let ascii = Look::new(&SHEET, Tier::C16, false, true);
        assert_eq!(ascii.star_spinner(0), "*", "the ASCII stand-in");
        assert_eq!(ascii.star_spinner(250), "*", "the ASCII stand-in holds");
    }

    /// A glyph that carries a Nerd Font icon draws the icon only on a look told the font is there,
    /// its own mark without the font and its stand-in in an ASCII frame whatever the font, so a
    /// terminal without the font never shows a missing-glyph box.
    #[test]
    fn an_icon_draws_only_under_the_nerd_font() {
        let plain = Look::new(&SHEET, Tier::C16, false, false);
        let font = plain.with_nerd_font(true);
        let ascii = Look::new(&SHEET, Tier::C16, false, true).with_nerd_font(true);
        let branch = icon("\u{e0a0}");
        assert_eq!(font.glyph(|_| branch), "\u{e0a0}", "the branch icon");
        // An icon carries no mark of its own, so without the font it draws none.
        assert_eq!(plain.glyph(|_| branch), "");
        assert_eq!(ascii.glyph(|_| branch), "");
        // A glyph with no icon draws its own mark under the font.
        assert_eq!(font.glyph(|glyphs| glyphs.needs_you), "?");
        assert_eq!(ascii.glyph(|glyphs| glyphs.needs_you), "!");
    }

    /// A still look draws the working glyph at every instant, its ASCII stand-in under ASCII, so
    /// the mark never steps.
    #[test]
    fn a_still_look_draws_the_working_glyph() {
        let still = Look::new(&SHEET, Tier::C16, false, false).stilled(true);
        let working = still.glyph(|glyphs| glyphs.working);
        for at in [0, 250, 500, 2_500] {
            assert_eq!(still.spinner(at), working, "at {at}");
        }
        let ascii = Look::new(&SHEET, Tier::C16, false, true).stilled(true);
        assert_eq!(ascii.spinner(250), ascii.glyph(|glyphs| glyphs.working));
    }

    /// A surface draws nothing where the look holds no background, so 16 colours, mono and an
    /// ASCII frame keep exactly the style they had and leave the fill empty.
    #[test]
    fn dl_01_surfaces_draw_nothing_at_16_colours_mono_or_ascii() {
        for (tier, mono, ascii) in [
            (Tier::C16, false, false),
            (Tier::Rgb, true, false),
            (Tier::Rgb, false, true),
        ] {
            let look = Look::new(&SHEET, tier, mono, ascii);
            for surface in SURFACES {
                assert_eq!(
                    look.on(surface).fill(surface),
                    None,
                    "{surface:?} draws a fill at {tier:?} with mono {mono} and ascii {ascii}"
                );
                for ink in INKS {
                    assert_eq!(
                        look.on(surface).role(|_| role(ink)),
                        look.role(|_| role(ink)),
                        "{ink:?} moves on {surface:?} at {tier:?} with mono {mono} and ascii {ascii}"
                    );
                }
            }
        }
    }

    /// A later surface replaces the earlier one, so the innermost plane a part is drawn on decides
    /// the fill under it.
    #[test]
    fn dl_01_the_innermost_surface_wins() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let selection = look.fill(Surface::Selection);
        assert!(selection.is_some(), "the selection draws a fill at Rgb");
        let style = look
            .on(Surface::Raised)
            .on(Surface::Selection)
            .role(|_| role(Ink::Text));
        assert_eq!(
            style.bg, selection,
            "the innermost surface decides the fill under the text"
        );
    }

    /// A list behind an open panel keeps the weight and the page inks of its selected row while
    /// the band goes, because the mark that would have named the band is hidden with it.
    #[test]
    fn held_selection_draws_no_band() {
        let look = Look::new(&SHEET, Tier::Rgb, false, false);
        let held = look.held();
        assert!(
            look.fill(Surface::Selection).is_some(),
            "the selection draws a fill at Rgb"
        );
        assert_eq!(
            held.fill(Surface::Selection),
            None,
            "the held selection draws no band"
        );
        assert_eq!(
            held.on(Surface::Selection).role(|roles| roles.row),
            look.role(|roles| roles.row),
            "the selected row keeps its weight and its page inks"
        );
    }

    /// A link needs the terminal's bit and a frame that can carry it, so a mono or an ASCII frame
    /// writes none while a surface keeps the bit.
    #[test]
    fn links_need_the_bit_and_a_coloured_glyph_frame() {
        let plain = Look::new(&SHEET, Tier::Rgb, false, false);
        assert!(!plain.links(), "a look starts without the terminal's bit");
        assert!(plain.linked(true).links(), "the bit turns a link on");
        for (mono, ascii) in [(true, false), (false, true)] {
            assert!(
                !Look::new(&SHEET, Tier::Rgb, mono, ascii)
                    .linked(true)
                    .links(),
                "a frame with mono {mono} and ascii {ascii} writes no link"
            );
        }
        assert!(
            plain.linked(true).on(Surface::Raised).links(),
            "a surface keeps the bit"
        );
    }
}
