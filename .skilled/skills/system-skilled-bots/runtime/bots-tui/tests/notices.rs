// ───────────────────────────────────────────────────────────────────
// MODULE: Notice Tests
// ───────────────────────────────────────────────────────────────────

//! The files lifted from OpenAI Codex quote the source project's NOTICE byte for byte.
//! Its copyright line joins its words with two no-break spaces, which a hand-typed copy loses
//! without any visible change, so the quote is held here rather than by eye.
//! What was taken from Pi and from Pi-Bolt is held too: the section of each, with its whole licence.
//! The same holds for the interface plugin pi-claude-code-ui and the question plugin
//! @juicesharp/rpiv-ask-user-question, each read as an installed copy at its version.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::fs;
use std::path::Path;

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The NOTICE file's copyright line as the source project writes it, with U+00A0 between words.
const NOTICE_LINE: &str = "Copyright\u{a0}2025\u{a0}OpenAI";

/// The crate's files lifted from Codex, each quoting the NOTICE in its header.
const LIFTED: &[&str] = &[
    "src/notify_osc.rs",
    "src/paste_burst.rs",
    "src/external_editor.rs",
];

/// The MIT licence below its title and its copyright lines, as the projects ship it.
const MIT_TERMS: &str = "\
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the \"Software\"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.";

/// One project whose section stands in the notices file.
struct Section {
    title: &'static str,
    /// The commit or the version the source was read at.
    pin: &'static str,
    copyright: &'static [&'static str],
    used_in: &'static [&'static str],
}

const PI: Section = Section {
    title: "Pi",
    pin: "4f4f7d5ec94635090f7449293a53b10142cac5bf",
    copyright: &["Copyright (c) 2026 Earendil Inc."],
    used_in: &["src/text/changed_words.rs", "src/style/sheet.rs"],
};

const PI_BOLT: Section = Section {
    title: "Pi-Bolt",
    pin: "d574416f20ca7a0c9b101e58847f1f3bee4e2946",
    copyright: &[
        "Copyright (c) 2025 Mario Zechner",
        "Copyright (c) 2026 Earendil Inc.",
        "Copyright (c) 2026 OpenSec (Pi-Bolt)",
    ],
    used_in: &["src/text/changed_words.rs"],
};

const PI_CLAUDE_CODE_UI: Section = Section {
    title: "pi-claude-code-ui",
    pin: "1.0.118",
    copyright: &["Copyright (c) 2026 Moeeze Hassan (FammasMaz)"],
    used_in: &["src/components/step_row.rs", "src/layout/chat/block.rs"],
};

const RPIV_ASK_USER_QUESTION: Section = Section {
    title: "@juicesharp/rpiv-ask-user-question",
    pin: "2.16.0",
    copyright: &["Copyright (c) 2026 juicesharp"],
    used_in: &[
        "src/state/card.rs",
        "src/keys/overlay.rs",
        "src/layout/overlay/card.rs",
        "src/components/question_card.rs",
    ],
};

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

/// Each lifted file and each of their notices entries quotes the NOTICE line byte for byte.
#[test]
fn lifted_files_quote_the_notice_line_byte_for_byte() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    for file in LIFTED {
        let source = fs::read_to_string(root.join(file)).expect("the lifted file is readable");
        assert!(
            source
                .lines()
                .any(|line| line == format!("// {NOTICE_LINE}")),
            "{file} does not quote the NOTICE line byte for byte"
        );
    }
    let notices = root.join("../../THIRD-PARTY-NOTICES.md");
    let notices = fs::read_to_string(notices).expect("the notices file is readable");
    let quoted = notices.lines().filter(|line| *line == NOTICE_LINE).count();
    assert_eq!(
        quoted,
        LIFTED.len(),
        "each Codex entry in THIRD-PARTY-NOTICES.md quotes the NOTICE line byte for byte"
    );
}

/// The checks one section stands on: its heading, the pin it was read at, the files here that use
/// it and its whole licence.
fn section_stands(root: &Path, notices: &str, section: &Section) {
    let title = section.title;
    let heading = format!("\n## {title}\n");
    let (_, text) = notices
        .split_once(&heading)
        .unwrap_or_else(|| panic!("no section for {title}"));
    let text = text.split("\n## ").next().unwrap_or_default();
    assert!(text.contains(section.pin), "{title} names its pin");
    for file in section.used_in {
        assert!(root.join(file).is_file(), "{file} exists");
        assert!(text.contains(file), "{title} names {file}");
    }
    let licence = format!(
        "```text\nMIT License\n\n{}\n\n{MIT_TERMS}\n```",
        section.copyright.join("\n")
    );
    assert!(text.contains(&licence), "{title} holds its whole licence");
}

/// Pi and Pi-Bolt each have a section with the commit that was read, the files here that use it and
/// the whole licence.
#[test]
fn pi_and_pi_bolt_stand_with_their_whole_licences() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    let notices = root.join("../../THIRD-PARTY-NOTICES.md");
    let notices = fs::read_to_string(notices).expect("the notices file is readable");
    for section in [PI, PI_BOLT] {
        section_stands(root, &notices, &section);
    }
}

/// The interface plugin and the question plugin each have a section with the version that was
/// read, the files here that use it and the whole licence.
#[test]
fn interface_and_question_plugins_stand_with_their_whole_licences() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    let notices = root.join("../../THIRD-PARTY-NOTICES.md");
    let notices = fs::read_to_string(notices).expect("the notices file is readable");
    for section in [PI_CLAUDE_CODE_UI, RPIV_ASK_USER_QUESTION] {
        section_stands(root, &notices, &section);
    }
}
