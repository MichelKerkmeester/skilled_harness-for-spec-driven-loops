// ───────────────────────────────────────────────────────────────────
// MODULE: Sheet Lines
// ───────────────────────────────────────────────────────────────────

//! The lines of the sheet, named once for the tests that read them.
//!
//! The gallery sweep proves that a drawn frame reads each line, and the token export
//! writes each line as a value, so both tests read the same lists and the two
//! readings cannot drift apart.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::fmt::Debug;

use bots_tui::style::look::{Colour, Glyph, Glyphs, Inks, Role, Roles, Spacing};
use bots_tui::style::sheet::SHEET;

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/// One line of a sheet struct: the name a failure reads, the value the sheet holds and the pick
/// that reaches that one line.
pub type Line<T, S> = (&'static str, T, fn(&mut S) -> &mut T);

// ───────────────────────────────────────────────────────────────────
// 3. LINES
// ───────────────────────────────────────────────────────────────────

/// Fails when a pick reaches a line other than the value beside it, so a copy that moves one line
/// cannot quietly move a second.
fn pick_reaches<T: Copy + Debug + PartialEq, S: Copy>(lines: &[Line<T, S>], sheet: S) {
    for (name, value, pick) in lines {
        let mut copy = sheet;
        assert_eq!(
            *pick(&mut copy),
            *value,
            "the {name} pick reaches its own line"
        );
    }
}

/// Every ink line of the sheet, destructured so an ink the sheet gains fails to compile here.
pub fn every_ink() -> [Line<Colour, Inks>; 30] {
    let Inks {
        text,
        dim,
        accent,
        stale,
        error,
        needs_you,
        working,
        scheduled,
        done,
        stopped,
        recurring,
        unknown,
        code,
        keyword,
        literal,
        added,
        rule,
        // The day heading no longer draws dashed rules, so the one role reading this ink moves no
        // cell. A change that paints with it adds its line to the array below.
        dash: _,
        band,
        faint,
        failed_dot,
        hover,
        question_band,
        // Fills no role reads yet: no drawn state moves under them, so the reach sweep cannot see
        // them. The change that paints with one adds its line to the array below.
        card_surface: _,
        error_surface: _,
        button,
        button_lit,
        thought,
        box_text,
        box_error,
        box_running,
        box_done,
        box_failed,
        // The grounds of changed lines: no page draws them yet.
        add_row: _,
        add_gutter: _,
        add_word: _,
        del_row: _,
        del_gutter: _,
        del_word: _,
    } = SHEET.colors;
    let lines: [Line<Colour, Inks>; 30] = [
        ("text", text, |inks| &mut inks.text),
        ("dim", dim, |inks| &mut inks.dim),
        ("accent", accent, |inks| &mut inks.accent),
        ("stale", stale, |inks| &mut inks.stale),
        ("error", error, |inks| &mut inks.error),
        ("needs_you", needs_you, |inks| &mut inks.needs_you),
        ("working", working, |inks| &mut inks.working),
        ("scheduled", scheduled, |inks| &mut inks.scheduled),
        ("done", done, |inks| &mut inks.done),
        ("stopped", stopped, |inks| &mut inks.stopped),
        ("recurring", recurring, |inks| &mut inks.recurring),
        ("unknown", unknown, |inks| &mut inks.unknown),
        ("code", code, |inks| &mut inks.code),
        ("keyword", keyword, |inks| &mut inks.keyword),
        ("literal", literal, |inks| &mut inks.literal),
        ("added", added, |inks| &mut inks.added),
        ("rule", rule, |inks| &mut inks.rule),
        ("band", band, |inks| &mut inks.band),
        ("question_band", question_band, |inks| {
            &mut inks.question_band
        }),
        ("faint", faint, |inks| &mut inks.faint),
        ("failed_dot", failed_dot, |inks| &mut inks.failed_dot),
        ("hover", hover, |inks| &mut inks.hover),
        ("button", button, |inks| &mut inks.button),
        ("button_lit", button_lit, |inks| &mut inks.button_lit),
        ("thought", thought, |inks| &mut inks.thought),
        ("box_text", box_text, |inks| &mut inks.box_text),
        ("box_error", box_error, |inks| &mut inks.box_error),
        ("box_running", box_running, |inks| &mut inks.box_running),
        ("box_done", box_done, |inks| &mut inks.box_done),
        ("box_failed", box_failed, |inks| &mut inks.box_failed),
    ];
    pick_reaches(&lines, SHEET.colors);
    lines
}

/// Every role line of the sheet, destructured so a role the sheet gains fails to compile here.
pub fn every_role() -> [Line<Role, Roles>; 67] {
    let Roles {
        app_title,
        flag_failed,
        flag_stale,
        flag_bypass,
        pane_rule,
        pane_rule_focus,
        pane_title_focus,
        // The panel screen's row hint and filter word read this role, and no gallery entry draws
        // that screen, so the sweep cannot see it. An entry that draws one adds its line back.
        footer_key: _,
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
        // The panel screen's hint words, an overlay's key line and the status bar's whole-fit
        // label read this role, and no gallery entry draws any of them. An entry that draws one
        // adds its line back.
        footer: _,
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
        // The day heading no longer draws dashed rules, this role's only draw. A change that
        // paints with it adds its line to the array below.
        panel_dash: _,
        thought,
        box_text,
        box_error,
        box_running,
        box_done,
        box_failed,
        // The grounds of changed lines: no page draws them yet.
        add_row: _,
        add_gutter: _,
        add_word: _,
        del_row: _,
        del_gutter: _,
        del_word: _,
        word_changed,
    } = SHEET.roles;
    let lines: [Line<Role, Roles>; 67] = [
        ("app_title", app_title, |roles| &mut roles.app_title),
        ("flag_failed", flag_failed, |roles| &mut roles.flag_failed),
        ("flag_stale", flag_stale, |roles| &mut roles.flag_stale),
        ("flag_bypass", flag_bypass, |roles| &mut roles.flag_bypass),
        ("pane_rule", pane_rule, |roles| &mut roles.pane_rule),
        ("pane_rule_focus", pane_rule_focus, |roles| {
            &mut roles.pane_rule_focus
        }),
        ("pane_title_focus", pane_title_focus, |roles| {
            &mut roles.pane_title_focus
        }),
        ("footer_mode", footer_mode, |roles| &mut roles.footer_mode),
        ("footer_mode_review", footer_mode_review, |roles| {
            &mut roles.footer_mode_review
        }),
        ("footer_mode_flat", footer_mode_flat, |roles| {
            &mut roles.footer_mode_flat
        }),
        ("footer_key_primary", footer_key_primary, |roles| {
            &mut roles.footer_key_primary
        }),
        ("footer_key_plain", footer_key_plain, |roles| {
            &mut roles.footer_key_plain
        }),
        ("footer_key_secondary", footer_key_secondary, |roles| {
            &mut roles.footer_key_secondary
        }),
        ("pane_title", pane_title, |roles| &mut roles.pane_title),
        ("divider", divider, |roles| &mut roles.divider),
        ("group_heading", group_heading, |roles| {
            &mut roles.group_heading
        }),
        ("day_heading", day_heading, |roles| &mut roles.day_heading),
        ("row", row, |roles| &mut roles.row),
        ("row_meta", row_meta, |roles| &mut roles.row_meta),
        ("tile", tile, |roles| &mut roles.tile),
        ("row_selected", row_selected, |roles| {
            &mut roles.row_selected
        }),
        ("row_band", row_band, |roles| &mut roles.row_band),
        ("selection", selection, |roles| &mut roles.selection),
        ("detail", detail, |roles| &mut roles.detail),
        ("mark_needs_you", mark_needs_you, |roles| {
            &mut roles.mark_needs_you
        }),
        ("mark_working", mark_working, |roles| {
            &mut roles.mark_working
        }),
        ("mark_scheduled", mark_scheduled, |roles| {
            &mut roles.mark_scheduled
        }),
        ("mark_done", mark_done, |roles| &mut roles.mark_done),
        ("mark_stopped", mark_stopped, |roles| {
            &mut roles.mark_stopped
        }),
        ("mark_failed", mark_failed, |roles| &mut roles.mark_failed),
        ("mark_recurring", mark_recurring, |roles| {
            &mut roles.mark_recurring
        }),
        ("mark_unknown", mark_unknown, |roles| {
            &mut roles.mark_unknown
        }),
        ("turn_text", turn_text, |roles| &mut roles.turn_text),
        ("turn_head", turn_head, |roles| &mut roles.turn_head),
        ("turn_failed", turn_failed, |roles| &mut roles.turn_failed),
        ("composer_frame", composer_frame, |roles| {
            &mut roles.composer_frame
        }),
        ("turn_bar", turn_bar, |roles| &mut roles.turn_bar),
        ("composer", composer, |roles| &mut roles.composer),
        ("composer_rule", composer_rule, |roles| {
            &mut roles.composer_rule
        }),
        ("composer_rule_typing", composer_rule_typing, |roles| {
            &mut roles.composer_rule_typing
        }),
        ("hint", hint, |roles| &mut roles.hint),
        ("note", note, |roles| &mut roles.note),
        ("status", status, |roles| &mut roles.status),
        ("status_failed", status_failed, |roles| {
            &mut roles.status_failed
        }),
        ("panel", panel, |roles| &mut roles.panel),
        ("panel_rule", panel_rule, |roles| &mut roles.panel_rule),
        ("md_bold", md_bold, |roles| &mut roles.md_bold),
        ("md_italic", md_italic, |roles| &mut roles.md_italic),
        ("md_code", md_code, |roles| &mut roles.md_code),
        ("md_heading", md_heading, |roles| &mut roles.md_heading),
        ("md_bullet", md_bullet, |roles| &mut roles.md_bullet),
        ("md_block", md_block, |roles| &mut roles.md_block),
        ("code_keyword", code_keyword, |roles| {
            &mut roles.code_keyword
        }),
        ("code_string", code_string, |roles| &mut roles.code_string),
        ("code_comment", code_comment, |roles| {
            &mut roles.code_comment
        }),
        ("code_number", code_number, |roles| &mut roles.code_number),
        ("code_added", code_added, |roles| &mut roles.code_added),
        ("code_removed", code_removed, |roles| {
            &mut roles.code_removed
        }),
        ("row_picked", row_picked, |roles| &mut roles.row_picked),
        ("turn_band", turn_band, |roles| &mut roles.turn_band),
        ("thought", thought, |roles| &mut roles.thought),
        ("box_text", box_text, |roles| &mut roles.box_text),
        ("box_error", box_error, |roles| &mut roles.box_error),
        ("box_running", box_running, |roles| &mut roles.box_running),
        ("box_done", box_done, |roles| &mut roles.box_done),
        ("box_failed", box_failed, |roles| &mut roles.box_failed),
        ("word_changed", word_changed, |roles| {
            &mut roles.word_changed
        }),
    ];
    pick_reaches(&lines, SHEET.roles);
    lines
}

/// Every glyph line of the sheet, destructured so a glyph the sheet gains fails to compile here.
pub fn every_glyph() -> [Line<Glyph, Glyphs>; 25] {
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
        // The meta line's arrow no longer draws, so the sweep cannot see this glyph or its
        // stand-in. A change that paints with it adds its line back.
        arrow_to: _,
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
        // The day heading no longer draws dashed rules, so the sweep cannot see this glyph or its
        // stand-in. A change that paints with it adds its line back.
        dash: _,
    } = SHEET.glyphs;
    let lines: [Line<Glyph, Glyphs>; 25] = [
        ("needs_you", needs_you, |glyphs| &mut glyphs.needs_you),
        ("working", working, |glyphs| &mut glyphs.working),
        ("scheduled", scheduled, |glyphs| &mut glyphs.scheduled),
        ("done", done, |glyphs| &mut glyphs.done),
        ("stopped", stopped, |glyphs| &mut glyphs.stopped),
        ("failed", failed, |glyphs| &mut glyphs.failed),
        ("recurring", recurring, |glyphs| &mut glyphs.recurring),
        ("unknown", unknown, |glyphs| &mut glyphs.unknown),
        ("focus_mark", focus_mark, |glyphs| &mut glyphs.focus_mark),
        ("composer_prompt", composer_prompt, |glyphs| {
            &mut glyphs.composer_prompt
        }),
        ("reply", reply, |glyphs| &mut glyphs.reply),
        ("rule", rule, |glyphs| &mut glyphs.rule),
        ("divider", divider, |glyphs| &mut glyphs.divider),
        ("separator", separator, |glyphs| &mut glyphs.separator),
        ("nested", nested, |glyphs| &mut glyphs.nested),
        ("arrow_up", arrow_up, |glyphs| &mut glyphs.arrow_up),
        ("arrow_down", arrow_down, |glyphs| &mut glyphs.arrow_down),
        ("ellipsis", ellipsis, |glyphs| &mut glyphs.ellipsis),
        ("list_bullet", list_bullet, |glyphs| &mut glyphs.list_bullet),
        ("accent_bullet", accent_bullet, |glyphs| {
            &mut glyphs.accent_bullet
        }),
        ("queued_arrow", queued_arrow, |glyphs| {
            &mut glyphs.queued_arrow
        }),
        ("quote_bar", quote_bar, |glyphs| &mut glyphs.quote_bar),
        ("idle", idle, |glyphs| &mut glyphs.idle),
        ("fold_closed", fold_closed, |glyphs| &mut glyphs.fold_closed),
        ("fold_open", fold_open, |glyphs| &mut glyphs.fold_open),
    ];
    pick_reaches(&lines, SHEET.glyphs);
    lines
}

/// Every column width of the sheet, destructured so a width the sheet gains fails to compile here.
pub fn every_spacing() -> [Line<usize, Spacing>; 2] {
    let Spacing {
        chat_detail_label,
        palette_name,
    } = SHEET.spacing;
    let lines: [Line<usize, Spacing>; 2] = [
        ("chat_detail_label", chat_detail_label, |spacing| {
            &mut spacing.chat_detail_label
        }),
        ("palette_name", palette_name, |spacing| {
            &mut spacing.palette_name
        }),
    ];
    pick_reaches(&lines, SHEET.spacing);
    lines
}
