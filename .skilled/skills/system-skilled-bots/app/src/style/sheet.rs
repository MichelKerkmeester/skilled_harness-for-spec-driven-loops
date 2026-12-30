//! How bots-ui looks. One line per entry. Change a value, then see every component with
//! `cargo test -q --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test gallery -- --nocapture`.
//! A colour is a terminal word, idx(n) for the 256 table or hex("#rrggbb").
//!
//! The dark sheet's inks, roles and frame are written down in `design-system/DESIGN.md`, and the
//! `design_md` test fails when a dark ink here and the token table there disagree, so change both
//! together.

use super::look::*;

/// The panel title rule meets the vertical divider here.
pub const PANEL_JUNCTION: Glyph = glyph("┼", "+");

/// The footer's words for the arrows, which are bound keys of no row of their own.
pub const ARROWS_SCROLL: &str = "↑↓ Scroll";
/// The same in a list and over the answers of a card.
pub const ARROWS_MOVE: &str = "↑↓ Move";
/// The same for the end of a permission.
pub const ARROWS_UNTIL: &str = "←→ Until";

/// A bot's thinking and nothing else, so it never reads as speech. The therefore sign `∴` stands
/// apart from `✻`, which is the first frame of the working line's star. ASCII takes `~` since `*`
/// is already a run at work.
pub const THINKING: Glyph = glyph("∴", "~");

/// The branch from a tool call to a row under it that another one follows.
pub const DETAIL_MORE: Glyph = glyph("├", "+");

/// The branch from a tool call to the last row under it.
pub const DETAIL_LAST: Glyph = glyph("└", "\\");

/// The bar in front of a line an edit changed. Its sign says the same, so ASCII leaves it blank.
pub const DIFF_BAR: Glyph = glyph("▌", " ");

/// The mark of a list item inside a thought, which the round mark of a reply never stands for.
pub const THOUGHT_BULLET: Glyph = glyph("•", "-");

/// Opens the line for your words on a card. ASCII takes `:` since `>` marks the chosen row there.
pub const WORDS_MARK: Glyph = glyph(">", ":");

/// The tab of a question that holds an answer and of one that holds none. The two differ by shape,
/// so the row reads without colour.
pub const TAB_ANSWERED: Glyph = glyph("■", "#");
pub const TAB_OPEN: Glyph = glyph("□", ".");

/// The arrow at the left end of the tab row. Its right end takes the sheet's own arrow.
pub const TAB_BACK: Glyph = glyph("←", "<");

/// The marks round the end of a standing yes, which the arrows change.
pub const END_BACK: Glyph = glyph("‹", "<");
pub const END_ON: Glyph = glyph("›", ">");

/// Reverse video turns this background into the open tab's lettering.
pub const TAB_INK: Colour = tiers(DEFAULT, idx(234), hex("#1f1f1f"));

pub const SHEET: Sheet = Sheet {
    // Inks: the named colours every role draws in.
    // The dark page takes the values of the operator's Claude Code theme Orca, one named ink per
    // meaning: pale yellow for what waits on you, glyph and words alike, light blue for a run at
    // work and for the frames around the input and a prompt, green for a finished run and for
    // added lines, red for a failure and for removed lines, and one muted grey for secondary
    // text, meta and thoughts. The sixteen-colour words stay the terminal's own and never name
    // its cyan or magenta slot, which the operator's palette draws as purple.
    colors: Inks {
        text: tiers(DEFAULT, idx(255), hex("#f0f0f0")),
        // Secondary text: an unfocused pane's title, group headings and previews. Orca draws
        // secondary lines, hints and the footer in one muted grey, so the meta inks below share it.
        dim: tiers(DARK_GRAY, idx(247), hex("#a1a09f")),
        // The accent points somewhere: a link, the new-items divider, a prompt's rule and title,
        // and the frame around the input. Orca draws the editor's rules, a question's frame and
        // title and the working line in one light blue, so those meanings share this ink.
        accent: tiers(BLUE, idx(153), hex("#a5d5fe")),
        stale: tiers(YELLOW, idx(178), hex("#eab308")),
        error: tiers(RED, idx(209), hex("#ff8272")),
        // What waits on you takes Orca's pale attention yellow, for its glyph and its words
        // alike. At sixteen colours it falls back to yellow, apart from a failure's red, and its
        // glyph and weight carry it besides.
        needs_you: tiers(YELLOW, idx(229), hex("#fefdc2")),
        // A run at work takes Orca's working blue, the colour of its working line's star and verb.
        working: tiers(BLUE, idx(153), hex("#a5d5fe")),
        scheduled: tiers(DARK_GRAY, idx(245), hex("#8f8f8f")),
        done: tiers(GREEN, idx(155), hex("#b4fa72")),
        stopped: tiers(DARK_GRAY, idx(245), hex("#8f8f8f")),
        recurring: tiers(DARK_GRAY, idx(245), hex("#8f8f8f")),
        unknown: DEFAULT,
        // A number in a highlighted block reads as near-white text, and a reserved word as the
        // text in bold. The code colours are Orca's: near-white text, a cyan keyword and a yellow
        // string. At sixteen colours the keyword takes blue, the nearest word that is not the cyan
        // slot the operator's palette draws as purple.
        code: tiers(DEFAULT, idx(255), hex("#f8f8f2")),
        keyword: tiers(BLUE, idx(81), hex("#66d9ef")),
        literal: tiers(YELLOW, idx(186), hex("#e6db74")),
        // An added line takes the done green, the colour Orca marks its added lines with.
        added: tiers(GREEN, idx(155), hex("#b4fa72")),
        // The rules that frame the screen and the column between two panes, the operator's own
        // pane divider, far below the text so a rule never reads as words.
        rule: tiers(DARK_GRAY, idx(238), hex("#3f3f46")),
        // The dashed rules inside a prompt, in the rule's grey.
        dash: tiers(DARK_GRAY, idx(238), hex("#3f3f46")),
        // The band behind the operator's own turn, Orca's own-message band. The sixteen words
        // hold no grey fill, so that tier draws no band and the mark in front of the turn carries
        // it alone.
        band: tiers(DEFAULT, idx(234), hex("#221f1e")),
        // Times, meta and the words beside a key: the muted grey Orca draws its footer and hints
        // in, a step under the text.
        faint: tiers(DARK_GRAY, idx(247), hex("#a1a09f")),
        // The dot in front of a failed run, Orca's error red, the colour of a failed step's mark.
        failed_dot: tiers(RED, idx(209), hex("#ff8272")),
        // The band behind the question chip, the ANSWER mode's mark in the footer. The sixteen
        // words hold no fill, so that tier draws no band and the chip's word and weight carry it.
        question_band: tiers(DEFAULT, idx(236), hex("#3a2a24")),
        // The surface a decision card draws on, a shade under the page so the card reads raised.
        card_surface: tiers(DEFAULT, idx(234), hex("#211e1d")),
        // The surface an error outcome block draws on, a shade under the page so the block reads
        // raised and its reason reads as the page's own trouble.
        error_surface: tiers(DEFAULT, idx(234), hex("#221a1a")),
        // A button lies one step over the card it stands on, and a second step up once the pointer
        // or the choice is on it.
        button: tiers(DEFAULT, idx(236), hex("#332f2d")),
        button_lit: tiers(DEFAULT, idx(239), hex("#4a4441")),
        // A thought takes the muted grey Orca draws thoughts and secondary lines in.
        thought: tiers(DARK_GRAY, idx(247), hex("#a1a09f")),
        // Lighter at 256 colours, where the green and the red are stronger than Pi's.
        box_text: tiers(DEFAULT, idx(251), hex("#acacac")),
        // A failure and a removed line in a box take the page's error red, which still clears
        // the grounds of the boxes.
        box_error: tiers(RED, idx(209), hex("#ff8272")),
        // The boxes of the tools take the greys, the green and the red Pi draws them in. The
        // nearest entries of the 256 table are three greys nobody could tell apart, so that tier
        // takes its darkest green and its darkest red.
        box_running: tiers(DEFAULT, idx(237), hex("#34383a")),
        box_done: tiers(DEFAULT, idx(22), hex("#254131")),
        box_failed: tiers(DEFAULT, idx(52), hex("#5b282a")),
        // The grounds of a diff's changed lines take Orca's row, gutter and changed-word
        // colours. At 256 colours the nearest entries are greys nobody could tell apart, so the
        // rows take the table's darkest green and red as the box grounds do, the changed words
        // the next step up, where the code ink still reads, and the near-neutral gutters the
        // nearest grey. No ground draws at sixteen colours, under mono or in an ASCII frame.
        add_row: tiers(DEFAULT, idx(22), hex("#2c341f")),
        add_gutter: tiers(DEFAULT, idx(234), hex("#212418")),
        add_word: tiers(DEFAULT, idx(58), hex("#475c2f")),
        del_row: tiers(DEFAULT, idx(52), hex("#37221f")),
        del_gutter: tiers(DEFAULT, idx(234), hex("#271a18")),
        del_word: tiers(DEFAULT, idx(88), hex("#5f352f")),
    },

    // Roles: the ink a part is drawn in, then its weights.
    // The dark page draws no focus colour on its chrome: every rule is the one grey, the title of
    // the pane that holds the keys is bold text and every other title secondary, and the picked
    // row stands on a soft band with its name in bold, never in a colour.
    roles: Roles {
        app_title: role(Text).bold(),
        flag_failed: role(Error),
        flag_stale: role(Stale),
        // A bot that asks no questions is a choice the operator made, so it stands out by weight
        // alone: blue means a run at work and pale yellow means something waits on you.
        flag_bypass: role(Text).bold(),
        pane_rule: role(Rule).dim16(),
        pane_rule_focus: role(Rule).dim16(),
        pane_title_focus: role(Text).bold(),
        footer_key: role(Dim).dim16(),
        // The mode chip opens the footer on the band the operator's own turns stand on, and on the
        // question band while a card holds the keys. Where no band can draw, at sixteen colours,
        // under mono and in an ASCII frame, the chip takes reverse video instead.
        footer_mode: role(Text).bold().on(Band),
        footer_mode_review: role(Text).bold().on(QuestionBand),
        footer_mode_flat: role(Text).bold().reversed(),
        // Text ink separates keys from labels. Bold singles out the first action.
        footer_key_primary: role(Text).bold(),
        footer_key_plain: role(Text),
        footer_key_secondary: role(Dim),
        pane_title: role(Dim),
        divider: role(Rule).dim16(),
        // A group heading is secondary and regular, so the names under it lead.
        group_heading: role(Dim),
        day_heading: role(Dim).bold(),
        row: role(Text),
        row_meta: role(Faint),
        tile: role(Dim),
        row_selected: on_top().bold().reversed16(), // no ink: it patches the row it lies on
        row_band: on_top().bold(),                  // no ink: the selection surface fills its band
        selection: on_top().reversed(),             // no ink: it patches the cells it lies on
        detail: role(Text),
        mark_needs_you: role(NeedsYou).bold16(),
        mark_working: role(Working),
        mark_scheduled: role(Scheduled),
        mark_done: role(Done),
        mark_stopped: role(Stopped),
        mark_failed: role(FailedDot),
        mark_recurring: role(Recurring),
        mark_unknown: role(Unknown),
        turn_text: role(Text),
        turn_head: role(Text).bold(),
        turn_failed: role(Error),
        composer_frame: role(Accent),
        // The operator's turn opens on a grey mark, its words white on the band.
        turn_bar: role(Dim).dim16(),
        composer: role(Text),
        composer_rule: role(Accent),
        composer_rule_typing: role(Text).bold(),
        hint: role(Dim).dim16(),
        note: role(Text),
        status: role(Text),
        status_failed: role(Text),
        footer: role(Faint),
        panel: role(Text),
        panel_rule: role(Accent).bold(),
        md_bold: role(Text).bold(),
        md_italic: role(Text).italic(),
        // Inline code wears the accent ink with no fill and no added weight, as a path, a command
        // and a list bullet do.
        md_code: role(Accent),
        md_heading: role(Text).bold().underlined(),
        md_bullet: role(Accent),
        md_block: role(Text),
        code_keyword: role(Keyword).bold(),
        code_string: role(Literal),
        code_comment: role(Dim).italic(),
        code_number: role(Code),
        code_added: role(Added),
        code_removed: role(Error),
        // The band and the bold mark the picked row, so its words keep their own ink and take
        // the bold alone. Where no band can draw, at sixteen colours and in mono, the words take
        // reverse video as well, which needs no colour and no mark in front of the row.
        row_picked: on_top().bold().reversed16(),
        turn_band: role(Text).on(Band),
        panel_dash: role(Dash).dim16(),
        thought: role(Thought).italic().dim16(),
        box_text: role(BoxText).dim16(),
        box_error: role(BoxError),
        // A ground patches the rows it lies under, so each keeps its own ink.
        box_running: on_top().on(BoxRunning),
        box_done: on_top().on(BoxDone),
        box_failed: on_top().on(BoxFailed),
        word_changed: on_top().reversed(),
        // A diff ground patches the rows it lies under, so each keeps its own ink, as the box
        // grounds do. None draws where no ground can draw.
        add_row: on_top().on(AddRow),
        add_gutter: on_top().on(AddGutter),
        add_word: on_top().on(AddWord),
        del_row: on_top().on(DelRow),
        del_gutter: on_top().on(DelGutter),
        del_word: on_top().on(DelWord),
    },

    // Glyphs: the glyph, then its --ascii stand-in.
    glyphs: Glyphs {
        // A question mark for what waits on you, a dot for a failure: at sixteen colours the two
        // take different words, and the glyphs keep them apart besides.
        needs_you: glyph("?", "!"),
        working: glyph("◐", "*"),
        scheduled: glyph("◌", "o"),
        done: glyph("✓", "+"),
        stopped: glyph("⊘", "-"),
        failed: glyph("×", "x"),
        recurring: glyph("↻", "r"),
        unknown: glyph("◇", "?"),
        focus_mark: glyph("❯", ">"),
        composer_prompt: glyph("❯", ">"),
        // A plain circle every target face holds, so no renderer reaches an emoji face for it
        // and draws the mark in that face's colours rather than the cell's ink.
        reply: glyph("●", "="),
        rule: glyph("─", "-"),
        divider: glyph("│", "|"),
        separator: glyph("·", "-"),
        nested: glyph("⎿", "\\"),
        arrow_to: glyph("→", ">"),
        arrow_up: glyph("↑", "^"),
        arrow_down: glyph("↓", "v"),
        ellipsis: glyph("…", "..."),
        list_bullet: glyph("◦", "-"),
        accent_bullet: glyph("◉", "o"),
        queued_arrow: glyph("↳", "->"),
        quote_bar: glyph("▎", "|"),
        idle: glyph("○", "."),
        fold_closed: glyph("▸", "[+]"),
        fold_open: glyph("▾", "[-]"),
        dash: glyph("╌", "-"),
    },

    // Spinner: the working mark's frames, then their --ascii stand-ins.
    spinner: Frames {
        frames: &["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"],
        stand_ins: &["|", "/", "-", "\\"],
    },

    // Star: the working line's own frames, then their --ascii stand-in. The star shapes stand
    // for that line only; every other working mark keeps the spinner above.
    star: Frames {
        frames: &["✻", "✽", "✶", "✢"],
        stand_ins: &["*"],
    },

    borders: Borders { panel: PLAIN },

    // Spacing: column widths, read by drawing only. Sizes the keys read are in metrics.rs.
    spacing: Spacing {
        chat_detail_label: 13,
        palette_name: 9,
    },

    // Surfaces: one fill and five inks per plane, each ink kept at 4.5:1 on its fill. The page
    // lifts no chrome and no raised plane, so the selection's band is the one fill that draws.
    surfaces: PairSet {
        // The ruled page lifts no chrome and no raised plane; their inks follow the page's.
        chrome: pair(
            tiers(DEFAULT, idx(236), hex("#303030")),
            tiers(DEFAULT, idx(255), hex("#f0f0f0")),
            tiers(DEFAULT, idx(145), hex("#acacac")),
            tiers(DEFAULT, idx(173), hex("#d77757")),
            tiers(DEFAULT, idx(220), hex("#facc15")),
            tiers(DEFAULT, idx(203), hex("#ff6568")),
        ),
        raised: pair(
            tiers(DEFAULT, idx(235), hex("#262626")),
            tiers(DEFAULT, idx(255), hex("#f0f0f0")),
            tiers(DEFAULT, idx(145), hex("#acacac")),
            tiers(DEFAULT, idx(173), hex("#d77757")),
            tiers(DEFAULT, idx(220), hex("#facc15")),
            tiers(DEFAULT, idx(203), hex("#ff6568")),
        ),
        // The picked row stands on a soft warm grey, darker than the header's pill so the
        // two never read alike. Every state ink clears it as it stands.
        selection: pair(
            tiers(DEFAULT, idx(235), hex("#2a2726")),
            tiers(DEFAULT, idx(255), hex("#f0f0f0")),
            tiers(DEFAULT, idx(145), hex("#acacac")),
            tiers(DEFAULT, idx(173), hex("#d77757")),
            tiers(DEFAULT, idx(220), hex("#facc15")),
            tiers(DEFAULT, idx(203), hex("#ff6568")),
        ),
    },
};

// Dark: the sheet as written. The screen draws dark only, so every theme name reads this sheet.
pub const DARK: Sheet = SHEET;

// ───────────────────────────────────────────────────────────────────
// TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use ratatui::style::Color;
    use unicode_width::UnicodeWidthStr;

    use super::{END_BACK, END_ON, SHEET, TAB_ANSWERED, TAB_BACK, TAB_OPEN, THINKING, WORDS_MARK};
    use crate::style::look::{Glyph, Glyphs, Look, Role, Roles, Tier};

    /// Every glyph line of the sheet with its name, so a sweep cannot miss one.
    fn every_glyph() -> [(&'static str, Glyph); 27] {
        let Glyphs {
            needs_you,
            working,
            scheduled,
            done,
            stopped,
            failed,
            recurring,
            unknown,
            focus_mark,
            composer_prompt,
            reply,
            rule,
            divider,
            separator,
            nested,
            arrow_to,
            arrow_up,
            arrow_down,
            ellipsis,
            list_bullet,
            accent_bullet,
            queued_arrow,
            quote_bar,
            idle,
            fold_closed,
            fold_open,
            dash,
        } = SHEET.glyphs;
        [
            ("needs_you", needs_you),
            ("working", working),
            ("scheduled", scheduled),
            ("done", done),
            ("stopped", stopped),
            ("failed", failed),
            ("recurring", recurring),
            ("unknown", unknown),
            ("focus_mark", focus_mark),
            ("composer_prompt", composer_prompt),
            ("reply", reply),
            ("rule", rule),
            ("divider", divider),
            ("separator", separator),
            ("nested", nested),
            ("arrow_to", arrow_to),
            ("arrow_up", arrow_up),
            ("arrow_down", arrow_down),
            ("ellipsis", ellipsis),
            ("list_bullet", list_bullet),
            ("accent_bullet", accent_bullet),
            ("queued_arrow", queued_arrow),
            ("quote_bar", quote_bar),
            ("idle", idle),
            ("fold_closed", fold_closed),
            ("fold_open", fold_open),
            ("dash", dash),
        ]
    }

    /// Every role line of the sheet with its name, so a sweep cannot miss one.
    fn every_role() -> [(&'static str, Role); 76] {
        let Roles {
            app_title,
            flag_failed,
            flag_stale,
            flag_bypass,
            pane_rule,
            pane_rule_focus,
            pane_title_focus,
            footer_key,
            footer_mode,
            footer_mode_review,
            footer_mode_flat,
            footer_key_primary,
            footer_key_plain,
            footer_key_secondary,
            pane_title,
            divider,
            group_heading,
            day_heading,
            row,
            row_meta,
            tile,
            row_selected,
            row_band,
            selection,
            detail,
            mark_needs_you,
            mark_working,
            mark_scheduled,
            mark_done,
            mark_stopped,
            mark_failed,
            mark_recurring,
            mark_unknown,
            turn_text,
            turn_head,
            turn_failed,
            composer_frame,
            turn_bar,
            composer,
            composer_rule,
            composer_rule_typing,
            hint,
            note,
            status,
            status_failed,
            footer,
            panel,
            panel_rule,
            md_bold,
            md_italic,
            md_code,
            md_heading,
            md_bullet,
            md_block,
            code_keyword,
            code_string,
            code_comment,
            code_number,
            code_added,
            code_removed,
            row_picked,
            turn_band,
            panel_dash,
            thought,
            box_text,
            box_error,
            box_running,
            box_done,
            box_failed,
            word_changed,
            add_row,
            add_gutter,
            add_word,
            del_row,
            del_gutter,
            del_word,
        } = SHEET.roles;
        [
            ("app_title", app_title),
            ("flag_failed", flag_failed),
            ("flag_stale", flag_stale),
            ("flag_bypass", flag_bypass),
            ("pane_rule", pane_rule),
            ("pane_rule_focus", pane_rule_focus),
            ("pane_title_focus", pane_title_focus),
            ("footer_key", footer_key),
            ("footer_mode", footer_mode),
            ("footer_mode_review", footer_mode_review),
            ("footer_mode_flat", footer_mode_flat),
            ("footer_key_primary", footer_key_primary),
            ("footer_key_plain", footer_key_plain),
            ("footer_key_secondary", footer_key_secondary),
            ("pane_title", pane_title),
            ("divider", divider),
            ("group_heading", group_heading),
            ("day_heading", day_heading),
            ("row", row),
            ("row_meta", row_meta),
            ("tile", tile),
            ("row_selected", row_selected),
            ("row_band", row_band),
            ("selection", selection),
            ("detail", detail),
            ("mark_needs_you", mark_needs_you),
            ("mark_working", mark_working),
            ("mark_scheduled", mark_scheduled),
            ("mark_done", mark_done),
            ("mark_stopped", mark_stopped),
            ("mark_failed", mark_failed),
            ("mark_recurring", mark_recurring),
            ("mark_unknown", mark_unknown),
            ("turn_text", turn_text),
            ("turn_head", turn_head),
            ("turn_failed", turn_failed),
            ("composer_frame", composer_frame),
            ("turn_bar", turn_bar),
            ("composer", composer),
            ("composer_rule", composer_rule),
            ("composer_rule_typing", composer_rule_typing),
            ("hint", hint),
            ("note", note),
            ("status", status),
            ("status_failed", status_failed),
            ("footer", footer),
            ("panel", panel),
            ("panel_rule", panel_rule),
            ("md_bold", md_bold),
            ("md_italic", md_italic),
            ("md_code", md_code),
            ("md_heading", md_heading),
            ("md_bullet", md_bullet),
            ("md_block", md_block),
            ("code_keyword", code_keyword),
            ("code_string", code_string),
            ("code_comment", code_comment),
            ("code_number", code_number),
            ("code_added", code_added),
            ("code_removed", code_removed),
            ("row_picked", row_picked),
            ("turn_band", turn_band),
            ("panel_dash", panel_dash),
            ("thought", thought),
            ("box_text", box_text),
            ("box_error", box_error),
            ("box_running", box_running),
            ("box_done", box_done),
            ("box_failed", box_failed),
            ("word_changed", word_changed),
            ("add_row", add_row),
            ("add_gutter", add_gutter),
            ("add_word", add_word),
            ("del_row", del_row),
            ("del_gutter", del_gutter),
            ("del_word", del_word),
        ]
    }

    /// Whether a glyph is an icon alone: no mark and no stand-in, so only the font draws it.
    fn icon_only(glyph: &Glyph) -> bool {
        glyph.icon.is_some() && glyph.glyph.is_empty() && glyph.stand_in.is_empty()
    }

    /// A glyph draws exactly one cell and an empty one draws none, so a column never shifts.
    #[test]
    fn sheet_glyphs_are_one_cell() {
        for (name, glyph) in every_glyph() {
            if let Some(icon) = glyph.icon {
                let width = UnicodeWidthStr::width(icon);
                assert_eq!(width, 1, "the {name} icon {icon:?} draws {width} cell(s)");
            }
            // A mark that is an icon alone draws nothing without the font, so its glyph is empty.
            if icon_only(&glyph) {
                continue;
            }
            let width = UnicodeWidthStr::width(glyph.glyph);
            assert_eq!(
                width, 1,
                "the {} glyph {:?} draws {width} cell(s)",
                name, glyph.glyph
            );
        }
    }

    /// A stand-in is ASCII and one character, so an ASCII frame holds no byte at or above 0x80.
    #[test]
    fn sheet_stand_ins_are_ascii() {
        for (name, glyph) in every_glyph() {
            if icon_only(&glyph) {
                continue;
            }
            assert!(
                glyph.stand_in.is_ascii(),
                "the {name} stand-in {:?} is not ASCII",
                glyph.stand_in
            );
            let chars = glyph.stand_in.chars().count();
            // `clip` measures the ellipsis, so its stand-in is the three dots it draws. A fold
            // mark keeps its brackets, since a bare sign reads as an added or removed line.
            if matches!(name, "ellipsis" | "fold_closed" | "fold_open") {
                assert_eq!(chars, 3, "the {name} stand-in {:?}", glyph.stand_in);
            } else if name == "queued_arrow" {
                // A bare `>` is the prompt mark, so the row of a held line draws a whole arrow.
                assert_eq!(glyph.stand_in, "->");
            } else {
                assert_eq!(
                    chars, 1,
                    "the {} stand-in {:?} is {chars} characters",
                    name, glyph.stand_in
                );
            }
        }
    }

    /// The marks outside the glyph table draw one cell and one ASCII character, and no stand-in
    /// takes the sign of a run at work or of the chosen row.
    #[test]
    fn marks_beside_the_table_are_one_cell_with_ascii_stand_ins() {
        for (mark, stand_in) in [
            (THINKING, "~"),
            (WORDS_MARK, ":"),
            (TAB_ANSWERED, "#"),
            (TAB_OPEN, "."),
            (TAB_BACK, "<"),
            (END_BACK, "<"),
            (END_ON, ">"),
        ] {
            assert_eq!(UnicodeWidthStr::width(mark.glyph), 1, "{:?}", mark.glyph);
            assert_eq!(mark.stand_in, stand_in, "{:?}", mark.glyph);
        }
        assert_ne!(THINKING.stand_in, SHEET.glyphs.working.stand_in);
        assert_ne!(WORDS_MARK.stand_in, SHEET.glyphs.focus_mark.stand_in);
    }

    /// The eight run states draw eight distinct glyphs and eight distinct stand-ins, so with the
    /// colour off the glyph alone still tells one state from the next.
    #[test]
    fn sheet_run_glyphs_are_distinct() {
        let Glyphs {
            needs_you,
            working,
            scheduled,
            done,
            stopped,
            failed,
            recurring,
            unknown,
            ..
        } = SHEET.glyphs;
        let runs = [
            ("needs_you", needs_you),
            ("working", working),
            ("scheduled", scheduled),
            ("done", done),
            ("stopped", stopped),
            ("failed", failed),
            ("recurring", recurring),
            ("unknown", unknown),
        ];
        for (index, (name, glyph)) in runs.iter().enumerate() {
            for (other, other_glyph) in &runs[index + 1..] {
                assert_ne!(
                    glyph.glyph, other_glyph.glyph,
                    "the {name} and {other} glyphs are both {:?}",
                    glyph.glyph
                );
                assert_ne!(
                    glyph.stand_in, other_glyph.stand_in,
                    "the {name} and {other} stand-ins are both {:?}",
                    glyph.stand_in
                );
            }
        }
    }

    /// Mono holds no colour and no background, so a meaning never rides on colour alone.
    #[test]
    fn sheet_mono_holds_no_colour() {
        let look = Look::new(&SHEET, Tier::C16, true, false);
        for (name, role) in every_role() {
            let style = look.role(|_| role);
            assert_eq!(
                style.fg, None,
                "the {name} role keeps a foreground under mono"
            );
            assert_eq!(
                style.bg, None,
                "the {name} role keeps a background under mono"
            );
        }
    }

    /// Mono takes the 16-colour weights, so a weight that carries a meaning survives with no colour.
    #[test]
    fn sheet_mono_keeps_the_16_colour_weights() {
        let mono = Look::new(&SHEET, Tier::C16, true, false);
        let colour = Look::new(&SHEET, Tier::C16, false, false);
        for (name, role) in every_role() {
            let held = mono.role(|_| role).add_modifier;
            assert!(
                held.contains(role.weights),
                "the {name} role loses its weights under mono"
            );
            assert!(
                held.contains(role.weights16),
                "the {name} role loses its 16-colour weights under mono"
            );
            assert_eq!(
                held,
                colour.role(|_| role).add_modifier,
                "the {name} role at 16 colours"
            );
        }
    }

    /// Every frame draws one cell and no two frames read alike, so the mark never shifts a column
    /// as it steps. Each ASCII frame is one character, so a frame under --ascii stays one cell.
    #[test]
    fn tx_07_spinner_frames_are_one_cell() {
        let frames = SHEET.spinner.frames;
        assert_eq!(frames.len(), 10, "the spinner draws ten frames");
        for (index, frame) in frames.iter().enumerate() {
            let width = UnicodeWidthStr::width(*frame);
            assert_eq!(width, 1, "the frame {frame:?} draws {width} cells");
            for other in &frames[index + 1..] {
                assert_ne!(frame, other, "two frames read {frame:?}");
            }
        }
        let stand_ins = SHEET.spinner.stand_ins;
        assert_eq!(stand_ins.len(), 4, "the spinner draws four frames");
        for frame in stand_ins {
            assert!(frame.is_ascii(), "the frame {frame:?} is not ASCII");
            let chars = frame.chars().count();
            assert_eq!(chars, 1, "the frame {frame:?} is {chars} long");
        }
    }

    /// The dark page takes the Orca values and spends colour on state: one muted grey for
    /// secondary text, meta and thoughts, pale yellow for what waits, light blue for work and
    /// the frames, green for a finished run, red for a failure and the rule and band greys of its
    /// frame. A line that drifts fails here with the ink's name.
    #[test]
    fn dark_page_inks_hold_the_agent_app_roles() {
        use ratatui::style::Color;

        let inks = super::SHEET.colors;
        for (name, ink, c256, rgb) in [
            ("text", inks.text, 255, (0xf0, 0xf0, 0xf0)),
            ("dim", inks.dim, 247, (0xa1, 0xa0, 0x9f)),
            ("faint", inks.faint, 247, (0xa1, 0xa0, 0x9f)),
            ("scheduled", inks.scheduled, 245, (0x8f, 0x8f, 0x8f)),
            ("done", inks.done, 155, (0xb4, 0xfa, 0x72)),
            ("stopped", inks.stopped, 245, (0x8f, 0x8f, 0x8f)),
            ("recurring", inks.recurring, 245, (0x8f, 0x8f, 0x8f)),
            ("accent", inks.accent, 153, (0xa5, 0xd5, 0xfe)),
            ("needs_you", inks.needs_you, 229, (0xfe, 0xfd, 0xc2)),
            ("working", inks.working, 153, (0xa5, 0xd5, 0xfe)),
            ("failed_dot", inks.failed_dot, 209, (0xff, 0x82, 0x72)),
            ("rule", inks.rule, 238, (0x3f, 0x3f, 0x46)),
            ("dash", inks.dash, 238, (0x3f, 0x3f, 0x46)),
            ("question_band", inks.question_band, 236, (0x3a, 0x2a, 0x24)),
            ("card_surface", inks.card_surface, 234, (0x21, 0x1e, 0x1d)),
            ("error_surface", inks.error_surface, 234, (0x22, 0x1a, 0x1a)),
            ("button", inks.button, 236, (0x33, 0x2f, 0x2d)),
            ("button_lit", inks.button_lit, 239, (0x4a, 0x44, 0x41)),
            ("thought", inks.thought, 247, (0xa1, 0xa0, 0x9f)),
            ("box_text", inks.box_text, 251, (0xac, 0xac, 0xac)),
            ("box_error", inks.box_error, 209, (0xff, 0x82, 0x72)),
            ("box_running", inks.box_running, 237, (0x34, 0x38, 0x3a)),
            ("box_done", inks.box_done, 22, (0x25, 0x41, 0x31)),
            ("box_failed", inks.box_failed, 52, (0x5b, 0x28, 0x2a)),
        ] {
            assert_eq!(ink.c256, Color::Indexed(c256), "{name} at 256 colours");
            assert_eq!(
                ink.rgb,
                Color::Rgb(rgb.0, rgb.1, rgb.2),
                "{name} at truecolor"
            );
        }
        assert_eq!(
            super::DARK.colors,
            super::SHEET.colors,
            "the dark theme draws the dark page's inks"
        );
    }

    /// Done, failed and waiting are three different colours at every tier: in the full value, in
    /// the 256 table and in the sixteen words, so a terminal of any depth still tells the three
    /// run states apart.
    #[test]
    fn done_failed_and_waiting_differ_at_every_tier() {
        let inks = super::SHEET.colors;
        let states = [
            ("done", inks.done),
            ("failed", inks.failed_dot),
            ("waiting", inks.needs_you),
        ];
        for (index, (name, ink)) in states.iter().enumerate() {
            for (other, other_ink) in &states[index + 1..] {
                assert_ne!(
                    ink.rgb, other_ink.rgb,
                    "the {name} and {other} inks share a full value"
                );
                assert_ne!(
                    ink.c256, other_ink.c256,
                    "the {name} and {other} inks share a 256 colour index"
                );
                assert_ne!(
                    ink.c16, other_ink.c16,
                    "the {name} and {other} inks share a sixteen colour word"
                );
            }
        }
    }

    /// The picked row's band and the operator's turn band are two fills at every tier that paints
    /// a band, so the operator's own turn never reads as the selected row.
    #[test]
    fn bands_differ() {
        use crate::style::look::Surface;

        for tier in [Tier::C256, Tier::Rgb] {
            let look = Look::new(&SHEET, tier, false, false);
            let selection = look.fill(Surface::Selection);
            let turn = look.role(|roles| roles.turn_band).bg;
            assert!(selection.is_some(), "the selection band fills at {tier:?}");
            assert!(turn.is_some(), "the turn band fills at {tier:?}");
            assert_ne!(selection, turn, "the two bands share a fill at {tier:?}");
        }
    }

    /// No dark ink names the terminal's cyan or magenta slot at sixteen colours, which the
    /// operator's palette draws as purple.
    #[test]
    fn no_dark_ink_draws_in_the_terminals_cyan_or_magenta() {
        use ratatui::style::Color;

        let inks = super::SHEET.colors;
        for ink in [
            inks.text,
            inks.dim,
            inks.accent,
            inks.stale,
            inks.error,
            inks.needs_you,
            inks.working,
            inks.scheduled,
            inks.done,
            inks.stopped,
            inks.recurring,
            inks.unknown,
            inks.code,
            inks.keyword,
            inks.literal,
            inks.added,
            inks.rule,
            inks.dash,
            inks.band,
            inks.faint,
            inks.failed_dot,
            inks.question_band,
            inks.card_surface,
            inks.error_surface,
            inks.button,
            inks.button_lit,
            inks.thought,
            inks.box_text,
            inks.box_error,
            inks.box_running,
            inks.box_done,
            inks.box_failed,
            inks.add_row,
            inks.add_gutter,
            inks.add_word,
            inks.del_row,
            inks.del_gutter,
            inks.del_word,
        ] {
            for word in [
                Color::Cyan,
                Color::Magenta,
                Color::LightCyan,
                Color::LightMagenta,
            ] {
                assert_ne!(ink.c16, word, "{ink:?} draws in {word:?}");
            }
        }
    }

    /// The sheet marks the picked row with its band and the bold alone, so the row keeps its own
    /// ink and gains only the weight, and the band is the one plane it lifts: no panel fill, no
    /// band at sixteen colours, under mono or in an ASCII frame, where reverse video or the plain
    /// mark stands in for it.
    #[test]
    fn the_picked_row_keeps_its_ink_and_only_the_band_draws() {
        use crate::style::look::Surface;
        use ratatui::style::{Color, Style};

        let dark = Look::new(&SHEET, Tier::Rgb, false, false);
        assert_eq!(
            dark.role(|roles| roles.row_picked),
            Style::new().add_modifier(ratatui::style::Modifier::BOLD)
        );
        assert_eq!(dark.fill(Surface::Raised), None);
        assert_eq!(
            dark.fill(Surface::Selection),
            Some(Color::Rgb(0x2a, 0x27, 0x26))
        );
        assert_eq!(
            Look::new(&SHEET, Tier::C256, false, false).fill(Surface::Selection),
            Some(Color::Indexed(235))
        );
        // Sixteen colours and mono hold no band, so the picked row takes reverse video and no mark;
        // an ASCII frame in colour keeps its plain mark, since nothing else would name the row.
        for flat in [
            Look::new(&SHEET, Tier::C16, false, false),
            Look::new(&SHEET, Tier::Rgb, true, false),
        ] {
            assert_eq!(flat.fill(Surface::Selection), None);
            assert_eq!(flat.focus_mark(), " ");
            assert!(flat
                .role(|roles| roles.row_picked)
                .add_modifier
                .contains(ratatui::style::Modifier::REVERSED));
        }
        let ascii = Look::new(&SHEET, Tier::Rgb, false, true);
        assert_eq!(ascii.fill(Surface::Selection), None);
        assert_eq!(ascii.focus_mark(), ">");
        assert_eq!(dark.focus_mark(), " ", "the band names the row, not a mark");
    }

    /// The channels of a 256-table index in the cube or the grey ramp, which is every index the
    /// sheet's inks use, so a test can measure a colour the table holds. The first sixteen words
    /// are the terminal's own palette and measure nothing here.
    fn indexed_rgb(index: u8) -> (u8, u8, u8) {
        const LEVELS: [u8; 6] = [0, 95, 135, 175, 215, 255];
        match index {
            16..=231 => {
                let cube = index - 16;
                (
                    LEVELS[usize::from(cube / 36)],
                    LEVELS[usize::from((cube / 6) % 6)],
                    LEVELS[usize::from(cube % 6)],
                )
            }
            232..=255 => {
                let grey = 8 + (index - 232) * 10;
                (grey, grey, grey)
            }
            _ => panic!("the first sixteen words are the terminal's own palette"),
        }
    }

    /// The WCAG relative luminance of a colour the sheet holds, so a test can measure how well
    /// text reads on a ground rather than eyeball it.
    fn luminance(color: Color) -> f64 {
        let channel = |value: u8| {
            let s = f64::from(value) / 255.0;
            if s <= 0.03928 {
                s / 12.92
            } else {
                ((s + 0.055) / 1.055).powf(2.4)
            }
        };
        let (r, g, b) = match color {
            Color::Rgb(r, g, b) => (r, g, b),
            Color::Indexed(index) => indexed_rgb(index),
            other => panic!("the sheet holds no {other:?} to measure"),
        };
        0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
    }

    /// How well one colour reads on another: the WCAG contrast ratio, the measure the sheet
    /// holds its inks at 4.5:1 on a fill by.
    fn contrast(text: Color, ground: Color) -> f64 {
        let (a, b) = (luminance(text), luminance(ground));
        (a.max(b) + 0.05) / (a.min(b) + 0.05)
    }

    /// Each ground of a diff's changed lines keeps its designed value, draws where a ground can
    /// draw and holds text that reads on it. The code ink clears the page's 4.5:1 on all six
    /// grounds at both rich tiers, the added ink reads on the added row, gutter and word, and
    /// the error ink on the removed row and gutter. A changed word on a removed line draws in
    /// the code ink, because the error ink measures under 4.5:1 on that ground. At sixteen
    /// colours, under mono and in an ASCII frame no ground draws, as with the box grounds.
    #[test]
    fn diff_grounds_hold_text_that_reads_on_them() {
        let inks = super::SHEET.colors;
        for (name, ink, index, rgb) in [
            ("add_row", inks.add_row, 22, (0x2c, 0x34, 0x1f)),
            ("add_gutter", inks.add_gutter, 234, (0x21, 0x24, 0x18)),
            ("add_word", inks.add_word, 58, (0x47, 0x5c, 0x2f)),
            ("del_row", inks.del_row, 52, (0x37, 0x22, 0x1f)),
            ("del_gutter", inks.del_gutter, 234, (0x27, 0x1a, 0x18)),
            ("del_word", inks.del_word, 88, (0x5f, 0x35, 0x2f)),
        ] {
            assert_eq!(
                ink.c16,
                Color::Reset,
                "{name} draws a ground at sixteen colours"
            );
            assert_eq!(ink.c256, Color::Indexed(index), "{name} at 256 colours");
            assert_eq!(
                ink.rgb,
                Color::Rgb(rgb.0, rgb.1, rgb.2),
                "{name} at truecolor"
            );
        }

        for tier in [Tier::C256, Tier::Rgb] {
            let look = Look::new(&SHEET, tier, false, false);
            let code = look
                .role(|roles| roles.code_number)
                .fg
                .expect("the code ink draws");
            let added = look
                .role(|roles| roles.code_added)
                .fg
                .expect("the added ink draws");
            let error = look
                .role(|roles| roles.code_removed)
                .fg
                .expect("the error ink draws");
            let check = |name: &str, role: Role, text: &[Color]| {
                let ground = look
                    .ground(|_| role)
                    .unwrap_or_else(|| panic!("{name} draws no ground at {tier:?}"));
                let bg = ground
                    .bg
                    .unwrap_or_else(|| panic!("{name} carries no background at {tier:?}"));
                for fg in text {
                    let ratio = contrast(*fg, bg);
                    assert!(
                        ratio >= 4.5,
                        "{name} at {tier:?}: text on it reads at {ratio:.2}:1, under the page's 4.5:1"
                    );
                }
            };
            check("add_row", SHEET.roles.add_row, &[code, added]);
            check("add_gutter", SHEET.roles.add_gutter, &[code, added]);
            check("add_word", SHEET.roles.add_word, &[code, added]);
            check("del_row", SHEET.roles.del_row, &[code, error]);
            check("del_gutter", SHEET.roles.del_gutter, &[code, error]);
            check("del_word", SHEET.roles.del_word, &[code]);
        }

        for (tier, mono, ascii) in [
            (Tier::C16, false, false),
            (Tier::Rgb, true, false),
            (Tier::Rgb, false, true),
        ] {
            let look = Look::new(&SHEET, tier, mono, ascii);
            for (name, role) in [
                ("add_row", SHEET.roles.add_row),
                ("add_gutter", SHEET.roles.add_gutter),
                ("add_word", SHEET.roles.add_word),
                ("del_row", SHEET.roles.del_row),
                ("del_gutter", SHEET.roles.del_gutter),
                ("del_word", SHEET.roles.del_word),
            ] {
                assert!(
                    look.ground(|_| role).is_none(),
                    "{name} draws a ground at {tier:?} with mono {mono} and ascii {ascii}"
                );
            }
        }
    }
}
