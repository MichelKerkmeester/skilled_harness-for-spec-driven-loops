// ───────────────────────────────────────────────────────────────────
// MODULE: Component Pages
// ───────────────────────────────────────────────────────────────────

//! Holds the design folder to the library: every part has a page, a link to its source and a
//! picture drawn from the frames the gallery draws today.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::path::{Path, PathBuf};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The parts that draw nothing by themselves, each with the part whose picture shows its work.
const SHOWN_BY: [(&str, &str); 2] = [("activity_row", "sidebar"), ("key_fit", "footer_keys")];

/// The headings every page carries, in this order.
const HEADINGS: [&str; 8] = [
    "## 1. OVERVIEW",
    "**Anatomy.**",
    "**States.**",
    "**Keys.**",
    "**Looks by terminal.**",
    "**Usage.**",
    "## 2. PICTURE",
    "## 3. SOURCE",
];

// ───────────────────────────────────────────────────────────────────
// 3. HELPERS
// ───────────────────────────────────────────────────────────────────

/// The name of a part in kebab case, which its folder and its picture take.
pub fn stem(component: &str) -> String {
    component.replace('_', "-")
}

/// The 64-bit FNV-1a sum of the drawn text, which the picture script writes into the picture.
fn stamp(text: &str) -> String {
    let sum = text.bytes().fold(0xcbf2_9ce4_8422_2325_u64, |sum, byte| {
        (sum ^ u64::from(byte)).wrapping_mul(0x0100_0000_01b3)
    });
    format!("{sum:016x}")
}

/// Whether both paths name one file, once every link on the way is followed.
fn same_file(link: &Path, target: &Path) -> bool {
    match (link.canonicalize(), target.canonicalize()) {
        (Ok(link), Ok(target)) => link == target,
        _ => false,
    }
}

/// The folders under the page folder, less the files beside them.
fn page_folders(pages: &Path) -> Vec<String> {
    let Ok(entries) = std::fs::read_dir(pages) else {
        return Vec::new();
    };
    entries
        .filter_map(Result::ok)
        .filter(|entry| entry.path().is_dir())
        .filter_map(|entry| entry.file_name().into_string().ok())
        .collect()
}

/// What one page lacks: a heading out of its order or a state the gallery draws.
fn page_problems(component: &str, page: &str, states: &[&str]) -> Vec<String> {
    let mut problems = Vec::new();
    let mut from = 0;
    for heading in HEADINGS {
        match page[from..].find(heading) {
            Some(at) => from += at + heading.len(),
            None => problems.push(format!(
                "the page of {component} lacks {heading} in its place"
            )),
        }
    }
    for state in states {
        if !page.contains(&format!("`{state}`")) {
            problems.push(format!("the page of {component} does not name `{state}`"));
        }
    }
    problems
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Everything the design folder gets wrong about the library. Each part comes with the states the
/// gallery draws and the text its picture is drawn from.
pub fn problems(parts: &[(&str, Vec<&str>, String)]) -> Vec<String> {
    let crate_root = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let pages = crate_root.join("design/components");
    let pictures = crate_root.join("../../assets/screenshots/components");
    let index = std::fs::read_to_string(pages.join("README.md")).unwrap_or_default();
    let mut problems = Vec::new();

    for (component, states, frames) in parts {
        let name = stem(component);
        let folder = pages.join(&name);
        match std::fs::read_to_string(folder.join("README.md")) {
            Ok(page) => problems.extend(page_problems(component, &page, states)),
            Err(_) => problems.push(format!("design/components/{name}/README.md is missing")),
        }
        if !index.contains(&format!("({name}/README.md)")) {
            problems.push(format!("design/components/README.md does not link {name}"));
        }

        let source = crate_root.join(format!("src/components/{component}.rs"));
        if !same_file(&folder.join(format!("{component}.rs")), &source) {
            problems.push(format!("{name}/{component}.rs does not lead to its source"));
        }

        let shown = SHOWN_BY
            .iter()
            .find(|(part, _)| part == component)
            .map_or(*component, |(_, by)| *by);
        let picture = pictures.join(format!("{}.png", stem(shown)));
        if !same_file(&folder.join(format!("{}.png", stem(shown))), &picture) {
            problems.push(format!("{name} has no link to the picture of {shown}"));
        }
        if shown == *component {
            let bytes = std::fs::read(&picture).unwrap_or_default();
            let sum = stamp(frames);
            if !bytes.windows(sum.len()).any(|part| part == sum.as_bytes()) {
                problems.push(format!(
                    "the picture of {component} was not drawn from the frames of today"
                ));
            }
        } else if !states.is_empty() {
            problems.push(format!(
                "{component} draws states now, so it needs its own picture"
            ));
        }
    }

    for folder in page_folders(&pages) {
        if !parts
            .iter()
            .any(|(component, ..)| stem(component) == folder)
        {
            problems.push(format!("design/components/{folder} belongs to no part"));
        }
    }
    problems
}
