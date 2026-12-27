// ───────────────────────────────────────────────────────────────────
// MODULE: Component Pages
// ───────────────────────────────────────────────────────────────────

//! Holds the design-system folder to the library: every part has one entry in `components.json`
//! with the states the gallery draws, a page whose States section names each and a picture drawn
//! from the frames the gallery draws today. A part with states also has one picture for each
//! state under its `states` folder. Each such picture is drawn from the frame of its state alone.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

use std::path::{Path, PathBuf};

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/// The parts that draw nothing by themselves, each with the part whose picture shows its work.
const SHOWN_BY: [(&str, &str); 2] = [("activity_row", "sidebar"), ("key_fit", "footer_keys")];

// ───────────────────────────────────────────────────────────────────
// 3. TYPES
// ───────────────────────────────────────────────────────────────────

/// One entry of `components.json`, as the marks below read it.
struct PartInfo {
    /// The component file name without `.rs`, from the entry's `file` field.
    component: String,
    /// The layer the folder stands in, from the entry's `layer` field.
    layer: String,
    /// The folder name in that layer, from the entry's `folder` field.
    folder: String,
    /// The entry's `file` field, a path that starts at the app folder.
    file: String,
    /// The picture file name in the folder, from the entry's `gallery` field.
    gallery: String,
    /// The states the entry names, in the order it names them.
    states: Vec<String>,
}

// ───────────────────────────────────────────────────────────────────
// 4. HELPERS
// ───────────────────────────────────────────────────────────────────

/// The name of a part in kebab case, which its folder and its picture take.
pub fn stem(component: &str) -> String {
    component.replace('_', "-")
}

/// The slug of a state name, for the file name of its picture.
///
/// The slug is the name in lowercase. Each run of other signs becomes one hyphen. No hyphen
/// stands at either end.
fn state_slug(state: &str) -> String {
    let mut slug = String::new();
    let mut hyphen = true;
    for sign in state.to_lowercase().chars() {
        if sign.is_ascii_lowercase() || sign.is_ascii_digit() {
            slug.push(sign);
            hyphen = false;
        } else if !hyphen {
            slug.push('-');
            hyphen = true;
        }
    }
    while slug.ends_with('-') {
        slug.pop();
    }
    slug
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

/// The folders under one layer folder, less the files beside them.
fn layer_folders(layer: &Path) -> Vec<String> {
    let Ok(entries) = std::fs::read_dir(layer) else {
        return Vec::new();
    };
    entries
        .filter_map(Result::ok)
        .filter(|entry| entry.path().is_dir())
        .filter_map(|entry| entry.file_name().into_string().ok())
        .collect()
}

/// One string field of one entry, absent where the entry holds no string there.
fn field(entry: &serde_json::Value, key: &str) -> Option<String> {
    entry.get(key)?.as_str().map(str::to_string)
}

/// The entries of the `components` array of `components.json`, with one problem line per entry
/// that lacks a field the marks below read.
fn part_infos(ds: &Path, problems: &mut Vec<String>) -> Vec<PartInfo> {
    let path = ds.join("components.json");
    let text = match std::fs::read_to_string(&path) {
        Ok(text) => text,
        Err(error) => {
            problems.push(format!(
                "design-system/components.json did not read: {error}"
            ));
            return Vec::new();
        }
    };
    let root: serde_json::Value = match serde_json::from_str(&text) {
        Ok(root) => root,
        Err(error) => {
            problems.push(format!(
                "design-system/components.json did not parse: {error}"
            ));
            return Vec::new();
        }
    };
    let Some(entries) = root.get("components").and_then(serde_json::Value::as_array) else {
        problems.push("design-system/components.json holds no components array".to_string());
        return Vec::new();
    };
    let mut infos = Vec::new();
    for entry in entries {
        let name = field(entry, "name").unwrap_or_default();
        let (Some(layer), Some(folder), Some(file), Some(gallery)) = (
            field(entry, "layer"),
            field(entry, "folder"),
            field(entry, "file"),
            field(entry, "gallery"),
        ) else {
            problems.push(format!(
                "the components.json entry {name:?} lacks a layer, a folder, a file or a gallery"
            ));
            continue;
        };
        let Some(states) = entry.get("states").and_then(serde_json::Value::as_array) else {
            problems.push(format!(
                "the components.json entry {name:?} holds no states array"
            ));
            continue;
        };
        let mut named: Vec<String> = Vec::new();
        let mut read = true;
        for state in states {
            match state.as_str() {
                Some(state) => named.push(state.to_string()),
                None => {
                    problems.push(format!(
                        "the components.json entry {name:?} names a state that is no string"
                    ));
                    read = false;
                }
            }
        }
        if !read {
            continue;
        }
        let component = Path::new(&file)
            .file_stem()
            .and_then(|stem| stem.to_str())
            .map(str::to_string);
        let Some(component) = component else {
            problems.push(format!(
                "the components.json entry {name:?} names no component file"
            ));
            continue;
        };
        infos.push(PartInfo {
            component,
            layer,
            folder,
            file,
            gallery,
            states: named,
        });
    }
    infos
}

/// The States section of a page, empty where the page has none.
fn states_section(page: &str) -> &str {
    let Some((_, rest)) = page.split_once("\n## States\n") else {
        return "";
    };
    rest.split_once("\n## ")
        .map_or(rest, |(section, _)| section)
}

/// What one page lacks: a state the gallery draws that its States section does not name. The
/// tables the page script writes hold words such as `stopped` too, so a name elsewhere on the page
/// proves nothing.
fn page_problems(component: &str, page: &str, states: &[&str]) -> Vec<String> {
    let section = states_section(page);
    let mut problems = Vec::new();
    for state in states {
        if !section.contains(&format!("`{state}`")) {
            problems.push(format!(
                "the States section of {component} does not name `{state}`"
            ));
        }
    }
    problems
}

// ───────────────────────────────────────────────────────────────────
// 5. CORE LOGIC
// ───────────────────────────────────────────────────────────────────

/// Everything the design-system folder gets wrong about the library. Each part comes with the
/// states the gallery draws, the text its picture is drawn from and the text of the frame of
/// each state alone.
pub fn problems(parts: &[(&str, Vec<&str>, String, Vec<String>)]) -> Vec<String> {
    let crate_root = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let ds = crate_root.join("design-system");
    let pictures = crate_root.join("../assets/screenshots/components");
    let mut problems: Vec<String> = Vec::new();
    let infos = part_infos(&ds, &mut problems);

    for (component, states, frames, state_frames) in parts {
        let found: Vec<&PartInfo> = infos
            .iter()
            .filter(|info| info.component == *component)
            .collect();
        if found.len() != 1 {
            problems.push(format!(
                "{component} has {} entries in components.json and needs one",
                found.len()
            ));
            continue;
        }
        let info = found[0];
        let folder = ds.join("components").join(&info.layer).join(&info.folder);

        let named: Vec<&str> = info.states.iter().map(String::as_str).collect();
        if named != *states {
            problems.push(format!(
                "{component}: components.json names the states {named:?} and the gallery draws {states:?}"
            ));
        }
        if !crate_root.join(&info.file).is_file() {
            problems.push(format!(
                "{component}: the file {} in components.json does not stand in the app folder",
                info.file
            ));
        }
        if !folder.is_dir() {
            problems.push(format!(
                "{component}: design-system/components/{}/{}/ is not a folder",
                info.layer, info.folder
            ));
        }

        match std::fs::read_to_string(folder.join("README.md")) {
            Ok(page) => problems.extend(page_problems(component, &page, states)),
            Err(_) => problems.push(format!(
                "design-system/components/{}/{}/README.md is missing",
                info.layer, info.folder
            )),
        }

        let source = crate_root.join(&info.file);
        if !same_file(&folder.join(format!("{component}.rs")), &source) {
            problems.push(format!(
                "{}/{component}.rs does not lead to its source",
                info.folder
            ));
        }

        let shown = SHOWN_BY
            .iter()
            .find(|(part, _)| part == component)
            .map_or(*component, |(_, by)| *by);
        let picture_here = folder.join(&info.gallery);
        let picture_assets = pictures.join(&info.gallery);
        // A part shown by another part holds a copy, since no picture shows through a link on
        // GitHub, so the two are compared by their bytes.
        let shows_it = if shown == *component {
            same_file(&picture_here, &picture_assets)
        } else {
            matches!(
                (std::fs::read(&picture_here), std::fs::read(&picture_assets)),
                (Ok(here), Ok(there)) if here == there
            )
        };
        if !shows_it {
            problems.push(format!(
                "{} does not show the picture {} of the assets folder",
                info.folder, info.gallery
            ));
        }
        if shown == *component {
            let bytes = std::fs::read(&picture_here).unwrap_or_default();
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

        let slugs: Vec<String> = states.iter().map(|state| state_slug(state)).collect();
        for (index, (state, slug)) in states.iter().zip(&slugs).enumerate() {
            if let Some(before) = states[..index]
                .iter()
                .zip(&slugs[..index])
                .find(|(_, seen)| *seen == slug)
                .map(|(before, _)| before)
            {
                problems.push(format!(
                    "{component} states {before:?} and {state:?} give one slug {slug:?}"
                ));
            }
        }
        let states_folder = folder.join("states");
        for ((state, slug), frame) in states.iter().zip(&slugs).zip(state_frames.iter()) {
            let picture = states_folder.join(format!("{slug}.png"));
            match std::fs::read(&picture) {
                Err(_) => problems.push(format!(
                    "{component} {state}: the state picture states/{slug}.png is missing"
                )),
                Ok(bytes) => {
                    let sum = stamp(frame);
                    if !bytes.windows(sum.len()).any(|part| part == sum.as_bytes()) {
                        problems.push(format!(
                            "{component} {state}: the state picture states/{slug}.png was not drawn from the frame of today"
                        ));
                    }
                }
            }
        }
        if states_folder.is_dir() {
            let wanted: Vec<String> = slugs.iter().map(|slug| format!("{slug}.png")).collect();
            let mut extra: Vec<String> = Vec::new();
            if let Ok(entries) = std::fs::read_dir(&states_folder) {
                for entry in entries.flatten() {
                    let name = entry.file_name().to_string_lossy().into_owned();
                    if entry.path().is_file() && name.ends_with(".png") && !wanted.contains(&name) {
                        extra.push(name);
                    }
                }
            }
            extra.sort();
            for name in extra {
                problems.push(format!(
                    "{component}: the state picture states/{name} belongs to no state"
                ));
            }
        }
    }

    for info in &infos {
        if !parts
            .iter()
            .any(|(component, ..)| *component == info.component)
        {
            problems.push(format!(
                "components.json names {} in {} and no gallery part draws it",
                info.component, info.file
            ));
        }
    }

    let mut layers: Vec<&str> = Vec::new();
    for info in &infos {
        if !layers.contains(&info.layer.as_str()) {
            layers.push(info.layer.as_str());
        }
    }
    for layer in layers {
        for folder in layer_folders(&ds.join("components").join(layer)) {
            if !infos
                .iter()
                .any(|info| info.layer == layer && info.folder == folder)
            {
                problems.push(format!(
                    "design-system/components/{layer}/{folder} belongs to no part"
                ));
            }
        }
    }
    problems
}
