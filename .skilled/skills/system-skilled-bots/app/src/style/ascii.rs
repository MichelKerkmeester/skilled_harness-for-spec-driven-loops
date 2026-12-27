// ───────────────────────────────────────────────────────────────────
// MODULE: ASCII
// ───────────────────────────────────────────────────────────────────

//! The last ASCII pass's symbol table.

// ───────────────────────────────────────────────────────────────────
// 1. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// The ASCII fallback for one drawn cell symbol, or `None` when the symbol is already ASCII.
///
/// This is the last pass of an ASCII frame. The per-site choices pick the glyphs they know, and
/// this maps whatever is left, so a border or a payload cannot put a byte at or above 0x80 on
/// the screen. Every fallback is itself ASCII, so one pass is enough.
pub fn ascii_symbol(symbol: &str) -> Option<&'static str> {
    if symbol.is_ascii() {
        return None;
    }
    Some(match symbol {
        "\u{b7}" => "-",
        "\u{2026}" => ".",
        "\u{2192}" => ">",
        "\u{2190}" => "<",
        "\u{2191}" => "^",
        "\u{2193}" => "v",
        "\u{276f}" => ">",
        "\u{203a}" => ">",
        "\u{2039}" => "<",
        "\u{d7}" => "x",
        "\u{2500}" => "-",
        "\u{2502}" => "|",
        "\u{2717}" => "x",
        "\u{25d0}" => "*",
        "\u{25cc}" => "o",
        "\u{2298}" => "-",
        "\u{23bf}" => "\\",
        // The sign that joins the lines of a command. A shell reads a semicolon there the same way.
        "\u{23ce}" => ";",
        // The marks that carry a meaning keep it, whoever wrote them into the row.
        "\u{2713}" => "+",
        "\u{25cb}" => ".",
        "\u{273b}" => "~",
        "\u{25cf}" => "=",
        "\u{25e6}" => "-",
        "\u{2022}" => "-",
        "\u{21aa}" => "\\",
        // One cell holds no bracket, so a fold mark that reaches this pass keeps only its sign.
        "\u{25b8}" => "+",
        "\u{25be}" => "-",
        "\u{201c}" | "\u{201d}" => "\"",
        // A dashed rule stays a rule and not a row of corners.
        "\u{254c}" => "-",
        other => {
            let mut chars = other.chars();
            match (chars.next(), chars.next()) {
                (Some(c), None) if ('\u{2500}'..='\u{257f}').contains(&c) => "+",
                _ => "?",
            }
        }
    })
}

// ───────────────────────────────────────────────────────────────────
// 2. TESTS
// ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    /// Every symbol the frame can draw maps to an ASCII fallback, and an ASCII symbol is left
    /// alone so the pass can run over every cell.
    #[test]
    fn ascii_symbol_maps_every_drawn_glyph() {
        assert_eq!(ascii_symbol("\u{b7}"), Some("-"));
        assert_eq!(ascii_symbol("\u{2026}"), Some("."));
        assert_eq!(ascii_symbol("\u{2192}"), Some(">"));
        assert_eq!(ascii_symbol("\u{2190}"), Some("<"));
        assert_eq!(ascii_symbol("\u{2191}"), Some("^"));
        assert_eq!(ascii_symbol("\u{2193}"), Some("v"));
        assert_eq!(ascii_symbol("\u{276f}"), Some(">"));
        assert_eq!(ascii_symbol("\u{203a}"), Some(">"));
        assert_eq!(ascii_symbol("\u{2039}"), Some("<"));
        assert_eq!(ascii_symbol("\u{d7}"), Some("x"));
        assert_eq!(ascii_symbol("\u{2500}"), Some("-"));
        assert_eq!(ascii_symbol("\u{2502}"), Some("|"));
        assert_eq!(ascii_symbol("\u{2717}"), Some("x"));
        assert_eq!(ascii_symbol("\u{25d0}"), Some("*"));
        assert_eq!(ascii_symbol("\u{25cc}"), Some("o"));
        assert_eq!(ascii_symbol("\u{2298}"), Some("-"));
        assert_eq!(ascii_symbol("\u{23bf}"), Some("\\"));
        assert_eq!(ascii_symbol("\u{23ce}"), Some(";"));
        assert_eq!(ascii_symbol("\u{250c}"), Some("+"));
        assert_eq!(ascii_symbol("\u{2514}"), Some("+"));
        assert_eq!(ascii_symbol("\u{257f}"), Some("+"));
        assert_eq!(ascii_symbol("\u{2713}"), Some("+"));
        assert_eq!(ascii_symbol("\u{25cb}"), Some("."));
        assert_eq!(ascii_symbol("\u{273b}"), Some("~"));
        assert_eq!(ascii_symbol("\u{25cf}"), Some("="));
        assert_eq!(ascii_symbol("\u{25e6}"), Some("-"));
        assert_eq!(ascii_symbol("\u{21aa}"), Some("\\"));
        assert_eq!(ascii_symbol("\u{25b8}"), Some("+"));
        assert_eq!(ascii_symbol("\u{25be}"), Some("-"));
        assert_eq!(ascii_symbol("\u{201c}"), Some("\""));
        assert_eq!(ascii_symbol("\u{201d}"), Some("\""));
        assert_eq!(ascii_symbol("\u{254c}"), Some("-"));
        assert_eq!(ascii_symbol("\u{2605}"), Some("?"));
        assert_eq!(ascii_symbol("\u{1f680}"), Some("?"));
        assert_eq!(ascii_symbol("caf\u{e9}"), Some("?"));

        assert_eq!(ascii_symbol(""), None);
        assert_eq!(ascii_symbol(" "), None);
        assert_eq!(ascii_symbol("a"), None);
        assert_eq!(ascii_symbol("..."), None);

        // Every fallback is itself ASCII, so one pass over the frame is enough.
        for symbol in [
            "\u{b7}",
            "\u{2026}",
            "\u{2192}",
            "\u{2190}",
            "\u{2191}",
            "\u{2193}",
            "\u{276f}",
            "\u{203a}",
            "\u{2500}",
            "\u{2502}",
            "\u{2717}",
            "\u{25d0}",
            "\u{25cc}",
            "\u{2298}",
            "\u{23bf}",
            "\u{250c}",
            "\u{2713}",
            "\u{1f680}",
        ] {
            let fallback = ascii_symbol(symbol).expect("a non-ASCII symbol has a fallback");
            assert!(fallback.is_ascii(), "{symbol} falls back to {fallback}");
        }
    }
}
