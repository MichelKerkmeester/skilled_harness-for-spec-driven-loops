//! How bots-ui looks. One line per entry. Change a value, then see every component with
//! `cargo test -q --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test gallery -- --nocapture`.
//! A colour is a terminal word, idx(n) for the 256 table or hex("#rrggbb").
//!
//! The dark sheet's inks, roles and frame are written down in `design/DESIGN.md`, and the
//! `design_md` test fails when a dark ink here and the token table there disagree, so change both
//! together.

use super::look::*;

pub const SHEET: Sheet = Sheet {
    // Inks: the named colours every role draws in.
    // The dark page keeps its chrome neutral and spends colour on state alone, as the Orca agent
    // app does on the operator's own terminal: one orange for what waits on you, glyph and words
    // alike, yellow for work in progress, green for a finished run, red for a failure and blue
    // only for what points somewhere. Three greys carry text, secondary text and faint meta. The
    // sixteen-colour words stay the terminal's own and never name its cyan or magenta slot, which
    // the operator's palette draws as purple.
    colors: Inks {
        text: tiers(DEFAULT, idx(255), hex("#f0f0f0")),
        // Secondary text: inactive tabs, an unfocused pane's title, group headings and previews.
        // The light page darkens it.
        dim: tiers(DEFAULT, idx(145), hex("#acacac")),
        // The accent points somewhere: a link, the new-items divider, a prompt's rule and title.
        accent: tiers(BLUE, idx(33), hex("#4493f8")),
        stale: tiers(YELLOW, idx(178), hex("#eab308")),
        error: tiers(RED, idx(203), hex("#ff6568")),
        // What waits on you takes Claude orange, for its glyph and its words alike. At sixteen
        // colours it shares red with a failure, so its glyph and its weight tell the two apart.
        needs_you: tiers(RED, idx(173), hex("#d77757")),
        working: tiers(YELLOW, idx(220), hex("#facc15")),
        scheduled: tiers(DARK_GRAY, idx(245), hex("#8f8f8f")),
        done: tiers(GREEN, idx(36), hex("#10b981")),
        stopped: tiers(DARK_GRAY, idx(245), hex("#8f8f8f")),
        failed: tiers(RED, idx(203), hex("#ff6568")),
        recurring: tiers(DARK_GRAY, idx(245), hex("#8f8f8f")),
        unknown: DEFAULT,
        // The tile keeps its values for a sheet that bands it. The ruled frame draws no tile band.
        tile_ink: tiers(BLACK, idx(231), hex("#ffffff")),
        tile_band: tiers(DEFAULT, idx(239), hex("#505050")),
        // Inline code reads as the text on a faint fill, and a reserved word as the text in bold,
        // so no code colour drifts toward the purple the terminal's cyan and magenta draw.
        code: tiers(DEFAULT, idx(255), hex("#f0f0f0")),
        keyword: tiers(DEFAULT, idx(255), hex("#f0f0f0")),
        literal: tiers(GREEN, idx(121), hex("#86efac")),
        added: tiers(GREEN, idx(108), hex("#81b88b")),
        // The active tab stands on a soft grey pill with its words in the text ink.
        tab_ink: tiers(DEFAULT, idx(255), hex("#f0f0f0")),
        tab_fill: tiers(DEFAULT, idx(237), hex("#403e3d")),
        // The rules that frame the screen and the column between two panes, the operator's own
        // pane divider, far below the text so a rule never reads as words.
        rule: tiers(DARK_GRAY, idx(238), hex("#3f3f46")),
        // The dashed rules inside a prompt, in the rule's grey.
        dash: tiers(DARK_GRAY, idx(238), hex("#3f3f46")),
        // The band behind the operator's own turn. The sixteen words hold no grey fill, so that
        // tier draws no band and the mark in front of the turn carries it alone.
        band: tiers(DEFAULT, idx(237), hex("#373737")),
        // Times, meta and the words beside a key: the quietest grey that still clears 4.5:1.
        faint: tiers(DARK_GRAY, idx(245), hex("#8f8f8f")),
        // The dot in front of a failed run, a deeper red than its word.
        failed_dot: tiers(RED, idx(203), hex("#ef4444")),
        // The Inbox count is a solid orange badge with dark words. The sixteen words hold no
        // orange fill, so that tier draws the count as bold red words.
        badge: tiers(DEFAULT, idx(173), hex("#d77757")),
        badge_ink: tiers(RED, idx(233), hex("#141110")),
        // The faint fill behind inline code.
        hover: tiers(DEFAULT, idx(234), hex("#211e1d")),
    },

    // Roles: the ink a part is drawn in, then its weights.
    // The dark page draws no focus colour on its chrome: every rule is the one grey, the title of
    // the pane that holds the keys is bold text and every other title secondary, and the picked
    // row stands on a soft band with its name in bold, never in a colour.
    roles: Roles {
        app_title: role(Text).bold(),
        flag_failed: role(Error),
        flag_stale: role(Stale),
        tab: role(Dim).dim16(),
        tab_active: role(Text).bold(),
        // The active tab stands on a grey pill, and in reverse where the tier holds no fill.
        tab_chip: role(TabInk).on(TabFill).bold().reversed16(),
        tab_count: role(BadgeInk).on(Badge).bold(),
        pane_rule: role(Rule).dim16(),
        pane_rule_focus: role(Rule).dim16(),
        pane_title_focus: role(Text).bold(),
        footer_key: role(Dim).dim16(),
        // No band behind the picked bot's tile: the label is bracketed and bold.
        tile_selected: role(Text).bold(),
        pane_title: role(Dim),
        divider: role(Rule).dim16(),
        // A group heading is secondary and regular, so the names under it lead.
        group_heading: role(Dim),
        row: role(Text),
        row_closed: role(Dim).dim(),
        row_meta: role(Faint),
        tile: role(Dim),
        row_selected: on_top().bold(), // no ink: it patches the row it lies on
        row_band: on_top().bold(),     // no ink: the selection surface fills its band
        selection: on_top().reversed(), // no ink: it patches the cells it lies on
        detail: role(Text),
        mark_needs_you: role(NeedsYou).bold16(),
        mark_working: role(Working),
        mark_scheduled: role(Scheduled),
        mark_done: role(Done),
        mark_done_unseen: role(Done).bold(),
        mark_stopped: role(Stopped),
        mark_failed: role(FailedDot),
        mark_recurring: role(Recurring),
        mark_unknown: role(Unknown),
        turn_text: role(Text),
        turn_failed: role(Error),
        composer_frame: role(Rule).dim16(),
        // The operator's turn opens on a grey mark, its words white on the band.
        turn_bar: role(Dim).dim16(),
        composer: role(Text),
        composer_rule: role(Dim).dim16(),
        composer_rule_typing: role(Text).bold(),
        hint: role(Dim).dim16(),
        note: role(Text),
        status: role(Text),
        status_failed: role(Text),
        footer: role(Faint),
        panel: role(Text),
        panel_rule: role(Accent).bold(),
        panel_sending: role(Dim).dim16(),
        panel_refused: role(Error),
        md_bold: role(Text).bold(),
        md_italic: role(Text).italic(),
        md_code: role(Code).on(Hover),
        md_heading: role(Text).bold().underlined(),
        md_bullet: role(Dim).dim16(),
        md_block: role(Text),
        code_keyword: role(Keyword).bold(),
        code_string: role(Literal),
        code_comment: role(Dim).italic(),
        code_number: role(Code),
        code_added: role(Added),
        code_removed: role(Error),
        // The band and the bold mark the picked row, so its words keep their own ink and take
        // the bold alone, which mono keeps.
        row_picked: on_top().bold(),
        turn_band: role(Text).on(Band),
        panel_dash: role(Dash).dim16(),
        // The step of a working send takes the spinner's yellow.
        working_verb: role(Working),
    },

    // Glyphs: the glyph, then its --ascii stand-in.
    glyphs: Glyphs {
        // A question mark for what waits on you, a dot for a failure: the two share red at sixteen
        // colours, so the glyph keeps them apart.
        needs_you: glyph("?", "!"),
        working: glyph("◑", "*"),
        scheduled: glyph("◌", "o"),
        done: glyph("✓", "+"),
        stopped: glyph("⊘", "-"),
        failed: glyph("●", "x"),
        recurring: glyph("↻", "r"),
        unknown: glyph("◇", "?"),
        focus_mark: glyph("❯", ">"),
        overlay_mark: glyph("❯", ">"),
        composer_prompt: glyph("❯", ">"),
        reply: glyph("⏺", "+"),
        rule: glyph("─", "-"),
        divider: glyph("│", "|"),
        separator: glyph("·", "-"),
        nested: glyph("⎿", "\\"),
        arrow_to: glyph("→", ">"),
        arrow_up: glyph("↑", "^"),
        arrow_down: glyph("↓", "v"),
        ellipsis: glyph("…", "..."),
        list_bullet: glyph("◦", "-"),
        quote_bar: glyph("▎", "|"),
        idle: glyph("○", "."),
        fold_closed: glyph("▸", "+"),
        fold_open: glyph("▾", "-"),
        corner_top_left: glyph("╭", "+"),
        corner_top_right: glyph("╮", "+"),
        corner_bottom_left: glyph("╰", "+"),
        corner_bottom_right: glyph("╯", "+"),
        // Nerd Font icons, drawn only under --nerd-font. Each is an icon alone, so a terminal
        // without the font and every ASCII frame draw nothing in its place.
        bot: icon("\u{f06a9}"),
        branch: icon("\u{e0a0}"),
        turn_mark: glyph("❯", ">"),
        dash: glyph("╌", "-"),
    },

    // Spinner: the working mark's frames, then their --ascii stand-ins.
    spinner: Frames {
        frames: &["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"],
        stand_ins: &["|", "/", "-", "\\"],
    },

    borders: Borders { panel: PLAIN },

    structure: Structure::Ruled,

    // Spacing: column widths, read by drawing only. Sizes the keys read are in metrics.rs.
    spacing: Spacing {
        chat_detail_label: 13,
        palette_name: 9,
    },

    // Surfaces: one fill and five inks per plane. The fills are fixed greys, so a terminal
    // that reports its background can replace them with fills derived from the page it draws on.
    // Each ink is lifted on its fill so it keeps 4.5:1 against it.
    surfaces: Surfaces {
        dark: PairSet {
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
            // The picked row stands on a soft warm grey, darker than the active tab's pill so the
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
        light: PairSet {
            chrome: pair(
                tiers(DEFAULT, idx(255), hex("#efeeeb")),
                tiers(DEFAULT, idx(234), hex("#1f1e1c")),
                tiers(DEFAULT, idx(59), hex("#5f5d58")),
                tiers(DEFAULT, idx(95), hex("#9a4a28")),
                tiers(DEFAULT, idx(234), hex("#1f1e1c")),
                tiers(DEFAULT, idx(88), hex("#a8221a")),
            ),
            raised: pair(
                tiers(DEFAULT, idx(254), hex("#e7e6e1")),
                tiers(DEFAULT, idx(234), hex("#1f1e1c")),
                tiers(DEFAULT, idx(59), hex("#5f5d58")),
                tiers(DEFAULT, idx(95), hex("#944726")),
                tiers(DEFAULT, idx(234), hex("#1f1e1c")),
                tiers(DEFAULT, idx(88), hex("#a32119")),
            ),
            selection: pair(
                tiers(DEFAULT, idx(188), hex("#dcdad3")),
                tiers(DEFAULT, idx(234), hex("#1f1e1c")),
                tiers(DEFAULT, idx(238), hex("#4f4d49")),
                tiers(DEFAULT, idx(95), hex("#8a4223")),
                tiers(DEFAULT, idx(234), hex("#1f1e1c")),
                tiers(DEFAULT, idx(88), hex("#981f18")),
            ),
        },
    },
};

/// The dark-page pairs the boxed light sheet keeps for a light theme forced onto a dark terminal,
/// so the dark page's palette never reaches the light theme.
const BOXED_DARK_PAIRS: PairSet = PairSet {
    chrome: pair(
        tiers(DEFAULT, idx(236), hex("#303030")),
        tiers(DEFAULT, idx(231), hex("#ffffff")),
        tiers(DEFAULT, idx(248), hex("#a8a8a8")),
        tiers(DEFAULT, idx(173), hex("#e08a6d")),
        tiers(DEFAULT, idx(147), hex("#b1b9f9")),
        tiers(DEFAULT, idx(210), hex("#ff8095")),
    ),
    raised: pair(
        tiers(DEFAULT, idx(235), hex("#262626")),
        tiers(DEFAULT, idx(231), hex("#ffffff")),
        tiers(DEFAULT, idx(248), hex("#a8a8a8")),
        tiers(DEFAULT, idx(173), hex("#e08a6d")),
        tiers(DEFAULT, idx(147), hex("#b1b9f9")),
        tiers(DEFAULT, idx(210), hex("#ff8095")),
    ),
    // The picked row stands on the theme's message grey, one step below the active tab's
    // chip so the two never read alike, and its inks lift to clear it.
    selection: pair(
        tiers(DEFAULT, idx(237), hex("#373737")),
        tiers(DEFAULT, idx(231), hex("#ffffff")),
        tiers(DEFAULT, idx(250), hex("#bcbcbc")),
        tiers(DEFAULT, idx(174), hex("#eb9a7d")),
        tiers(DEFAULT, idx(153), hex("#c3c9fb")),
        tiers(DEFAULT, idx(211), hex("#ff94a6")),
    ),
};

// Dark: the system sheet as written, which is chosen for a dark page.
pub const DARK: Sheet = SHEET;

// Light: the sheet for a light background, in Claude's day palette. The same roles take darker
// inks, because the white and pale inks of the dark page vanish on a light one: warm ink for focus,
// a warm mid grey for quiet text and work, deepened clay for what waits on you, a warm red for a
// failure, ochre for a stale reading and a light warm chip for the active tab. It keeps the boxed
// frame: each pane in its own rounded rule, the focused one in the accent, a band under the picked
// row and a raised fill under a panel. The ruled frame and the roles below are the dark page's.
pub const LIGHT: Sheet = Sheet {
    colors: Inks {
        text: DEFAULT,
        dim: tiers(BLACK, idx(242), hex("#6b6963")),
        scheduled: tiers(BLACK, idx(242), hex("#6b6963")),
        done: tiers(BLACK, idx(242), hex("#6b6963")),
        stopped: tiers(BLACK, idx(242), hex("#6b6963")),
        recurring: tiers(BLACK, idx(242), hex("#6b6963")),
        accent: tiers(BLUE, idx(233), hex("#121212")),
        working: tiers(BLUE, idx(242), hex("#6b6963")),
        needs_you: tiers(YELLOW, idx(130), hex("#a8502c")),
        error: tiers(RED, idx(124), hex("#b3261e")),
        failed: tiers(RED, idx(124), hex("#b3261e")),
        tile_ink: tiers(BLACK, idx(233), hex("#121212")),
        tile_band: tiers(DEFAULT, idx(254), hex("#e7e6e1")),
        code: tiers(CYAN, idx(233), hex("#121212")),
        keyword: tiers(MAGENTA, idx(239), hex("#6b4f2a")),
        literal: tiers(GREEN, idx(240), hex("#5c5a55")),
        added: tiers(GREEN, idx(58), hex("#6b5a2a")),
        tab_fill: tiers(DEFAULT, idx(254), hex("#e7e6e1")),
        tab_ink: tiers(DEFAULT, idx(233), hex("#121212")),
        stale: tiers(MAGENTA, idx(94), hex("#8a5a17")),
        // The boxed frame draws none of these three, so they hold values of the day palette only
        // to keep the sheet whole.
        rule: tiers(BLACK, idx(242), hex("#6b6963")),
        dash: tiers(DEFAULT, idx(254), hex("#e7e6e1")),
        band: tiers(DEFAULT, idx(254), hex("#e7e6e1")),
        ..SHEET.colors
    },
    roles: Roles {
        tab_active: role(Text).bold(),
        tab_chip: role(TabInk).on(TabFill).bold().reversed16(),
        pane_rule: role(Dim).dim16(),
        pane_rule_focus: role(Accent),
        pane_title_focus: role(Accent).bold(),
        footer_key: role(Accent).bold(),
        tile_selected: role(TileInk).on(TileBand).bold(),
        pane_title: role(Text),
        divider: role(Dim).dim16(),
        composer_frame: role(Accent),
        turn_bar: role(Accent),
        composer_rule_typing: role(Accent).bold(),
        // The band marks the picked row, so its words keep their own ink.
        row_picked: on_top(),
        // The operator's turn stands behind the accent bar with no band.
        turn_band: on_top(),
        panel_dash: role(Dim).dim16(),
        working_verb: role(Dim).dim16(),
        tab_count: role(NeedsYou).bold(),
        group_heading: role(Text).bold(),
        row_meta: role(Dim).dim16(),
        mark_scheduled: role(Scheduled).dim16(),
        mark_done: role(Done).dim16(),
        mark_stopped: role(Stopped).dim16(),
        mark_failed: role(Failed),
        mark_recurring: role(Recurring).dim16(),
        footer: role(Dim).dim16(),
        md_code: role(Code),
        code_keyword: role(Keyword),
        ..SHEET.roles
    },
    glyphs: Glyphs {
        reply: glyph("●", "+"),
        turn_mark: glyph("▎", "|"),
        needs_you: glyph("●", "!"),
        failed: glyph("✗", "x"),
        unknown: glyph("?", "?"),
        ..SHEET.glyphs
    },
    structure: Structure::Boxed,
    surfaces: Surfaces {
        dark: BOXED_DARK_PAIRS,
        ..SHEET.surfaces
    },
    ..SHEET
};

/// The sheet a theme draws with on the page the terminal reported. The system theme follows the
/// page, so its pale dark-page inks never land on a light background, and silence reads as dark.
/// Mono draws the system sheet, because the look drops its every colour after the sheet is read.
pub const fn sheet_for(name: ThemeName, page: Polarity) -> &'static Sheet {
    match (name, page) {
        (ThemeName::System, Polarity::Light) | (ThemeName::Light, _) => &LIGHT,
        (ThemeName::System, Polarity::Dark) | (ThemeName::Mono, _) => &SHEET,
        (ThemeName::Dark, _) => &DARK,
    }
}

// ───────────────────────────────────────────────────────────────────
// TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use unicode_width::UnicodeWidthStr;

    use super::SHEET;
    use crate::style::look::{Glyph, Glyphs, Look, Role, Roles, Tier};

    /// Every glyph line of the sheet with its name, so a sweep cannot miss one.
    fn every_glyph() -> [(&'static str, Glyph); 33] {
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
            overlay_mark,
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
            quote_bar,
            idle,
            fold_closed,
            fold_open,
            corner_top_left,
            corner_top_right,
            corner_bottom_left,
            corner_bottom_right,
            bot,
            branch,
            turn_mark,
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
            ("overlay_mark", overlay_mark),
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
            ("quote_bar", quote_bar),
            ("idle", idle),
            ("fold_closed", fold_closed),
            ("fold_open", fold_open),
            ("corner_top_left", corner_top_left),
            ("corner_top_right", corner_top_right),
            ("corner_bottom_left", corner_bottom_left),
            ("corner_bottom_right", corner_bottom_right),
            ("bot", bot),
            ("branch", branch),
            ("turn_mark", turn_mark),
            ("dash", dash),
        ]
    }

    /// Every role line of the sheet with its name, so a sweep cannot miss one.
    fn every_role() -> [(&'static str, Role); 64] {
        let Roles {
            app_title,
            flag_failed,
            flag_stale,
            tab,
            tab_active,
            tab_chip,
            tab_count,
            pane_rule,
            pane_rule_focus,
            pane_title_focus,
            footer_key,
            tile_selected,
            pane_title,
            divider,
            group_heading,
            row,
            row_closed,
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
            mark_done_unseen,
            mark_stopped,
            mark_failed,
            mark_recurring,
            mark_unknown,
            turn_text,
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
            panel_sending,
            panel_refused,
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
            working_verb,
        } = SHEET.roles;
        [
            ("app_title", app_title),
            ("flag_failed", flag_failed),
            ("flag_stale", flag_stale),
            ("tab", tab),
            ("tab_active", tab_active),
            ("tab_chip", tab_chip),
            ("tab_count", tab_count),
            ("pane_rule", pane_rule),
            ("pane_rule_focus", pane_rule_focus),
            ("pane_title_focus", pane_title_focus),
            ("footer_key", footer_key),
            ("tile_selected", tile_selected),
            ("pane_title", pane_title),
            ("divider", divider),
            ("group_heading", group_heading),
            ("row", row),
            ("row_closed", row_closed),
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
            ("mark_done_unseen", mark_done_unseen),
            ("mark_stopped", mark_stopped),
            ("mark_failed", mark_failed),
            ("mark_recurring", mark_recurring),
            ("mark_unknown", mark_unknown),
            ("turn_text", turn_text),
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
            ("panel_sending", panel_sending),
            ("panel_refused", panel_refused),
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
            ("working_verb", working_verb),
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
            if name == "ellipsis" {
                // `clip` measures the ellipsis, so its stand-in is the three dots it draws.
                assert_eq!(chars, 3, "the ellipsis stand-in {:?}", glyph.stand_in);
            } else {
                assert_eq!(
                    chars, 1,
                    "the {} stand-in {:?} is {chars} characters",
                    name, glyph.stand_in
                );
            }
        }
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

    /// The dark page keeps its chrome neutral and spends colour on state: the three greys of its
    /// text, Claude orange for what waits, yellow for work, green for a finished run, blue for
    /// what points somewhere and the rule and band greys of its frame. A line that drifts fails
    /// here with the ink's name.
    #[test]
    fn dark_page_inks_hold_the_agent_app_roles() {
        use ratatui::style::Color;

        let inks = super::SHEET.colors;
        for (name, ink, c256, rgb) in [
            ("text", inks.text, 255, (0xf0, 0xf0, 0xf0)),
            ("dim", inks.dim, 145, (0xac, 0xac, 0xac)),
            ("faint", inks.faint, 245, (0x8f, 0x8f, 0x8f)),
            ("scheduled", inks.scheduled, 245, (0x8f, 0x8f, 0x8f)),
            ("done", inks.done, 36, (0x10, 0xb9, 0x81)),
            ("stopped", inks.stopped, 245, (0x8f, 0x8f, 0x8f)),
            ("recurring", inks.recurring, 245, (0x8f, 0x8f, 0x8f)),
            ("accent", inks.accent, 33, (0x44, 0x93, 0xf8)),
            ("needs_you", inks.needs_you, 173, (0xd7, 0x77, 0x57)),
            ("working", inks.working, 220, (0xfa, 0xcc, 0x15)),
            ("failed", inks.failed, 203, (0xff, 0x65, 0x68)),
            ("failed_dot", inks.failed_dot, 203, (0xef, 0x44, 0x44)),
            ("badge", inks.badge, 173, (0xd7, 0x77, 0x57)),
            ("tab_fill", inks.tab_fill, 237, (0x40, 0x3e, 0x3d)),
            ("rule", inks.rule, 238, (0x3f, 0x3f, 0x46)),
            ("dash", inks.dash, 238, (0x3f, 0x3f, 0x46)),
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
            inks.failed,
            inks.recurring,
            inks.unknown,
            inks.tile_ink,
            inks.tile_band,
            inks.code,
            inks.keyword,
            inks.literal,
            inks.added,
            inks.tab_ink,
            inks.tab_fill,
            inks.rule,
            inks.dash,
            inks.band,
            inks.faint,
            inks.failed_dot,
            inks.badge,
            inks.badge_ink,
            inks.hover,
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

    /// The system theme follows the page the terminal reported, so the pale inks of the dark page
    /// never land on a light one. Silence reads as dark, and Mono keeps the system sheet.
    #[test]
    fn system_theme_takes_the_sheet_for_its_page() {
        use super::{sheet_for, DARK, LIGHT};
        use crate::style::look::{Polarity, ThemeName};

        for (name, page, want) in [
            (ThemeName::System, Polarity::Dark, SHEET.colors),
            (ThemeName::System, Polarity::Light, LIGHT.colors),
            (ThemeName::Mono, Polarity::Light, SHEET.colors),
            (ThemeName::Dark, Polarity::Light, DARK.colors),
            (ThemeName::Light, Polarity::Dark, LIGHT.colors),
        ] {
            assert_eq!(
                sheet_for(name, page).colors,
                want,
                "{name:?} on a {page:?} page"
            );
        }
        assert_ne!(
            LIGHT.colors, SHEET.colors,
            "the light page has inks of its own"
        );
    }

    /// The dark page draws the ruled frame and the light page keeps the boxed one, so a change to
    /// the dark look never reaches a light terminal.
    #[test]
    fn the_dark_page_is_ruled_and_the_light_page_boxed() {
        use super::{DARK, LIGHT};
        use crate::style::look::Structure;

        assert_eq!(SHEET.structure, Structure::Ruled, "the system sheet");
        assert_eq!(DARK.structure, Structure::Ruled, "the dark theme");
        assert_eq!(LIGHT.structure, Structure::Boxed, "the light theme");
    }

    /// The ruled sheet marks the picked row with its band and the bold alone, so the row keeps
    /// its own ink and gains only the weight, and the band is the one plane it lifts: no panel fill, no band at sixteen
    /// colours, under mono or in an ASCII frame. The light sheet, which bands its picked row,
    /// leaves the row's ink alone too.
    #[test]
    fn the_picked_row_keeps_its_ink_and_only_the_ruled_band_draws() {
        use super::LIGHT;
        use crate::style::look::Surface;
        use ratatui::style::{Color, Style};

        let dark = Look::new(&SHEET, Tier::Rgb, false, false);
        let light = Look::new(&LIGHT, Tier::Rgb, false, false);
        assert_eq!(
            dark.role(|roles| roles.row_picked),
            Style::new().add_modifier(ratatui::style::Modifier::BOLD)
        );
        assert_eq!(light.role(|roles| roles.row_picked), Style::new());
        assert!(!dark.surfaces(), "the ruled sheet lifts no panel");
        assert_eq!(dark.fill(Surface::Raised), None);
        assert_eq!(
            dark.fill(Surface::Selection),
            Some(Color::Rgb(0x2a, 0x27, 0x26))
        );
        assert_eq!(
            Look::new(&SHEET, Tier::C256, false, false).fill(Surface::Selection),
            Some(Color::Indexed(235))
        );
        for flat in [
            Look::new(&SHEET, Tier::C16, false, false),
            Look::new(&SHEET, Tier::Rgb, true, false),
            Look::new(&SHEET, Tier::Rgb, false, true),
        ] {
            assert_eq!(flat.fill(Surface::Selection), None);
            assert_eq!(flat.focus_mark(), flat.glyph(|glyphs| glyphs.focus_mark));
        }
        assert_eq!(dark.focus_mark(), " ", "the band names the row, not a mark");
        assert_eq!(light.focus_mark(), "❯", "the light sheet keeps its mark");
    }
}
