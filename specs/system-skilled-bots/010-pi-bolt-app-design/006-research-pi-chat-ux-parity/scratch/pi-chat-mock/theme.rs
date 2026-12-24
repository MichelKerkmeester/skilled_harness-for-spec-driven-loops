//! Every colour of the chat page, named for its role. One `Palette` table holds a whole theme;
//! a second theme is a second table and a change to `ACTIVE`. The app can take this list over.
use ratatui::style::Color;

pub(super) struct Palette {
    /// Ordinary text and tool arguments.
    pub text: Color,
    /// Tool names, headings and the operator's own message.
    pub strong: Color,
    /// Hints, thoughts, footer and secondary lines.
    pub muted: Color,
    /// Text on a filled chip, such as the active question tab.
    pub inverse_text: Color,
    /// Tree connectors and diff rules only, never text.
    pub rule_subtle: Color,
    /// The two rules around the editor.
    pub input_frame: Color,
    /// The band behind the operator's own messages.
    pub own_band: Color,
    /// The working line: star and verb.
    pub work: Color,
    /// The bright frames of the working star.
    pub work_shimmer: Color,
    /// A finished step, an answered tab, an added mark.
    pub done: Color,
    /// A failed step, a removed mark, the command a permission would run.
    pub error: Color,
    /// Another bot that waits for the operator.
    pub attention: Color,
    /// The frame and title of a permission or a question, and a step waiting on one.
    pub dialog: Color,
    /// The chosen row of a list, its arrow and its label, and the active question tab.
    pub chosen: Color,
    /// Plan mode. The mock has no plan mode; the app reads it from this table.
    #[allow(dead_code)]
    pub plan_mode: Color,
    /// Shell mode frame. The mock has no shell mode; the app reads it from this table.
    #[allow(dead_code)]
    pub shell_frame: Color,
    pub code: Color,
    pub code_keyword: Color,
    pub code_function: Color,
    /// The fixture's diff has no string literal; the app's code views do.
    #[allow(dead_code)]
    pub code_string: Color,
    /// Diff rows, the quieter number column of each, and the changed words inside them.
    pub add_row: Color,
    pub add_gutter: Color,
    pub add_word: Color,
    pub del_row: Color,
    pub del_gutter: Color,
    /// The fixture's removed line has no removed word; the app's diffs do.
    #[allow(dead_code)]
    pub del_word: Color,
}

/// The operator's Claude Code theme "Orca", built on dark. Values from its theme file; the code
/// colours are not in that file and come from the dark base as measured on screen.
pub(super) const ORCA: Palette = Palette {
    text: Color::Reset,
    strong: Color::from_u32(0xffffff),
    muted: Color::from_u32(0xa1a09f),
    inverse_text: Color::from_u32(0x141110),
    rule_subtle: Color::from_u32(0x666464),
    input_frame: Color::from_u32(0xa5d5fe),
    own_band: Color::from_u32(0x221f1e),
    work: Color::from_u32(0xa5d5fe),
    work_shimmer: Color::from_u32(0xc5e4fe),
    done: Color::from_u32(0xb4fa72),
    error: Color::from_u32(0xff8272),
    attention: Color::from_u32(0xfefdc2),
    dialog: Color::from_u32(0xa5d5fe),
    chosen: Color::from_u32(0xd0d1fe),
    plan_mode: Color::from_u32(0xd0d1fe),
    shell_frame: Color::from_u32(0xffb1fe),
    code: Color::from_u32(0xf8f8f2),
    code_keyword: Color::from_u32(0x66d9ef),
    code_function: Color::from_u32(0xa6e22e),
    code_string: Color::from_u32(0xe6db74),
    add_row: Color::from_u32(0x2c341f),
    add_gutter: Color::from_u32(0x212418),
    add_word: Color::from_u32(0x475c2f),
    del_row: Color::from_u32(0x37221f),
    del_gutter: Color::from_u32(0x271a18),
    del_word: Color::from_u32(0x5f352f),
};

pub(super) const ACTIVE: Palette = ORCA;

pub(super) const TEXT: Color = ACTIVE.text;
pub(super) const STRONG: Color = ACTIVE.strong;
pub(super) const MUTED: Color = ACTIVE.muted;
pub(super) const INVERSE_TEXT: Color = ACTIVE.inverse_text;
pub(super) const RULE_SUBTLE: Color = ACTIVE.rule_subtle;
pub(super) const INPUT_FRAME: Color = ACTIVE.input_frame;
pub(super) const OWN_BAND: Color = ACTIVE.own_band;
pub(super) const WORK: Color = ACTIVE.work;
pub(super) const WORK_SHIMMER: Color = ACTIVE.work_shimmer;
pub(super) const DONE: Color = ACTIVE.done;
pub(super) const ERROR: Color = ACTIVE.error;
pub(super) const ATTENTION: Color = ACTIVE.attention;
pub(super) const DIALOG: Color = ACTIVE.dialog;
pub(super) const CHOSEN: Color = ACTIVE.chosen;
pub(super) const CODE: Color = ACTIVE.code;
pub(super) const CODE_KEYWORD: Color = ACTIVE.code_keyword;
pub(super) const CODE_FUNCTION: Color = ACTIVE.code_function;
pub(super) const ADD_ROW: Color = ACTIVE.add_row;
pub(super) const ADD_GUTTER: Color = ACTIVE.add_gutter;
pub(super) const ADD_WORD: Color = ACTIVE.add_word;
pub(super) const ADD_MARK: Color = ACTIVE.done;
pub(super) const DEL_ROW: Color = ACTIVE.del_row;
pub(super) const DEL_GUTTER: Color = ACTIVE.del_gutter;
pub(super) const DEL_MARK: Color = ACTIVE.error;
