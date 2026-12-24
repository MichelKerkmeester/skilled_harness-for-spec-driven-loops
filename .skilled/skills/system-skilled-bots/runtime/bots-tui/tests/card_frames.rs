// ───────────────────────────────────────────────────────────────────
// MODULE: Card Frame Tests
// ───────────────────────────────────────────────────────────────────

//! The open question as it is drawn: each card beside its drawing, what a frame counts as read,
//! and the box and the window on a whole screen.

use ratatui::backend::TestBackend;
use ratatui::buffer::{Buffer, Cell};
use ratatui::style::Modifier;
use ratatui::Terminal;
use serde_json::{json, Value};

use bots_tui::components::footer_keys::bar_line;
use bots_tui::ids::BotId;
use bots_tui::layout::chat::{card_drawn, question_page};
use bots_tui::layout::frame::body_rect;
use bots_tui::layout::overlay::card::{
    card_content, draw_card, first_row, next_page, saw, CardView,
};
use bots_tui::model::{InboxItem, RunChange, RunDetail};
use bots_tui::screens::bot_page::{card_answer_at, card_caret};
use bots_tui::screens::buttons::buttons;
use bots_tui::state::card::{Card, Clock, Ended, Enter, Facts, Opening, Part, Room, Sort};
use bots_tui::state::Help;
use bots_tui::state::{Armed, Button, Overlay, Phase, RunRead, Size, State};
use bots_tui::style::look::{Look, Tier};
use bots_tui::style::sheet::SHEET;
use bots_tui::Options;

/// The instant every card is read at, 2026-11-25T21:14:04Z.
const NOW: i64 = 1_795_641_244_000;

// ───────────────────────────────────────────────────────────────────
// 1. ONE CARD
// ───────────────────────────────────────────────────────────────────

/// Where a drawing stands: a box on the page of 80 columns, or a window of these cells and rows.
#[derive(Clone, Copy)]
enum Shape {
    Box,
    Window(usize, usize),
}

impl Shape {
    fn room(self) -> Room {
        match self {
            Shape::Box => Room {
                window_rows: 60,
                window_text: 78,
                page: Some((60, 48)),
                buttons: false,
            },
            Shape::Window(cols, rows) => Room {
                window_rows: rows,
                window_text: cols - 2,
                page: None,
                buttons: false,
            },
        }
    }
}

/// One open question with the state it is read from.
struct Open {
    state: State,
    shape: Shape,
}

impl Open {
    /// Opens the question these fields make, over the ones each question has.
    fn new(shape: Shape, fields: Value) -> Self {
        Self::with(shape, fields, |_| {})
    }

    /// Opens it with facts no field carries put in by `edit`.
    fn with(shape: Shape, fields: Value, edit: impl Fn(&mut Facts)) -> Self {
        let mut state = State {
            now: NOW,
            ..State::default()
        };
        hold(&mut state, fields);
        let item = state.overlay.as_ref().expect("a question").item.clone();
        let mut facts = state.card_facts(&item);
        facts.place = None;
        edit(&mut facts);
        state.card = Some(Card::open(facts, Opening::Asked));
        Self { state, shape }
    }

    fn card(&mut self) -> &mut Card {
        self.state.card.as_mut().expect("the card is open")
    }

    fn draw(&self) -> CardView {
        let content = card_content(&self.state).expect("the card is open");
        draw_card(
            self.state.card.as_ref().expect("the card is open"),
            &content,
            self.shape.room(),
            self.state.overlay_view.top,
            Clock {
                now: NOW,
                offset: |_| 0,
            },
        )
    }

    /// Puts one frame on the screen.
    fn show(&mut self) -> CardView {
        let drawn = self.draw();
        saw(self.card(), drawn.clone());
        drawn
    }

    /// Reads one page on, as `Enter` does.
    fn read_on(&mut self) {
        let next = self.show().scroll.next;
        assert_eq!(self.card().press_enter(), Enter::ReadOn);
        self.state.overlay_view.top = next;
    }

    /// Reads to the end and gives how many times `Enter` was pressed.
    fn read(mut self) -> (Self, usize) {
        let mut pressed = 0;
        self.show();
        while self.card().unread().is_some() {
            self.read_on();
            self.show();
            pressed += 1;
            assert!(pressed < 100, "reading never ends");
        }
        (self, pressed)
    }

    /// Chooses an answer once everything was read. A command that is out of sight comes back, as
    /// the key brings it.
    fn choose(self, number: usize) -> Self {
        let (mut open, _) = self.read();
        assert!(open.card().choose(number), "{number} can be chosen");
        if let Some(row) = open.draw().command_at.filter(|_| number < 3) {
            open.state.overlay_view.top = row;
        }
        open
    }

    /// Writes into the line for words.
    fn words(mut self, words: &str) -> Self {
        self.card()
            .set_words(words.to_string(), words.chars().count());
        self
    }

    /// Opens the evidence.
    fn opened(mut self) -> Self {
        self.show();
        self.card().toggle_evidence();
        self
    }

    fn rows(&self) -> Vec<String> {
        text_of(&self.draw())
    }
}

fn text_of(drawn: &CardView) -> Vec<String> {
    drawn
        .lines
        .iter()
        .map(|line| line.text().trim_end().to_string())
        .collect()
}

/// Makes this question the open one, with the change of its run where the fields name one.
fn hold(state: &mut State, fields: Value) {
    let mut row = json!({
        "id": "20261125T211204Z-7c1e9a40",
        "botId": "hello",
        "state": "open",
        "at": "2026-11-25T21:12:04.000Z",
        "expiresAt": "2026-11-26T01:14:04.000Z",
        "masked": false,
    });
    for (key, value) in fields.as_object().expect("the fields are an object") {
        row[key] = value.clone();
    }
    // A run with a copy of its own is measured, and one that changed nothing says so.
    if row.get("change").is_none() && row["where"]["kind"] == "copy" {
        row["change"] = json!({ "state": "read" });
    }
    let row_change_known = row.get("change").is_none();
    let change: Option<RunChange> = row
        .get("change")
        .filter(|change| !change.is_null())
        .map(|change| serde_json::from_value(change.clone()).expect("the change parses"));
    let item: InboxItem = serde_json::from_value(row).expect("the question parses");
    // A change named as nothing is still being read.
    if change.is_some() || row_change_known {
        state.overlay_view.run = Some(RunRead {
            run_id: item.id.0.clone(),
            detail: Some(RunDetail {
                change,
                ..RunDetail::default()
            }),
            error: None,
        });
    }
    state.overlay = Some(Overlay {
        item_id: item.id.clone(),
        options: item.options.clone(),
        item,
        phase: Phase::Idle,
        buffer: String::new(),
        caret: 0,
        rerun: None,
    });
}

/// These fields with others put over them.
fn over(mut fields: Value, more: Value) -> Value {
    for (key, value) in more.as_object().expect("the fields are an object") {
        fields[key] = value.clone();
    }
    fields
}

#[track_caller]
fn same(drawing: (Shape, &str), open: &Open) {
    let wanted: Vec<&str> = drawing
        .1
        .trim_matches('\n')
        .lines()
        .map(str::trim_end)
        .collect();
    let drawn = open.rows();
    let other = (0..drawn.len().max(wanted.len()))
        .find(|at| drawn.get(*at).map(String::as_str) != wanted.get(*at).copied());
    assert!(
        other.is_none(),
        "row {other:?} of {} against {}: {:?}\n{}",
        drawn.len(),
        wanted.len(),
        other.and_then(|at| wanted.get(at)),
        drawn.join("\n")
    );
}

/// The same, where the drawing spends its blank rows another way than the rule of the card does.
#[track_caller]
fn same_words(drawing: (Shape, &str), open: &Open) {
    let full = |rows: Vec<String>| -> Vec<String> {
        rows.into_iter().filter(|row| !row.is_empty()).collect()
    };
    let wanted = drawing.1.lines().map(|row| row.trim_end().to_string());
    assert_eq!(full(open.rows()), full(wanted.collect()));
}

// ───────────────────────────────────────────────────────────────────
// 2. THE QUESTIONS
// ───────────────────────────────────────────────────────────────────

fn its_copy(name: &str) -> Value {
    json!({ "kind": "copy", "path": "~/code/shop", "branch": format!("worktrees/{name}") })
}

fn checkout() -> Value {
    json!({ "kind": "checkout", "path": "~/code/shop", "branch": "main" })
}

fn never(because: &str) -> Value {
    json!({ "offer": false, "because": because })
}

fn delete() -> Value {
    json!({
        "asks": "approval",
        "asked": "Delete last year's build folders?",
        "args": { "command": "rm -r dist/2025-*" },
        "commandKinds": ["delete"],
        "kindShown": "delete",
        "where": its_copy("412-hello"),
        "standing": { "offer": true, "kind": "delete", "covers": "action", "maxHours": 24 },
    })
}

fn second(facts: &mut Facts) {
    facts.place = Some((2, 2));
}

fn deleting(shape: Shape) -> Open {
    Open::with(shape, delete(), second)
}

fn long_delete(shape: Shape) -> Open {
    let mut lines = vec![
        "cd dist",
        "for dir in 2025-*; do",
        "  test -d \"$dir\" || continue",
        "  rm -r \"$dir\"",
        "  echo \"$dir\"",
        "  ls cache",
    ];
    lines.resize(25, "  true");
    lines.extend([
        "  test -d cache || continue",
        "  du -sh cache",
        "done",
        "du -sh .",
        "cd ..",
        "echo \"removed\"",
    ]);
    let more = json!({
        "args": { "command": lines.join("\n") },
        "standing": never("not-listed"),
    });
    Open::with(shape, over(delete(), more), second)
}

fn clash(shape: Shape) -> Open {
    Open::new(
        shape,
        json!({
            "asks": "approval",
            "asked": "Delete the old build?",
            "args": { "command": "npm run deploy -- --env production" },
            "commandKinds": ["deploy"],
            "clash": { "row": "other", "command": "deploy", "question": "delete" },
            "where": checkout(),
            "standing": over(never("kind-always-asks"), json!({ "kind": "deploy" })),
        }),
    )
}

fn post(shape: Shape) -> Open {
    Open::new(
        shape,
        json!({
            "botId": "digest",
            "asks": "approval",
            "asked": "Post the release line to #releases?",
            "args": {
                "channel": "#releases",
                "text": "v4.2.2.1 is out. It repairs the skill graph of a running advisor.",
            },
            "kindShown": "post",
            "where": checkout(),
            "standing": {
                "offer": true,
                "kind": "post",
                "covers": "place",
                "target": { "type": "channel", "value": "#releases" },
                "maxHours": 24,
            },
        }),
    )
}

/// The question whether a change may stay, which a plain yes settles.
fn keep_change(shape: Shape, change: Option<Value>) -> Open {
    let mut fields = json!({
        "botId": "builder",
        "asks": "answer",
        "yesNo": true,
        "asked": "Keep this change and open a pull request?",
        "where": its_copy("413-builder"),
    });
    fields["change"] = change.unwrap_or(Value::Null);
    Open::new(shape, fields)
}

fn file(path: &str, status: &str, added: u64, removed: u64) -> Value {
    json!({ "path": path, "status": status, "added": added, "removed": removed })
}

fn csv_change() -> Value {
    let mut patch = [
        "@@ -10,4 +10,96 @@",
        " export function toCsv(rows: string[][]): string {",
        "   if (rows.length === 0) return \"\";",
        "-  return rows.join(\",\");",
        "+  return rows.map(quote).join(\",\");",
        "+}",
        "+",
        "+function quote(cell: string[]): string {",
        "+  return cell.map(escape);",
    ]
    .join("\n");
    patch.push_str(&"\n+  // more".repeat(116));
    let first = over(
        file("src/export/csv.ts", "changed", 96, 4),
        json!({ "patch": patch }),
    );
    json!({
        "state": "read",
        "files": [
            first,
            file("src/export/csv.test.ts", "new", 16, 0),
            file("src/index.ts", "changed", 0, 5),
        ],
        "added": 112,
        "removed": 9,
    })
}

fn twelve_files() -> Value {
    let top = json!({ "top": true });
    json!({
        "state": "read",
        "files": [
            over(file(".github/workflows/ci.yml", "changed", 2, 1), top.clone()),
            over(file("package.json", "changed", 1, 1), top),
            file("src/export/csv.ts", "changed", 96, 4),
            file("src/ui/export-menu.tsx", "changed", 52, 22),
            file("src/export/csv.test.ts", "new", 60, 0),
            file("src/ui/menu.tsx", "changed", 40, 8),
            file("src/ui/menu.test.tsx", "changed", 38, 6),
            file("src/export/options.ts", "changed", 31, 6),
            file("src/export/index.ts", "changed", 8, 2),
            file("README.md", "changed", 5, 1),
            file("src/export/types.ts", "new", 6, 0),
            file("src/ui/labels.ts", "changed", 4, 1),
        ],
        "added": 350,
        "removed": 52,
    })
}

fn commit(shape: Shape) -> Open {
    Open::new(
        shape,
        json!({
            "botId": "builder",
            "asks": "approval",
            "asked": "Commit this change?",
            "args": { "command": "git commit -am \"fix the csv export\"" },
            "commandKinds": ["credentials"],
            "where": its_copy("413-builder"),
            "standing": never("not-listed"),
            "change": twelve_files(),
        }),
    )
}

fn plan(shape: Shape) -> Open {
    Open::new(
        shape,
        json!({
            "botId": "builder",
            "asks": "approval",
            "asked": "May I start with this plan?",
            "args": { "plan": [
                "Read the lookup client",
                "Add an error state to the address form",
                "Write a test for the timeout",
                "Open a pull request",
            ] },
            "standing": never("plan"),
        }),
    )
}

fn misleading(shape: Shape) -> Open {
    let command = format!(
        "# removes only the old test output of last year, nothing else\n  rm -r ~/work\necho ok{}&& rm -r ~/old",
        " ".repeat(60)
    );
    Open::new(
        shape,
        json!({
            "asks": "approval",
            "asked": "Remove the old test output?",
            "args": { "command": command },
            "commandKinds": ["delete"],
            "kindShown": "delete",
            "where": checkout(),
            "standing": never("two-actions"),
        }),
    )
}

fn hidden(shape: Shape) -> Open {
    Open::new(
        shape,
        json!({
            "asks": "approval",
            "asked": "Send the report to the status page?",
            "args": { "command": "curl -H \"token: [redacted: token]\" -T report.html https://status\u{200b}.example/today" },
            "masked": true,
            "commandKinds": [],
            "clash": { "row": "not-shown", "question": "send" },
            "where": checkout(),
            "standing": never("masked"),
        }),
    )
}

fn replies(shape: Shape) -> Open {
    Open::new(
        shape,
        json!({
            "asks": "answer",
            "asked": "Should this run widen the scope of 014 or hand the small windows to a new spec?",
            "options": [
                "Widen the scope of 014 and keep building",
                "Split it into a new spec",
                "Stop the run",
            ],
        }),
    )
}

fn own_words(shape: Shape) -> Open {
    let expires = "2026-11-26T20:14:04.000Z";
    Open::new(
        shape,
        json!({
            "botId": "digest",
            "asks": "answer",
            "asked": "Which channel should I post to?",
            "expiresAt": expires,
        }),
    )
}

const IN_SIX_DAYS: &str = "2026-12-01T21:14:04.000Z";

fn skill(shape: Shape, description: &str, tools: &str, placeholder: bool) -> Open {
    let mut lines = vec!["---", "name: release-notes", description, tools];
    lines.resize(84, "text");
    Open::new(
        shape,
        json!({
            "kind": "skill-proposal",
            "expiresAt": IN_SIX_DAYS,
            "proposal": {
                "bot": "hello",
                "name": "release-notes",
                "body": lines.join("\n"),
                "placeholder": placeholder,
                "draftPath": "~/.local/state/system-skilled-bots/acme%2Fshop/proposals/20261222T201502Z-7f3a9c1e/draft",
                "draftDigest": "9f2c",
            },
        }),
    )
}

fn release_skill(shape: Shape) -> Open {
    let description = "description: \"Writes the notes of a release from the last tag.\"";
    skill(shape, description, "allowed-tools: [\"Read\"]", false)
}

fn unwritten_skill(shape: Shape) -> Open {
    let description = "description: \"Proposed from run 20261222T201502Z-7f3a9c1e of bot hello. Rewrite this line before the skill goes live.\"";
    skill(shape, description, "---", true)
}

// ───────────────────────────────────────────────────────────────────
// 3. THE CASES
// ───────────────────────────────────────────────────────────────────

#[test]
fn a_command_stands_as_drawn_at_each_width() {
    for drawing in [
        DELETE_80,
        DELETE_46,
        DELETE_32,
        DELETE_24,
        DELETE_80X12,
        DELETE_32X12,
    ] {
        same(drawing, &deleting(drawing.0));
    }
}

#[test]
fn a_chosen_answer_moves_nothing_but_the_last_line() {
    for drawing in [YES_80, YES_46, YES_32, DELETE_32X12_YES] {
        same(drawing, &deleting(drawing.0).choose(1));
    }
    for drawing in [STANDING_80, STANDING_46, STANDING_32, DELETE_32X12_STANDING] {
        same(drawing, &deleting(drawing.0).choose(2));
    }
}

#[test]
fn words_for_a_no_stand_under_it() {
    let words = "Move them to archive/ first. Delete them when the size matches.";
    for drawing in [WORDS_80, WORDS_46] {
        same(drawing, &deleting(drawing.0).choose(3).words(words));
    }
    // At 32 columns no row is free, so the line scrolls inside itself and nothing above it moves.
    let small = deleting(WORDS_32.0);
    let before = small.rows();
    let small = small.choose(3).words(words);
    let rows = small.rows();
    assert_eq!(rows[..14], before[..14]);
    let last = rows
        .iter()
        .rposition(|row| row.contains("the size matches."));
    let caret = small.draw().caret.expect("a caret");
    assert_eq!(last, Some(caret.0), "{rows:#?}");
}

/// The smallest window reads all parts in one area, and the chosen answer keeps its words whole.
#[test]
fn the_smallest_window_reads_page_by_page() {
    let mut open = deleting(SMALLEST_FIRST.0);
    same(SMALLEST_FIRST, &open);
    open.read_on();
    assert!(
        open.rows().iter().any(|row| row.contains("build folders?")),
        "the page between shows the row between"
    );
    let (open, _) = open.read();
    same(SMALLEST_LAST, &open);
    same(SMALLEST_YES, &open.choose(1));
}

#[test]
fn details_show_each_leaf_and_a_place_can_be_named() {
    let fields = json!({
        "asks": "approval",
        "asked": "Delete the old build folder?",
        "args": { "command": ["rm", "-r", "a b"], "env": { "CI": true }, "note": "" },
        "kindShown": "delete",
        "where": its_copy("412-hello"),
        "standing": never("details-change"),
    });
    same(DETAILS_46, &Open::new(DETAILS_46.0, fields.clone()));
    let open = Open::new(DETAILS.0, fields);
    // The row that says where stands under a command alone, so the drawing's own row is left out.
    let wanted = DETAILS
        .1
        .replace("│ in  its own copy, branch worktrees/412-hello     │\n", "");
    same((DETAILS.0, &wanted), &open);
    for drawing in [POST_80, POST_32] {
        same(drawing, &post(drawing.0).choose(2));
    }
}

#[test]
fn what_cannot_be_allowed_for_good_says_why() {
    let deploy = json!({
        "asks": "approval",
        "asked": "Deploy the staging build?",
        "args": { "command": "npm run deploy -- --env staging" },
        "commandKinds": ["deploy"],
        "kindShown": "deploy",
        "where": checkout(),
        "standing": over(never("kind-always-asks"), json!({ "kind": "deploy" })),
    });
    same(DEPLOY, &Open::new(DEPLOY.0, deploy));
    for drawing in [NOTHING_SHOWN, NOTHING_SHOWN_46, NOTHING_SHOWN_32] {
        let fields = json!({
            "asks": "approval",
            "asked": "Delete last year's build folders?",
            "standing": never("not-shown"),
        });
        same(drawing, &Open::new(drawing.0, fields));
    }
    let again = over(delete(), json!({ "askedAgain": "bot-changed" }));
    same(AGAIN, &Open::with(AGAIN.0, again, second));
}

#[test]
fn a_command_that_does_another_thing_says_so() {
    for drawing in [CLASH_80, CLASH_32] {
        same(drawing, &clash(drawing.0));
    }
    same(CLASH_YES, &clash(CLASH_YES.0).choose(1));
}

#[test]
fn a_change_names_its_files_first() {
    // One of the two lines is cut at 32 columns, and a line drawn in part counts as hidden.
    let cut = CHANGE_32.1.replace("122 more", "123 more");
    same_words(
        (CHANGE_32.0, &cut),
        &keep_change(CHANGE_32.0, Some(csv_change())),
    );
    for drawing in [CHANGE_80, CHANGE_46] {
        same(drawing, &keep_change(drawing.0, Some(csv_change())));
    }
    let chosen = keep_change(CHANGE_YES_80.0, Some(csv_change())).choose(1);
    same(CHANGE_YES_80, &chosen);
    same(MANY_FILES, &keep_change(MANY_FILES.0, Some(twelve_files())));
    let facts = json!({
        "state": "read",
        "files": [
            file("scripts/release.sh", "mode", 5, 0),
            over(file("config/current", "link", 0, 0), json!({ "linkTo": "../../x" })),
            file("src/index.ts", "deleted", 0, 212),
            file("src/main.ts", "new", 16, 0),
        ],
        "added": 21,
        "removed": 212,
    });
    // The numbers stand two cells behind the words, as in each other drawing of a file row.
    let gap = FILE_FACTS
        .1
        .replace("  now executable   +5", "   now executable  +5");
    same(
        (FILE_FACTS.0, &gap),
        &keep_change(FILE_FACTS.0, Some(facts)),
    );
    let folders = json!({
        "state": "read",
        "files": [file(".github/workflows/ci.yml", "changed", 2, 1)],
        "folders": [
            { "path": "dist/", "new": 4812 },
            { "path": "src/", "new": 12, "changed": 4, "deleted": 40 },
        ],
    });
    same(FOLDERS, &keep_change(FOLDERS.0, Some(folders)));
}

#[test]
fn a_change_on_its_way_holds_the_yes_and_one_that_failed_does_not() {
    for drawing in [READING_80, READING_32] {
        let mut open = keep_change(drawing.0, None);
        same_words(drawing, &open);
        open.show();
        assert!(!open.card().choose(1), "a yes waits for the change");
        assert!(open.card().choose(2), "a no does not");
    }
    for drawing in [UNREADABLE_80, UNREADABLE_32] {
        let mut open = keep_change(drawing.0, Some(json!({ "state": "failed" })));
        same_words(drawing, &open);
        open.show();
        assert!(open.card().choose(1), "the row that says so was drawn");
    }
}

/// A command cannot hide a changed file: the yes waits until each name was on the screen.
#[test]
fn a_command_and_its_change_are_both_read() {
    for (first, last) in [(BOTH_80, BOTH_80_READ), (BOTH_32, BOTH_32_READ)] {
        let mut open = commit(first.0);
        same_words(first, &open);
        open.show();
        assert_eq!(open.card().unread(), Some(Part::Change));
        assert!(!open.card().choose(1));
        // A window with rows to spare shows more of the last names than the drawing does.
        let read = open.read().0;
        match last.0 {
            Shape::Box => same(last, &read),
            Shape::Window(..) => {
                let rows = read.rows().join("\n");
                assert!(rows.contains(" ↑ 10 more files\n src/export/types.ts    new  +6\n src/ui/labels.ts         +4 -1"), "{rows}");
                assert!(rows.contains("\n Read to the end. Now choose."), "{rows}");
            }
        }
    }
}

#[test]
fn a_plan_has_a_mark_for_each_step() {
    for drawing in [PLAN_80, PLAN_46, PLAN_32] {
        same(drawing, &plan(drawing.0));
    }
}

#[test]
fn a_long_command_is_read_to_its_end_before_a_yes() {
    for (first, last) in [
        (LONG_80, LONG_80_READ),
        (LONG_46, LONG_46_READ),
        (LONG_32, LONG_32_READ),
    ] {
        let mut open = long_delete(first.0);
        same_words(first, &open);
        open.show();
        assert!(!open.card().choose(1) && !open.card().choose(2));
        let mut seen: Vec<String> = Vec::new();
        while open.card().unread().is_some() {
            seen.extend(open.rows());
            open.read_on();
            open.show();
        }
        seen.extend(open.rows());
        for number in 1..=31 {
            let mark = format!(" {number:>2}  ");
            assert!(
                seen.iter().any(|row| row.starts_with(&mark)),
                "line {number}"
            );
        }
        same_words(last, &open);
        assert_eq!(open.card().chosen(), None, "reading chooses nothing");
    }
    let mut no = long_delete(LONG_NO.0);
    no.show();
    assert!(no.card().choose(3), "a no needs no reading");
    same(LONG_NO, &no);
}

#[test]
fn text_of_a_bot_cannot_lie_about_its_shape() {
    same(MISLEADING_80, &misleading(MISLEADING_80.0));
    // The rows left over at 32 columns hold the line on what happens next.
    let small = misleading(MISLEADING_32.0).rows().join("\n");
    let command = MISLEADING_32.1.split_once("in  ").expect("a place").0;
    assert!(small.starts_with(command.trim()), "{small}");
    assert!(
        small.ends_with("until you\n answer.\n────────────────────────────────"),
        "{small}"
    );
    for drawing in [HIDDEN_80, HIDDEN_32] {
        let mut open = hidden(drawing.0);
        same_words(drawing, &open);
        open.show();
        assert!(!open.card().choose(1), "a hidden part leaves no yes");
    }
}

#[test]
fn opened_evidence_takes_the_window_and_folds_back() {
    for drawing in [OPENED_80, OPENED_46, OPENED_32] {
        let shape = drawing.0;
        same(drawing, &keep_change(shape, Some(csv_change())).opened());
    }
    let mut open = keep_change(Shape::Box, Some(csv_change())).opened();
    assert!(!open.draw().boxed);
    open.card().toggle_evidence();
    same(CHANGE_80, &open);
}

#[test]
fn a_plain_question_offers_its_replies_or_a_line_for_words() {
    same(REPLIES_80, &replies(REPLIES_80.0));
    for drawing in [REPLIES_46, REPLIES_32] {
        same(drawing, &replies(drawing.0).choose(2));
    }
    let words = "widen it, but keep the phone sizes";
    same(
        REPLIES_WORDS,
        &replies(REPLIES_WORDS.0).choose(4).words(words),
    );
    for drawing in [OWN_80, OWN_32] {
        same(drawing, &own_words(drawing.0).words("#releases"));
    }
    let changelog = json!({
        "botId": "builder",
        "asks": "answer",
        "yesNo": true,
        "asked": "Should I also update the changelog?",
    });
    let open = Open::new(PLAIN_NO_32.0, changelog);
    same(PLAIN_NO_32, &open.choose(2));
}

#[test]
fn proposals_show_the_text_a_yes_counts_for() {
    let memory = json!({
        "kind": "memory-proposal",
        "expiresAt": IN_SIX_DAYS,
        "proposal": { "bot": "hello", "fact": "Releases go out on Tuesday, never on Friday." },
    });
    same(MEMORY, &Open::new(MEMORY.0, memory));
    // A long text takes the rows its card has left, so what is drawn alike is all around it.
    for drawing in [SKILL_80, SKILL_46, SKILL_32] {
        let mut open = release_skill(drawing.0);
        let drawn = open.rows();
        for row in drawing
            .1
            .lines()
            .filter(|row| !row.is_empty() && !row.contains(" more lines"))
        {
            assert!(
                drawn.iter().any(|drawn| drawn == row.trim_end()),
                "{row}: {drawn:#?}"
            );
        }
        open.show();
        assert!(
            !open.card().choose(1),
            "a skill is read before it is installed"
        );
    }
    let test = json!({
        "kind": "fixture-candidate",
        "expiresAt": IN_SIX_DAYS,
        "proposal": {
            "bot": "hello",
            "name": "empty-address",
            "body": "An order without a street",
            "expected": { "outcome": "completed", "answerContains": ["Which street"] },
            "draftDigest": "9f2c",
        },
    });
    same(TEST, &Open::new(TEST.0, test));
    let no_prompt = json!({
        "kind": "fixture-candidate",
        "expiresAt": IN_SIX_DAYS,
        "proposal": {
            "bot": "hello",
            "name": "empty-address",
            "expected": { "outcome": "completed", "answerContains": [] },
            "draftDigest": "9f2c",
        },
    });
    let mut open = Open::new(TEST.0, no_prompt);
    open.show();
    assert!(open.card().choose(1), "a test may send no prompt");
    let missing = json!({
        "kind": "skill-proposal",
        "expiresAt": IN_SIX_DAYS,
        "proposal": { "bot": "hello", "name": "release-notes" },
    });
    let mut open = Open::new(NO_TEXT.0, missing);
    same(NO_TEXT, &open);
    open.show();
    assert!(!open.card().choose(1), "nothing to read leaves no yes");
}

#[test]
fn notices_say_what_happened() {
    let failed = json!({
        "botId": "nightly-report",
        "kind": "failure-notice",
        "notice": "failure",
        "expiresAt": "",
        "question": "The run of 02:00 failed: the postcheck failed.",
    });
    same(FAILED, &Open::new(FAILED.0, failed));
    let warning = json!({
        "notice": "config-changed",
        "expiresAt": "",
        "question": "The git config of this repository changed during this run.",
        "changedKeys": [
            { "key": "core.hooksPath", "before": ".husky", "after": "/tmp/x" },
            { "key": "credential.helper", "after": "store" },
        ],
    });
    let open = Open::with(WARNING.0, warning, |facts| {
        facts.sort = Sort::Warning {
            run_at: Some("14:10".to_string()),
        };
    });
    same(WARNING, &open);
    for (drawing, notice, question) in [
        (
            SWITCHED_OFF,
            "fatigue",
            "It failed 10 runs in a row, most often because the postcheck failed.",
        ),
        (
            SPEND_PAUSED,
            "spend",
            "It spent $5.00 of $5.00 in 24 hours.",
        ),
    ] {
        let fields = json!({ "notice": notice, "expiresAt": "", "question": question });
        same(drawing, &Open::new(drawing.0, fields));
    }
}

/// A command of which only a part arrived says so and gets no yes.
#[test]
fn a_command_that_came_in_part_gets_no_yes() {
    let command = "cat <<'END' | mail anna@example.com\nGood morning Anna,\n\
                   the report of today follows.";
    let fields = json!({
        "asks": "approval",
        "asked": "Send the report to the status page?",
        "args": { "command": command },
        "commandKinds": ["send"],
        "kindShown": "send",
        "where": checkout(),
        "standing": never("cut"),
    });
    let mut open = Open::new(CUT.0, fields);
    same(CUT, &open);
    open.show();
    assert!(!open.card().choose(1) && open.card().choose(3));
}

#[test]
fn a_card_that_takes_no_answer_keeps_its_rows() {
    let mut open = deleting(SENDING.0).choose(1);
    open.show();
    assert!(matches!(open.card().press_enter(), Enter::Send(_)));
    same(SENDING, &open);
    let mut open = deleting(REFUSED.0).choose(1);
    open.show();
    open.card().refused("answer-not-approver", None, "");
    same(REFUSED, &open);
    assert_eq!(
        open.card().press_enter(),
        Enter::Nothing,
        "and nothing is sent"
    );
    let mut open = deleting(EXPIRED_80.0);
    open.card().end(Ended::Expired);
    let drawn = open.rows();
    assert!(drawn[0].starts_with("┌─ EXPIRED "), "{drawn:#?}");
    assert!(open.draw().answers.is_empty() && open.draw().caret.is_none());
}

// ── On a whole screen ──────────────────────────────────────────────

/// A screen of this size with the question open on the page of its bot.
fn screen(cols: u16, rows: u16, fields: Value) -> State {
    let mut state = State {
        size: Size { cols, rows },
        now: NOW,
        ..State::default()
    };
    hold(&mut state, fields);
    let item = state.overlay.as_ref().expect("a question").item.clone();
    state.chat_view.bot = Some(BotId(item.bot_id.clone()));
    state.chat.last_ok_at = Some(NOW);
    state.inbox.last_ok_at = Some(NOW);
    state.inbox.rows = vec![item.clone()];
    state.overlay_view.on_card = true;
    state.card = Some(Card::open(state.card_facts(&item), Opening::Asked));
    state
}

fn frame(state: &State) -> (Vec<String>, Buffer, (u16, u16)) {
    let mut terminal = Terminal::new(TestBackend::new(state.size.cols, state.size.rows))
        .expect("the terminal opens");
    terminal
        .draw(|frame| {
            let options = Options {
                tier: Tier::Rgb,
                ..Options::default()
            };
            bots_tui::screens::draw(frame, state, &options)
        })
        .expect("the frame draws");
    let caret = terminal.get_cursor_position().expect("a caret");
    let buffer = terminal.backend().buffer().clone();
    let rows = (0..state.size.rows)
        .map(|y| {
            (0..state.size.cols)
                .map(|x| buffer[(x, y)].symbol())
                .collect::<String>()
                .trim_end()
                .to_string()
        })
        .collect();
    (rows, buffer, (caret.x, caret.y))
}

/// The box stands whole on the page and its composer gives it the rows, and each narrower or
/// shorter window gives the card all of itself.
#[test]
fn the_card_stands_on_the_page_or_takes_the_window() {
    for (cols, rows, boxed) in [
        (120, 40, true),
        (80, 24, true),
        (80, 12, false),
        (79, 24, false),
        (46, 24, false),
        (24, 8, false),
    ] {
        let state = screen(cols, rows, delete());
        assert_eq!(question_page(&state), !boxed, "{cols}x{rows}");
        let (drawn, ..) = frame(&state);
        let at = format!("{cols}x{rows}: {drawn:#?}");
        assert!(
            drawn.iter().any(|row| row.contains("─ PERMISSION ")),
            "{at}"
        );
        assert!(drawn.iter().any(|row| row.contains("1  Yes")), "{at}");
        assert!(
            drawn.iter().any(|row| row.contains("3  No, and tell")),
            "{at}"
        );
        assert_eq!(drawn.iter().any(|row| row.contains("└────")), boxed, "{at}");
        assert!(
            !drawn.iter().any(|row| row.contains("Close the question")),
            "{at}"
        );
    }
}

/// A change that arrives finds the card where it stood: a box stays a box beside its list, and a
/// question too long for the box keeps the window.
#[test]
fn a_change_that_arrives_leaves_the_card_in_its_place() {
    // A conversation's page room is the whole terminal now, so the question has to run well past
    // the old length before the box cannot hold it and the card takes the window.
    let long = "Delete the build folders of last year now that the release is out and nobody needs them? The dist folders hold every branch merged since January, the cache copies sit beside them where the CI wrote them, and the old tags still point at commits nobody checks out any more. Keep the one folder the release notes link to, and ask before anything outside dist is touched. The nightly job rebuilds them either way, so nothing here is the only copy of a result anyone still reads.";
    let read = json!({ "state": "read" });
    for (asked, boxed) in [("Delete last year's build folders?", true), (long, false)] {
        for change in [read.clone(), twelve_files()] {
            let fields = over(delete(), json!({ "asked": asked, "change": null }));
            let mut state = screen(80, 24, fields);
            let (before, ..) = frame(&state);
            assert!(before.join("\n").contains("Reading the change…"));
            assert_eq!(question_page(&state), !boxed, "{before:#?}");
            card_drawn(&mut state);
            let item = state.overlay.as_ref().expect("a question").item.clone();
            state.overlay_view.run = Some(RunRead {
                run_id: item.id.0.clone(),
                detail: Some(RunDetail {
                    change: serde_json::from_value(change.clone()).expect("the change parses"),
                    ..RunDetail::default()
                }),
                error: None,
            });
            let facts = state.card_facts(&item);
            state.card.as_mut().expect("a card").update(facts);
            let (after, ..) = frame(&state);
            assert!(!after.join("\n").contains("Reading the change…"));
            assert_eq!(question_page(&state), !boxed, "{after:#?}");
        }
    }
}

/// While rows are free the answers of an opened card keep their blank row, and the footer names
/// the key that folds it, also once an answer is chosen.
#[test]
fn an_opened_card_keeps_its_blank_row_and_names_its_fold() {
    let change = json!({
        "state": "read",
        "files": [file("bin/release.sh", "mode", 0, 0), file("docs/notes.md", "changed", 14, 2)],
        "added": 14,
        "removed": 2,
    });
    for (cols, rows) in [(80, 24), (46, 24)] {
        let mut state = screen(cols, rows, over(delete(), json!({ "change": change })));
        state.card.as_mut().expect("a card").toggle_evidence();
        card_drawn(&mut state);
        for number in 1..=2 {
            let (drawn, ..) = frame(&state);
            let yes = drawn.iter().position(|row| row.contains("1  Yes"));
            assert_eq!(drawn[yes.expect("a yes") - 1], "", "{drawn:#?}");
            assert!(state.card.as_mut().expect("a card").choose(number));
            card_drawn(&mut state);
        }
        let fold = cols == 80;
        assert!(state.card.as_mut().expect("a card").choose(1));
        let bar = bar_line(&state, usize::from(cols) - 1);
        assert_eq!(bar.contains("Ctrl+O Fold all"), fold, "{bar}");
    }
}

/// The reply that opens the line for words, and every other one, stands where it stood before.
#[test]
fn no_choice_moves_a_row_of_a_question_without_room() {
    let asked =
        "Should the nightly report keep its seven small tables or move every number into one \
        very wide chart that readers can sort by team, week and region, given that prints lose \
        colour, phones cut long rows and Ada asked twice for fewer pages before Friday 9 January?";
    let fields = json!({
        "asks": "answer",
        "asked": asked,
        "options": ["Keep the tables", "One wide chart", "Ask Ada first"],
    });
    let plain = |rows: Vec<String>| -> Vec<String> {
        let last = rows.iter().position(|row| row.contains("Something else"));
        let above = &rows[..=last.expect("the last answer")];
        above.iter().map(|row| row.replace('❯', " ")).collect()
    };
    let mut state = screen(24, 24, fields.clone());
    card_drawn(&mut state);
    let before = plain(frame(&state).0);
    for number in 1..=4 {
        assert!(state.card.as_mut().expect("a card").choose(number));
        card_drawn(&mut state);
        assert_eq!(plain(frame(&state).0), before, "{number}");
    }
    let (rows, ..) = frame(&state);
    assert!(rows.iter().any(|row| row.trim() == ">"), "{rows:#?}");

    // The strip keeps every row above the line for words too.
    let mut strip = screen(80, 12, delete());
    card_drawn(&mut strip);
    let before = frame(&strip).0;
    assert!(strip.card.as_mut().expect("a card").choose(3));
    let after = frame(&strip).0;
    assert_eq!(after[..9], before[..9], "{after:#?}");
    assert_eq!(after[10].trim(), ">", "{after:#?}");
}

/// The frame that shows the last row no longer offers the key that reads on.
#[test]
fn the_footer_of_the_last_page_names_the_choice() {
    let asked = "word ".repeat(50);
    let mut state = screen(
        24,
        14,
        json!({ "asks": "answer", "asked": asked, "options": ["a", "b"] }),
    );
    for _ in 0..100 {
        let bar = frame(&state).0[13].clone();
        card_drawn(&mut state);
        let unread = state.card.as_ref().expect("a card").unread().is_some();
        assert_eq!(bar.contains("Enter Read"), unread, "{bar}");
        if !unread {
            assert!(bar.contains("1-3 Choose"), "{bar}");
            return;
        }
        state.overlay_view.top += 1;
    }
    panic!("the question never came to its end");
}

/// Nothing counts as read before it stood on the screen, and a card that something covers shows
/// nothing.
#[test]
fn only_a_drawn_card_can_be_sent() {
    let mut state = screen(80, 24, delete());
    let enter = |state: &mut State| {
        let card = state.card.as_mut().expect("the card is open");
        card.press_enter()
    };
    assert!(
        !state.card.as_mut().expect("a card").choose(1),
        "nothing was drawn"
    );
    state.help = Some(Help::default());
    card_drawn(&mut state);
    assert!(
        !state.card.as_mut().expect("a card").choose(1),
        "the help covers it"
    );
    state.help = None;
    card_drawn(&mut state);
    assert!(state.card.as_mut().expect("a card").choose(1));
    assert_eq!(
        enter(&mut state),
        Enter::Nothing,
        "the choice was not drawn yet"
    );
    card_drawn(&mut state);
    assert!(matches!(enter(&mut state), Enter::Send(_)));
}

/// A click finds the answer drawn under it, on the box and on the window.
#[test]
fn a_cell_names_the_answer_drawn_there() {
    let look = Look::new(&SHEET, Tier::Rgb, false, false);
    for (cols, rows) in [(100, 40), (80, 12), (32, 24)] {
        let state = screen(cols, rows, delete());
        let look = look.titled(state.title_row());
        let (drawn, ..) = frame(&state);
        let at = |words: &str| {
            let y = drawn
                .iter()
                .position(|row| row.contains(words))
                .expect("it is drawn");
            let byte = drawn[y].find(words).expect("it is drawn");
            let x = drawn[y][..byte].chars().count();
            card_answer_at(&state, &look, body_rect(&state), x as u16, y as u16)
                .map(|(_, number)| number)
        };
        assert_eq!(at("1  Yes"), Some(1), "{cols}x{rows}");
        assert_eq!(at("3  No, and tell"), Some(3), "{cols}x{rows}");
        assert_eq!(at("rm -r dist"), None, "{cols}x{rows}");
    }
}

/// The caret stands behind the words, in the window by the card's own drawing and on the page for
/// the screen to place.
#[test]
fn the_caret_stands_behind_the_words() {
    for (cols, rows) in [(46, 24), (80, 24)] {
        let mut state = screen(cols, rows, delete());
        card_drawn(&mut state);
        let card = state.card.as_mut().expect("a card");
        assert!(card.choose(3));
        card.set_words("keep".to_string(), 4);
        let (drawn, _, caret) = frame(&state);
        let y = drawn
            .iter()
            .position(|row| row.contains("> keep"))
            .expect("the words draw");
        let byte = drawn[y].find("> keep").expect("the words draw");
        let wanted = ((drawn[y][..byte].chars().count() + 6) as u16, y as u16);
        let look = Look::new(&SHEET, Tier::Rgb, false, false).titled(state.title_row());
        match question_page(&state) {
            true => assert_eq!(caret, wanted),
            false => assert_eq!(card_caret(&state, &look, body_rect(&state)), Some(wanted)),
        }
    }
}

/// The danger row, the chosen row and an answer that is locked each have their own ink, and plain
/// signs keep the edge of the box in line.
#[test]
fn inks_and_plain_signs() {
    let fields = over(
        delete(),
        json!({ "clash": { "row": "also", "command": "deploy", "question": "delete" } }),
    );
    let mut state = screen(80, 40, fields);
    card_drawn(&mut state);
    assert!(state.card.as_mut().expect("a card").choose(1));
    let (drawn, buffer, _) = frame(&state);
    let look = Look::new(&SHEET, Tier::Rgb, false, false);
    let cell = |words: &str| {
        let y = drawn
            .iter()
            .position(|row| row.contains(words))
            .expect("it is drawn");
        let byte = drawn[y].find(words).expect("it is drawn");
        &buffer[(drawn[y][..byte].chars().count() as u16, y as u16)]
    };
    assert_eq!(
        Some(cell("This is also a deploy").fg),
        look.role(|r| r.flag_stale).fg
    );
    assert!(cell("❯ 1  Yes").modifier.contains(Modifier::BOLD));
    assert!(!cell("3  No, and tell").modifier.contains(Modifier::BOLD));

    let folded = over(
        delete(),
        json!({ "change": twelve_files(), "commandKinds": ["delete"] }),
    );
    let state = screen(80, 40, folded);
    let mut terminal = Terminal::new(TestBackend::new(80, 40)).expect("the terminal opens");
    let options = Options {
        ascii: true,
        ..Options::default()
    };
    terminal
        .draw(|frame| bots_tui::screens::draw(frame, &state, &options))
        .expect("the frame draws");
    let buffer = terminal.backend().buffer().clone();
    let row = |y: u16| (0..80).map(|x| buffer[(x, y)].symbol()).collect::<String>();
    let fold = (0..40)
        .map(row)
        .find(|row| row.contains("[+]"))
        .expect("the fold mark draws");
    assert!(fold.trim_end().ends_with('|'), "{fold}");
    assert!(fold.is_ascii());
}

/// The card of a skill whose description is missing opens on that line, and `Enter` starts the
/// file names at their first row.
#[test]
fn the_text_starts_where_it_matters() {
    for drawing in [PLACEHOLDER_80, PLACEHOLDER_32] {
        let mut open = unwritten_skill(drawing.0);
        open.state.size = match drawing.0 {
            Shape::Box => Size {
                cols: 100,
                rows: 40,
            },
            Shape::Window(cols, rows) => Size {
                cols: cols as u16,
                rows: rows as u16,
            },
        };
        let top = first_row(&open.state);
        assert_eq!(top, 2);
        open.state.overlay_view.top = top;
        let drawn = open.rows();
        assert!(
            drawn.iter().any(|row| row.contains("Proposed")),
            "{drawn:#?}"
        );
        assert!(
            drawn
                .iter()
                .any(|row| row.contains("Write its description")),
            "{drawn:#?}"
        );
    }
    let mut state = screen(80, 60, over(delete(), json!({ "change": twelve_files() })));
    card_drawn(&mut state);
    let next = next_page(&state);
    assert_eq!(
        state.card.as_mut().expect("a card").press_enter(),
        Enter::ReadOn
    );
    assert_eq!(next, 0);
}

// ───────────────────────────────────────────────────────────────────
// 4. THE DRAWINGS
// ───────────────────────────────────────────────────────────────────

// Each card as the design draws it. A window is held without the header line and the footer, which
// are not the card's, and the terminal's caret is left out.

const DETAILS: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ PERMISSION ─────────────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete the old build folder?                     │
│ ╌ Details ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ command.0  rm                                    │
│ command.1  -r                                    │
│ command.2  a b                                   │
│ env.CI     true                                  │
│ note       ""                                    │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│   1  Yes                                         │
│   2  Asks every time: the details change         │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ hello starts nothing until you answer.           │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const DELETE_80: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ PERMISSION  2 of 2 ─────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete last year's build folders?                │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│   1  Yes                                         │
│   2  Yes, and don't ask again for this exact     │
│      command until tomorrow 21:14                │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ hello starts nothing until you answer.           │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const DELETE_46: (Shape, &str) = (
    Shape::Window(46, 24),
    r#"
── PERMISSION  2 of 2 ────────────────────────
 hello wants to delete          Expires in 4h
 Delete last year's build folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello

   1  Yes
   2  Yes, and don't ask again for this exact
      command until tomorrow 21:14
   3  No, and tell hello what to do instead







──────────────────────────────────────────────
 hello starts nothing until you answer.
──────────────────────────────────────────────
"#,
);

const DELETE_32: (Shape, &str) = (
    Shape::Window(32, 24),
    r#"
── PERMISSION  2 of 2 ──────────
 Expires in 4h
 hello wants to delete
 Delete last year's build
 folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy

   1  Yes
   2  Yes, and don't ask again
      for this exact command
      until tomorrow 21:14
   3  No, and tell hello what
      to do instead


────────────────────────────────
 hello starts nothing until you
 answer.
────────────────────────────────
"#,
);

const DELETE_24: (Shape, &str) = (
    Shape::Window(24, 24),
    r#"
── PERMISSION  2 of 2 ──
 Expires in 4h
 hello wants to delete
 Delete last year's
 build folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy
   1  Yes
   2  Yes, and don't
      ask again for
      this exact
      command until
      tomorrow 21:14
   3  No, and tell
      hello what to do
      instead
────────────────────────
 hello starts nothing
 until you answer.
────────────────────────
"#,
);

const DELETE_80X12: (Shape, &str) = (
    Shape::Window(80, 12),
    r#"
── PERMISSION  2 of 2 ──────────────────────────────────────────────────────────
 hello wants to delete                                            Expires in 4h
 Delete last year's build folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello
   1  Yes
   2  Yes, and don't ask again for this exact command until tomorrow 21:14
   3  No, and tell hello what to do instead
────────────────────────────────────────────────────────────────────────────────
"#,
);

const DELETE_32X12: (Shape, &str) = (
    Shape::Window(32, 12),
    r#"
── PERMISSION  4h ──────────────
 hello wants to delete
 Delete last year's build
 folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 in  its own copy
   1  Yes
   2  Yes, and don't ask again…
   3  No, and tell hello what
      to do instead
"#,
);

const DELETE_32X12_YES: (Shape, &str) = (
    Shape::Window(32, 12),
    r#"
── PERMISSION  4h ──────────────
 hello wants to delete
 Delete last year's build
 folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 in  its own copy
 ❯ 1  Yes
   2  Yes, and don't ask again…
   3  No, and tell hello what
      to do instead
"#,
);

const DELETE_32X12_STANDING: (Shape, &str) = (
    Shape::Window(32, 12),
    r#"
── PERMISSION  4h ──────────────
 Delete last year's build
 folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 in  its own copy
   1  Yes
 ❯ 2  Yes, and don't ask again
      for this exact command
      until ‹ tomorrow 21:14 ›
   3  No, and tell hello what …
"#,
);

const SMALLEST_FIRST: (Shape, &str) = (
    Shape::Window(24, 8),
    r#"
── PERMISSION  4h ──────
 hello wants to delete
 Delete last year's
 ↓ 4 more lines
   1  Yes
   2  Needs more room
   3  No, and tell hel…
"#,
);

const SMALLEST_LAST: (Shape, &str) = (
    Shape::Window(24, 8),
    r#"
── PERMISSION  4h ──────
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 in  its own copy
   1  Yes
   2  Needs more room
   3  No, and tell hel…
"#,
);

const SMALLEST_YES: (Shape, &str) = (
    Shape::Window(24, 8),
    r#"
── PERMISSION  4h ──────
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 in  its own copy
 ❯ 1  Yes
   2  Needs more room
   3  No, and tell hel…
"#,
);

const YES_80: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ PERMISSION  2 of 2 ─────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete last year's build folders?                │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│ ❯ 1  Yes                                         │
│   2  Yes, and don't ask again for this exact     │
│      command until tomorrow 21:14                │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ hello is told to run exactly this. Nobody checks │
│ that it does.                                    │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const YES_46: (Shape, &str) = (
    Shape::Window(46, 24),
    r#"
── PERMISSION  2 of 2 ────────────────────────
 hello wants to delete          Expires in 4h
 Delete last year's build folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello

 ❯ 1  Yes
   2  Yes, and don't ask again for this exact
      command until tomorrow 21:14
   3  No, and tell hello what to do instead






──────────────────────────────────────────────
 hello is told to run exactly this. Nobody
 checks that it does.
──────────────────────────────────────────────
"#,
);

const YES_32: (Shape, &str) = (
    Shape::Window(32, 24),
    r#"
── PERMISSION  2 of 2 ──────────
 Expires in 4h
 hello wants to delete
 Delete last year's build
 folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy

 ❯ 1  Yes
   2  Yes, and don't ask again
      for this exact command
      until tomorrow 21:14
   3  No, and tell hello what
      to do instead

────────────────────────────────
 hello is told to run exactly
 this. Nobody checks that it
 does.
────────────────────────────────
"#,
);

const CHANGE_YES_80: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ QUESTION ───────────────────────────────────────┐
│ builder asks                       Expires in 4h │
│ Keep this change and open a pull request?        │
│ ╌ Change  3 files  +112 -9 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ src/export/csv.ts                         +96 -4 │
│ src/export/csv.test.ts                  new  +16 │
│ src/index.ts                                  -5 │
│ In src/export/csv.ts                             │
│   12 - return rows.join(",");                    │
│   12 + return rows.map(quote).join(",");         │
│ ▸ 122 more lines                                 │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│ ❯ 1  Yes                                         │
│   2  No                                          │
│   3  Something else                              │
│                                                  │
│ builder goes on with this answer. It asks again  │
│ before an action that needs a permission.        │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const PLAIN_NO_32: (Shape, &str) = (
    Shape::Window(32, 18),
    r#"
── QUESTION ────────────────────
 builder asks     Expires in 4h
 Should I also update the
 changelog?

   1  Yes
 ❯ 2  No
   3  Something else




────────────────────────────────
 builder gets your No and goes
 on in a new run.
────────────────────────────────
"#,
);

const WORDS_80: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ PERMISSION  2 of 2 ─────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete last year's build folders?                │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│   1  Yes                                         │
│   2  Yes, and don't ask again for this exact     │
│      command until tomorrow 21:14                │
│ ❯ 3  No, and tell hello what to do instead       │
│      > Move them to archive/ first. Delete them  │
│        when the size matches.                    │
│                                                  │
│ hello gets your words and goes on in a new run.  │
└──────────────────────────────────────────────────┘
"#,
);

const WORDS_46: (Shape, &str) = (
    Shape::Window(46, 24),
    r#"
── PERMISSION  2 of 2 ────────────────────────
 hello wants to delete          Expires in 4h
 Delete last year's build folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello

   1  Yes
   2  Yes, and don't ask again for this exact
      command until tomorrow 21:14
 ❯ 3  No, and tell hello what to do instead
      > Move them to archive/ first. Delete
        them when the size matches.




──────────────────────────────────────────────
 hello gets your words and goes on in a new
 run.
──────────────────────────────────────────────
"#,
);

const WORDS_32: (Shape, &str) = (
    Shape::Window(32, 24),
    r#"
── PERMISSION  2 of 2 ──────────
 Expires in 4h
 hello wants to delete
 Delete last year's build
 folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy
   1  Yes
   2  Yes, and don't ask again
      for this exact command
      until tomorrow 21:14
 ❯ 3  No, and tell hello what
      to do instead
      > Move them to archive/
        first. Delete them when
        the size matches.
────────────────────────────────
 hello gets your words and goes
 on in a new run.
────────────────────────────────
"#,
);

const STANDING_80: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ PERMISSION  2 of 2 ─────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete last year's build folders?                │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│   1  Yes                                         │
│ ❯ 2  Yes, and don't ask again for this exact     │
│      command until ‹ tomorrow 21:14 ›            │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ Skips this question for this exact command, 20   │
│ times at most.                                   │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const STANDING_46: (Shape, &str) = (
    Shape::Window(46, 24),
    r#"
── PERMISSION  2 of 2 ────────────────────────
 hello wants to delete          Expires in 4h
 Delete last year's build folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello

   1  Yes
 ❯ 2  Yes, and don't ask again for this exact
      command until ‹ tomorrow 21:14 ›
   3  No, and tell hello what to do instead






──────────────────────────────────────────────
 Skips this question for this exact command,
 20 times at most.
──────────────────────────────────────────────
"#,
);

const STANDING_32: (Shape, &str) = (
    Shape::Window(32, 24),
    r#"
── PERMISSION  2 of 2 ──────────
 Expires in 4h
 hello wants to delete
 Delete last year's build
 folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy

   1  Yes
 ❯ 2  Yes, and don't ask again
      for this exact command
      until ‹ tomorrow 21:14 ›
   3  No, and tell hello what
      to do instead

────────────────────────────────
 Skips this question for this
 exact command, 20 times at
 most.
────────────────────────────────
"#,
);

const POST_80: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ PERMISSION ─────────────────────────────────────┐
│ digest wants to post               Expires in 4h │
│ Post the release line to #releases?              │
│ ╌ Details ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ channel  #releases                               │
│ text     v4.2.2.1 is out. It repairs the skill   │
│          graph of a running advisor.             │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes                                         │
│ ❯ 2  Yes, and don't ask again to post to         │
│      #releases until ‹ tomorrow 21:14 ›          │
│   3  No, and tell digest what to do instead      │
│                                                  │
│ Skips each question that only posts to           │
│ #releases, 20 times at most. You will not see    │
│ the text first.                                  │
└──────────────────────────────────────────────────┘
"#,
);

const POST_32: (Shape, &str) = (
    Shape::Window(32, 26),
    r#"
── PERMISSION ──────────────────
 Expires in 4h
 digest wants to post
 Post the release line to
 #releases?
 ╌ Details ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 channel  #releases
 text     v4.2.2.1 is out. It
          repairs the skill
          graph of a running
          advisor.
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
   1  Yes
 ❯ 2  Yes, and don't ask again
      to post to #releases
      until ‹ tomorrow 21:14 ›
   3  No, and tell digest what
      to do instead
────────────────────────────────
 Skips each question that only
 posts to #releases, 20 times
 at most. You will not see the
 text first.
────────────────────────────────
"#,
);

const DEPLOY: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ PERMISSION ─────────────────────────────────────┐
│ hello wants to deploy              Expires in 4h │
│ Deploy the staging build?                        │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ npm run deploy -- --env staging                  │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  ~/code/shop, your checkout, branch main      │
│                                                  │
│   1  Yes                                         │
│   2  Asks every time: deploy                     │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ hello starts nothing until you answer.           │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const NOTHING_SHOWN: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ PERMISSION ─────────────────────────────────────┐
│ hello asks                         Expires in 4h │
│ Delete last year's build folders?                │
│ hello did not show what it will run.             │
│                                                  │
│   1  Yes                                         │
│   2  Asks every time: nothing was shown          │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ hello starts nothing until you answer.           │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const NOTHING_SHOWN_32: (Shape, &str) = (
    Shape::Window(32, 20),
    r#"
── PERMISSION ──────────────────
 hello asks       Expires in 4h
 Delete last year's build
 folders?
 hello did not show what it
 will run.

   1  Yes
   2  Asks every time: nothing
      was shown
   3  No, and tell hello what
      to do instead


────────────────────────────────
 hello starts nothing until you
 answer.
────────────────────────────────
"#,
);

const CLASH_80: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ PERMISSION ─────────────────────────────────────┐
│ hello asks                         Expires in 4h │
│ Delete the old build?                            │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ npm run deploy -- --env production               │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ This is a deploy. The question says delete.      │
│ in  ~/code/shop, your checkout, branch main      │
│                                                  │
│   1  Yes                                         │
│   2  Asks every time: deploy                     │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ hello starts nothing until you answer.           │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const CLASH_32: (Shape, &str) = (
    Shape::Window(32, 24),
    r#"
── PERMISSION ──────────────────
 hello asks       Expires in 4h
 Delete the old build?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
  1  npm run deploy -- --env
  ↪  production
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 This is a deploy. The question
 says delete.
 in  ~/code/shop, your checkout
     branch main

   1  Yes
   2  Asks every time: deploy
   3  No, and tell hello what
      to do instead


────────────────────────────────
 hello starts nothing until you
 answer.
────────────────────────────────
"#,
);

const CLASH_YES: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ PERMISSION ─────────────────────────────────────┐
│ hello asks                         Expires in 4h │
│ Delete the old build?                            │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ npm run deploy -- --env production               │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ This is a deploy. The question says delete.      │
│ in  ~/code/shop, your checkout, branch main      │
│                                                  │
│ ❯ 1  Yes                                         │
│   2  Asks every time: deploy                     │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ hello is told to run this deploy. Nobody checks  │
│ that it does.                                    │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const AGAIN: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ PERMISSION  2 of 2 ─────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete last year's build folders?                │
│ Asks again: hello changed since your permission. │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│   1  Yes                                         │
│   2  Yes, and don't ask again for this exact     │
│      command until tomorrow 21:14                │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ hello starts nothing until you answer.           │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const CHANGE_80: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ QUESTION ───────────────────────────────────────┐
│ builder asks                       Expires in 4h │
│ Keep this change and open a pull request?        │
│ ╌ Change  3 files  +112 -9 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ src/export/csv.ts                         +96 -4 │
│ src/export/csv.test.ts                  new  +16 │
│ src/index.ts                                  -5 │
│ In src/export/csv.ts                             │
│   12 - return rows.join(",");                    │
│   12 + return rows.map(quote).join(",");         │
│ ▸ 122 more lines                                 │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes                                         │
│   2  No                                          │
│   3  Something else                              │
│                                                  │
│ builder starts nothing until you answer.         │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const CHANGE_46: (Shape, &str) = (
    Shape::Window(46, 24),
    r#"
── QUESTION ──────────────────────────────────
 builder asks                   Expires in 4h
 Keep this change and open a pull request?
 ╌ Change  3 files  +112 -9 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 src/export/csv.ts                     +96 -4
 src/export/csv.test.ts              new  +16
 src/index.ts                              -5
 In src/export/csv.ts
   12 - return rows.join(",");
   12 + return rows.map(quote).join(",");
 ▸ 122 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌

   1  Yes
   2  No
   3  Something else



──────────────────────────────────────────────
 builder starts nothing until you answer.
──────────────────────────────────────────────
"#,
);

const CHANGE_32: (Shape, &str) = (
    Shape::Window(32, 24),
    r#"
── QUESTION ────────────────────
 builder asks     Expires in 4h
 Keep this change and open a
 pull request?
 ╌ Change  3 files  +112 -9 ╌╌╌
 src/export/csv.ts       +96 -4
 src/export/csv.test.ts new +16
 src/index.ts                -5
 In src/export/csv.ts
   12 - return rows.join(",");
   12 + return rows.map(quote)…
 ▸ 122 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌

   1  Yes
   2  No
   3  Something else

────────────────────────────────
 builder starts nothing until
 you answer.
────────────────────────────────
"#,
);

const MANY_FILES: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ QUESTION ───────────────────────────────────────┐
│ builder asks                       Expires in 4h │
│ Keep this change and open a pull request?        │
│ ╌ Change  12 files  +350 -52 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ .github/workflows/ci.yml                   +2 -1 │
│ package.json                               +1 -1 │
│ src/export/csv.ts                         +96 -4 │
│ src/ui/export-menu.tsx                   +52 -22 │
│ src/export/csv.test.ts                  new  +60 │
│ ↓ 7 more files                                   │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes                                         │
│   2  No                                          │
│   3  Something else                              │
│                                                  │
│ Read every file name before you can say yes.     │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const FILE_FACTS: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ QUESTION ───────────────────────────────────────┐
│ builder asks                       Expires in 4h │
│ Keep this change and open a pull request?        │
│ ╌ Change  4 files  +21 -212 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ scripts/release.sh           now executable   +5 │
│ config/current                   link to ../../x │
│ src/index.ts                       deleted  -212 │
│ src/main.ts                             new  +16 │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes                                         │
│   2  No                                          │
│   3  Something else                              │
│                                                  │
│ builder starts nothing until you answer.         │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const FOLDERS: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ QUESTION ───────────────────────────────────────┐
│ builder asks                       Expires in 4h │
│ Keep this change and open a pull request?        │
│ ╌ Change  4,869 files ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ .github/workflows/ci.yml                   +2 -1 │
│ dist/                                  4,812 new │
│ src/               12 new, 4 changed, 40 deleted │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes                                         │
│   2  No                                          │
│   3  Something else                              │
│                                                  │
│ builder starts nothing until you answer.         │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const READING_80: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ QUESTION ───────────────────────────────────────┐
│ builder asks                       Expires in 4h │
│ Keep this change and open a pull request?        │
│ ╌ Change ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ Reading the change…                              │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes                                         │
│   2  No                                          │
│   3  Something else                              │
│                                                  │
│ Wait for the change or say no.                   │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const READING_32: (Shape, &str) = (
    Shape::Window(32, 18),
    r#"
── QUESTION ────────────────────
 builder asks     Expires in 4h
 Keep this change and open a
 pull request?
 ╌ Change ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 Reading the change…
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌

   1  Yes
   2  No
   3  Something else


────────────────────────────────
 Wait for the change or say no.
────────────────────────────────
"#,
);

const UNREADABLE_80: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ QUESTION ───────────────────────────────────────┐
│ builder asks                       Expires in 4h │
│ Keep this change and open a pull request?        │
│ ╌ Change ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ The change could not be read. See the steps.     │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes                                         │
│   2  No                                          │
│   3  Something else                              │
│                                                  │
│ builder starts nothing until you answer.         │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const UNREADABLE_32: (Shape, &str) = (
    Shape::Window(32, 20),
    r#"
── QUESTION ────────────────────
 builder asks     Expires in 4h
 Keep this change and open a
 pull request?
 ╌ Change ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 The change could not be read.
 See the steps.
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌

   1  Yes
   2  No
   3  Something else


────────────────────────────────
 builder starts nothing until
 you answer.
────────────────────────────────
"#,
);

const BOTH_80: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ PERMISSION ─────────────────────────────────────┐
│ builder asks                       Expires in 4h │
│ Commit this change?                              │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ git commit -am "fix the csv export"              │
│ ╌ Change  12 files  +350 -52 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ ▸ ci.yml, package.json and 10 more files         │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/413-builder   │
│                                                  │
│   1  Yes                                         │
│   2  Asks every time: not on the list of safe    │
│      commands                                    │
│   3  No, and tell builder what to do instead     │
│                                                  │
│ Read every file name before you can say yes.     │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const BOTH_80_READ: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ PERMISSION ─────────────────────────────────────┐
│ builder asks                       Expires in 4h │
│ Commit this change?                              │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ git commit -am "fix the csv export"              │
│ ╌ Change  12 files  +350 -52 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ ↑ 7 more files                                   │
│ src/export/options.ts                     +31 -6 │
│ src/export/index.ts                        +8 -2 │
│ README.md                                  +5 -1 │
│ src/export/types.ts                      new  +6 │
│ src/ui/labels.ts                           +4 -1 │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/413-builder   │
│                                                  │
│   1  Yes                                         │
│   2  Asks every time: not on the list of safe    │
│      commands                                    │
│   3  No, and tell builder what to do instead     │
│                                                  │
│ Read to the end. Now choose.                     │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const BOTH_32: (Shape, &str) = (
    Shape::Window(32, 24),
    r#"
── PERMISSION ──────────────────
 builder asks     Expires in 4h
 Commit this change?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
  1  git commit -am "fix the
  ↪  csv export"
 ╌ Change  12 files  +350 -52 ╌
 ▸ ci.yml, package.json and 10
   more files
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy
   1  Yes
   2  Asks every time: not on
      the list of safe commands
   3  No, and tell builder what
      to do instead


────────────────────────────────
 Read every file name before
 you can say yes.
────────────────────────────────
"#,
);

const BOTH_32_READ: (Shape, &str) = (
    Shape::Window(32, 24),
    r#"
── PERMISSION ──────────────────
 builder asks     Expires in 4h
 Commit this change?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
  1  git commit -am "fix the
  ↪  csv export"
 ╌ Change  12 files  +350 -52 ╌
 ↑ 11 more files
 src/ui/labels.ts         +4 -1
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy
   1  Yes
   2  Asks every time: not on
      the list of safe commands
   3  No, and tell builder what
      to do instead



────────────────────────────────
 Read to the end. Now choose.
────────────────────────────────
"#,
);

const PLAN_80: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ PERMISSION ─────────────────────────────────────┐
│ builder has a plan                 Expires in 4h │
│ May I start with this plan?                      │
│ ╌ Plan  4 steps ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ ◌ Read the lookup client                         │
│ ◌ Add an error state to the address form         │
│ ◌ Write a test for the timeout                   │
│ ◌ Open a pull request                            │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes, do this plan                           │
│   2  Asks every time: a plan                     │
│   3  No, and tell builder what to change         │
│                                                  │
│ builder starts nothing until you answer.         │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const PLAN_46: (Shape, &str) = (
    Shape::Window(46, 24),
    r#"
── PERMISSION ────────────────────────────────
 builder has a plan             Expires in 4h
 May I start with this plan?
 ╌ Plan  4 steps ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 ◌ Read the lookup client
 ◌ Add an error state to the address form
 ◌ Write a test for the timeout
 ◌ Open a pull request
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌

   1  Yes, do this plan
   2  Asks every time: a plan
   3  No, and tell builder what to change






──────────────────────────────────────────────
 builder starts nothing until you answer.
──────────────────────────────────────────────
"#,
);

const PLAN_32: (Shape, &str) = (
    Shape::Window(32, 24),
    r#"
── PERMISSION ──────────────────
 Expires in 4h
 builder has a plan
 May I start with this plan?
 ╌ Plan  4 steps ╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 ◌ Read the lookup client
 ◌ Add an error state to the
   address form
 ◌ Write a test for the timeout
 ◌ Open a pull request
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌

   1  Yes, do this plan
   2  Asks every time: a plan
   3  No, and tell builder what
      to change


────────────────────────────────
 builder starts nothing until
 you answer.
────────────────────────────────
"#,
);

const LONG_80: (Shape, &str) = (
    Shape::Window(80, 24),
    r#"
── PERMISSION  2 of 2 ──────────────────────────────────────────────────────────
 hello wants to delete                                            Expires in 4h
 Delete last year's build folders?
 ╌ Command  31 lines ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
  1  cd dist
  2  for dir in 2025-*; do
  3    test -d "$dir" || continue
  4    rm -r "$dir"
  5    echo "$dir"
  6    ls cache
 ↓ 25 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello

   1  Yes
   2  Asks every time: not on the list of safe commands
   3  No, and tell hello what to do instead


────────────────────────────────────────────────────────────────────────────────
 Read to the end before you can say yes.
────────────────────────────────────────────────────────────────────────────────
"#,
);

const LONG_46: (Shape, &str) = (
    Shape::Window(46, 24),
    r#"
── PERMISSION  2 of 2 ────────────────────────
 hello wants to delete          Expires in 4h
 Delete last year's build folders?
 ╌ Command  31 lines ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
  1  cd dist
  2  for dir in 2025-*; do
  3    test -d "$dir" || continue
  4    rm -r "$dir"
 ↓ 27 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello

   1  Yes
   2  Asks every time: not on the list of
      safe commands
   3  No, and tell hello what to do instead



──────────────────────────────────────────────
 Read to the end before you can say yes.
──────────────────────────────────────────────
"#,
);

const LONG_32: (Shape, &str) = (
    Shape::Window(32, 24),
    r#"
── PERMISSION  2 of 2 ──────────
 Expires in 4h
 hello wants to delete
 Delete last year's build
 folders?
 ╌ Command  31 lines ╌╌╌╌╌╌╌╌╌╌
  1  cd dist
  2  for dir in 2025-*; do
 ↓ 29 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy

   1  Yes
   2  Asks every time: not on
      the list of safe commands
   3  No, and tell hello what
      to do instead

────────────────────────────────
 Read to the end before you can
 say yes.
────────────────────────────────
"#,
);

const LONG_80_READ: (Shape, &str) = (
    Shape::Window(80, 24),
    r#"
── PERMISSION  2 of 2 ──────────────────────────────────────────────────────────
 hello wants to delete                                            Expires in 4h
 Delete last year's build folders?
 ╌ Command  31 lines ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 ↑ 25 more lines
 26    test -d cache || continue
 27    du -sh cache
 28  done
 29  du -sh .
 30  cd ..
 31  echo "removed"
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello

   1  Yes
   2  Asks every time: not on the list of safe commands
   3  No, and tell hello what to do instead


────────────────────────────────────────────────────────────────────────────────
 Read to the end. Now choose.
────────────────────────────────────────────────────────────────────────────────
"#,
);

const LONG_46_READ: (Shape, &str) = (
    Shape::Window(46, 24),
    r#"
── PERMISSION  2 of 2 ────────────────────────
 hello wants to delete          Expires in 4h
 Delete last year's build folders?
 ╌ Command  31 lines ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 ↑ 27 more lines
 28  done
 29  du -sh .
 30  cd ..
 31  echo "removed"
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello

   1  Yes
   2  Asks every time: not on the list of
      safe commands
   3  No, and tell hello what to do instead



──────────────────────────────────────────────
 Read to the end. Now choose.
──────────────────────────────────────────────
"#,
);

const LONG_32_READ: (Shape, &str) = (
    Shape::Window(32, 24),
    r#"
── PERMISSION  2 of 2 ──────────
 Expires in 4h
 hello wants to delete
 Delete last year's build
 folders?
 ╌ Command  31 lines ╌╌╌╌╌╌╌╌╌╌
 ↑ 29 more lines
 30  cd ..
 31  echo "removed"
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy

   1  Yes
   2  Asks every time: not on
      the list of safe commands
   3  No, and tell hello what
      to do instead


────────────────────────────────
 Read to the end. Now choose.
────────────────────────────────
"#,
);

const LONG_NO: (Shape, &str) = (
    Shape::Window(80, 24),
    r#"
── PERMISSION  2 of 2 ──────────────────────────────────────────────────────────
 hello wants to delete                                            Expires in 4h
 Delete last year's build folders?
 ╌ Command  31 lines ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
  1  cd dist
  2  for dir in 2025-*; do
  3    test -d "$dir" || continue
  4    rm -r "$dir"
  5    echo "$dir"
  6    ls cache
 ↓ 25 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello

   1  Yes
   2  Asks every time: not on the list of safe commands
 ❯ 3  No, and tell hello what to do instead
      >

────────────────────────────────────────────────────────────────────────────────
 You can say no without reading on.
────────────────────────────────────────────────────────────────────────────────
"#,
);

const MISLEADING_80: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ PERMISSION ─────────────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Remove the old test output?                      │
│ ╌ Command  3 lines ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│  1  # removes only the old test output of last   │
│  ↪  year, nothing else                           │
│  2    rm -r ~/work                               │
│  3  echo ok[60 blanks]&& rm -r ~/old             │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  ~/code/shop, your checkout, branch main      │
│                                                  │
│   1  Yes                                         │
│   2  Asks every time: this is more than one      │
│      action                                      │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ hello starts nothing until you answer.           │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const MISLEADING_32: (Shape, &str) = (
    Shape::Window(32, 24),
    r#"
── PERMISSION ──────────────────
 Expires in 4h
 hello wants to delete
 Remove the old test output?
 ╌ Command  3 lines ╌╌╌╌╌╌╌╌╌╌╌
  1  # removes only the old
  ↪  test output of last year,
  ↪  nothing else
  2    rm -r ~/work
  3  echo ok[60 blanks]&& rm -r
  ↪  ~/old
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  ~/code/shop, your checkout

   1  Yes
   2  Asks every time: this is
      more than one action
   3  No, and tell hello what
      to do instead


────────────────────────────────
"#,
);

const HIDDEN_80: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ PERMISSION ─────────────────────────────────────┐
│ hello asks                         Expires in 4h │
│ Send the report to the status page?              │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│  1  curl -H "token: <secret hidden>" -T          │
│  ↪  report.html                                  │
│  ↪  https://status<U+200B>.example/today         │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ The command does not show a send.                │
│ in  ~/code/shop, your checkout, branch main      │
│                                                  │
│   1  Yes is not possible: part of the command is │
│      hidden                                      │
│   2  Asks every time: part of the command is     │
│      hidden                                      │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ Say no and ask hello to name the secret by its   │
│ variable.                                        │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const HIDDEN_32: (Shape, &str) = (
    Shape::Window(32, 27),
    r#"
── PERMISSION ──────────────────
 hello asks       Expires in 4h
 Send the report to the status
 page?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
  1  curl -H "token: <secret
  ↪  hidden>" -T report.html
  ↪  https://status<U+200B>.
  ↪  example/today
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 The command does not show a
 send.
 in  ~/code/shop, your checkout
     branch main

   1  Yes is not possible: part
      of the command is hidden
   2  Asks every time: part of
      the command is hidden
   3  No, and tell hello what
      to do instead
────────────────────────────────
 Say no and ask hello to name
 the secret by its variable.
────────────────────────────────
"#,
);

const OPENED_80: (Shape, &str) = (
    Shape::Window(80, 24),
    r#"
── QUESTION ────────────────────────────────────────────────────────────────────
 builder asks                                                     Expires in 4h
 Keep this change and open a pull request?
 ╌ Change  3 files  +112 -9 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 src/export/csv.ts                                                       +96 -4
 @@ 10,4 → 10,96 @@
   10   export function toCsv(rows: string[][]): string {
   11     if (rows.length === 0) return "";
   12 -   return rows.join(",");
   12 +   return rows.map(quote).join(",");
   13 + }
   14 +
   15 + function quote(cell: string[]): string {
   16 +   return cell.map(escape);
 ↓ 116 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
   1  Yes
   2  No
   3  Something else
────────────────────────────────────────────────────────────────────────────────
 builder starts nothing until you answer.
────────────────────────────────────────────────────────────────────────────────
"#,
);

const OPENED_46: (Shape, &str) = (
    Shape::Window(46, 24),
    r#"
── QUESTION ──────────────────────────────────
 builder asks                   Expires in 4h
 Keep this change and open a pull request?
 ╌ Change  3 files  +112 -9 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 src/export/csv.ts                     +96 -4
 @@ 10,4 → 10,96 @@
   10   export function toCsv(rows:
    ↪   string[][]): string {
   11     if (rows.length === 0) return "";
   12 -   return rows.join(",");
   12 +   return rows.map(quote).join(",");
   13 + }
   14 +
   15 + function quote(cell: string[]):
 ↓ 118 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
   1  Yes
   2  No
   3  Something else
──────────────────────────────────────────────
 builder starts nothing until you answer.
──────────────────────────────────────────────
"#,
);

const OPENED_32: (Shape, &str) = (
    Shape::Window(32, 24),
    r#"
── QUESTION ────────────────────
 builder asks     Expires in 4h
 Keep this change and open a
 pull request?
 ╌ Change  3 files  +112 -9 ╌╌╌
 src/export/csv.ts       +96 -4
 @@ 10,4 → 10,96 @@
   10   export function
    ↪   toCsv(rows:
    ↪   string[][]): string {
   11     if (rows.length ===
    ↪   0) return "";
   12 -   return
 ↓ 122 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
   1  Yes
   2  No
   3  Something else
────────────────────────────────
 builder starts nothing until
 you answer.
────────────────────────────────
"#,
);

const REPLIES_80: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ QUESTION ───────────────────────────────────────┐
│ hello asks                         Expires in 4h │
│ Should this run widen the scope of 014 or hand   │
│ the small windows to a new spec?                 │
│                                                  │
│   1  Widen the scope of 014 and keep building    │
│   2  Split it into a new spec                    │
│   3  Stop the run                                │
│   4  Something else                              │
│                                                  │
│ hello starts nothing until you answer.           │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const REPLIES_46: (Shape, &str) = (
    Shape::Window(46, 24),
    r#"
── QUESTION ──────────────────────────────────
 hello asks                     Expires in 4h
 Should this run widen the scope of 014 or
 hand the small windows to a new spec?

   1  Widen the scope of 014 and keep
      building
 ❯ 2  Split it into a new spec
   3  Stop the run
   4  Something else









──────────────────────────────────────────────
 hello goes on with this answer in a new run.
──────────────────────────────────────────────
"#,
);

const REPLIES_32: (Shape, &str) = (
    Shape::Window(32, 24),
    r#"
── QUESTION ────────────────────
 hello asks       Expires in 4h
 Should this run widen the
 scope of 014 or hand the small
 windows to a new spec?

   1  Widen the scope of 014
      and keep building
 ❯ 2  Split it into a new spec
   3  Stop the run
   4  Something else







────────────────────────────────
 hello goes on with this answer
 in a new run.
────────────────────────────────
"#,
);

const REPLIES_WORDS: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ QUESTION ───────────────────────────────────────┐
│ hello asks                         Expires in 4h │
│ Should this run widen the scope of 014 or hand   │
│ the small windows to a new spec?                 │
│                                                  │
│   1  Widen the scope of 014 and keep building    │
│   2  Split it into a new spec                    │
│   3  Stop the run                                │
│ ❯ 4  Something else                              │
│      > widen it, but keep the phone sizes        │
│                                                  │
│ hello goes on with your words in a new run.      │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const OWN_80: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ QUESTION ───────────────────────────────────────┐
│ digest asks                       Expires in 23h │
│ Which channel should I post to?                  │
│                                                  │
│ ❯ 1  Your answer                                 │
│      > #releases                                 │
│                                                  │
│ digest goes on with your words in a new run.     │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const OWN_32: (Shape, &str) = (
    Shape::Window(32, 18),
    r#"
── QUESTION ────────────────────
 digest asks     Expires in 23h
 Which channel should I post
 to?

 ❯ 1  Your answer
      > #releases





────────────────────────────────
 digest goes on with your words
 in a new run.
────────────────────────────────
"#,
);

const MEMORY: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ MEMORY ─────────────────────────────────────────┐
│ hello wants to remember this       Expires in 6d │
│ Releases go out on Tuesday, never on Friday.     │
│                                                  │
│   1  Yes, remember this                          │
│   2  No                                          │
│                                                  │
│ Nothing is remembered until you answer.          │
└──────────────────────────────────────────────────┘
"#,
);

const SKILL_80: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ SKILL ──────────────────────────────────────────┐
│ hello wants to add a skill         Expires in 6d │
│ ╌ Skill  release-notes  84 lines ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│  1  ---                                          │
│  2  name: release-notes                          │
│  3  description: "Writes the notes of a release  │
│  ↪  from the last tag."                          │
│ ↓ 81 more lines                                  │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes, install it                             │
│   2  No                                          │
│                                                  │
│ All bots of this repository can use it. Read to  │
│ the end before you can say yes.                  │
└──────────────────────────────────────────────────┘
"#,
);

const SKILL_46: (Shape, &str) = (
    Shape::Window(46, 24),
    r#"
── SKILL ─────────────────────────────────────
 hello wants to add a skill     Expires in 6d
 ╌ Skill  release-notes  84 lines ╌╌╌╌╌╌╌╌╌╌╌
  1  ---
  2  name: release-notes
  3  description: "Writes the notes of a
  ↪  release from the last tag."
  4  allowed-tools: ["Read"]
 ↓ 80 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌

   1  Yes, install it
   2  No





──────────────────────────────────────────────
 All bots of this repository can use it. Read
 to the end before you can say yes.
──────────────────────────────────────────────
"#,
);

const SKILL_32: (Shape, &str) = (
    Shape::Window(32, 23),
    r#"
── SKILL ───────────────────────
 Expires in 6d
 hello wants to add a skill
 ╌ Skill  release-notes ╌╌╌╌╌╌╌
  1  ---
  2  name: release-notes
  3  description: "Writes the
  ↪  notes of a release from
  ↪  the last tag."
 ↓ 81 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌

   1  Yes, install it
   2  No


────────────────────────────────
 All bots of this repository
 can use it. Read to the end
 before you can say yes.
────────────────────────────────
"#,
);

const TEST: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ TEST ───────────────────────────────────────────┐
│ hello wants to keep a test         Expires in 6d │
│ ╌ Test  empty-address ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ input     An order without a street              │
│ expected  completed, answer holds "Which street" │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes, keep it                                │
│   2  No                                          │
│                                                  │
│ Later runs of hello are checked against it.      │
└──────────────────────────────────────────────────┘
"#,
);

const PLACEHOLDER_80: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ SKILL ──────────────────────────────────────────┐
│ hello wants to add a skill         Expires in 6d │
│ ╌ Skill  release-notes  84 lines ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ ↑ 2 more lines                                   │
│  3  description: "Proposed from run              │
│  ↪  20261222T201502Z-7f3a9c1e of bot hello.      │
│  ↪  Rewrite this line before the skill goes      │
│  ↪  live."                                       │
│ ↓ 81 more lines                                  │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ Write its description in this file:              │
│   ~/.local/state/system-skilled-bots/            │
│   acme%2Fshop/proposals/                         │
│   20261222T201502Z-7f3a9c1e/draft                │
│                                                  │
│   1  Yes is not possible: its description is not │
│      written yet                                 │
│   2  No                                          │
│                                                  │
│ Nothing is installed until you answer.           │
└──────────────────────────────────────────────────┘
"#,
);

const PLACEHOLDER_32: (Shape, &str) = (
    Shape::Window(32, 30),
    r#"
── SKILL ───────────────────────
 Expires in 6d
 hello wants to add a skill
 ╌ Skill  release-notes ╌╌╌╌╌╌╌
 ↑ 2 more lines
  3  description: "Proposed
  ↪  from run 20261222T201502Z-
  ↪  7f3a9c1e of bot hello.
  ↪  Rewrite this line before
  ↪  the skill goes live."
 ↓ 81 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 Write its description in this
 file:
   ~/.local/state/
   system-skilled-bots/
   acme%2Fshop/proposals/
   20261222T201502Z-7f3a9c1e/
   draft

   1  Yes is not possible: its
      description is not
      written yet
   2  No
────────────────────────────────
 Nothing is installed until you
 answer.
────────────────────────────────
"#,
);

const NO_TEXT: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ SKILL ──────────────────────────────────────────┐
│ hello wants to add a skill         Expires in 6d │
│ ╌ Skill  release-notes ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ The text could not be read.                      │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes is not possible: nothing to read        │
│   2  No                                          │
│                                                  │
│ Nothing is installed until you answer.           │
└──────────────────────────────────────────────────┘
"#,
);

const FAILED: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ FAILED ─────────────────────────────────────────┐
│ nightly-report failed                            │
│ The run of 02:00 failed: the postcheck failed.   │
│                                                  │
│   1  Seen, close this                            │
│                                                  │
│ Closing changes nothing for the bot.             │
└──────────────────────────────────────────────────┘
"#,
);

const WARNING: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ WARNING ────────────────────────────────────────┐
│ hello, run of 14:10                              │
│ The git config of this repository changed during │
│ this run.                                        │
│ ╌ Details  2 keys ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ core.hooksPath     .husky → /tmp/x               │
│ credential.helper  now store                     │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Seen, close this                            │
│                                                  │
│ Nothing was undone.                              │
└──────────────────────────────────────────────────┘
"#,
);

const SENDING: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ PERMISSION  2 of 2 ─────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete last year's build folders?                │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│ ❯ 1  Yes                                         │
│   2  Yes, and don't ask again for this exact     │
│      command until tomorrow 21:14                │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ Sending Yes to hello…                            │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const REFUSED: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ PERMISSION  2 of 2 ─────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete last year's build folders?                │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│   1  Yes                                         │
│   2  Yes, and don't ask again for this exact     │
│      command until tomorrow 21:14                │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ Not sent. You may not answer for this bot.       │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const EXPIRED_80: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ EXPIRED ────────────────────────────────────────┐
│ hello wants to delete                            │
│ Delete last year's build folders?                │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│ Nobody answered by 01:14. No new run was         │
│ started.                                         │
└──────────────────────────────────────────────────┘
"#,
);

const NOTHING_SHOWN_46: (Shape, &str) = (
    Shape::Window(46, 17),
    r#"
── PERMISSION ────────────────────────────────
 hello asks                     Expires in 4h
 Delete last year's build folders?
 hello did not show what it will run.

   1  Yes
   2  Asks every time: nothing was shown
   3  No, and tell hello what to do instead




──────────────────────────────────────────────
 hello starts nothing until you answer.
──────────────────────────────────────────────
"#,
);

const DETAILS_46: (Shape, &str) = (
    Shape::Window(46, 23),
    r#"
── PERMISSION ────────────────────────────────
 hello wants to delete          Expires in 4h
 Delete the old build folder?
 ╌ Details ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 command.0  rm
 command.1  -r
 command.2  a b
 env.CI     true
 note       ""
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌

   1  Yes
   2  Asks every time: the details change
   3  No, and tell hello what to do instead




──────────────────────────────────────────────
 hello starts nothing until you answer.
──────────────────────────────────────────────
"#,
);

const CUT: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ PERMISSION ─────────────────────────────────────┐
│ hello wants to send                Expires in 4h │
│ Send the report to the status page?              │
│ ╌ Command  3 lines ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│  1  cat <<'END' | mail anna@example.com          │
│  2  Good morning Anna,                           │
│  3  the report of today follows.                 │
│ Only the first part of it is shown.              │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  ~/code/shop, your checkout, branch main      │
│                                                  │
│   1  Yes is not possible: part of the command is │
│      missing                                     │
│   2  Asks every time: part of the command is     │
│      missing                                     │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ Say no and ask hello to show less.               │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
"#,
);

const SWITCHED_OFF: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ STOPPED ────────────────────────────────────────┐
│ hello is off                                     │
│ It failed 10 runs in a row, most often because   │
│ the postcheck failed.                            │
│                                                  │
│   1  Switch it on again                          │
│   2  Leave it off                                │
│                                                  │
│ hello starts nothing while it is off.            │
└──────────────────────────────────────────────────┘
"#,
);

const SPEND_PAUSED: (Shape, &str) = (
    Shape::Box,
    r#"
┌─ STOPPED ────────────────────────────────────────┐
│ hello is paused                                  │
│ It spent $5.00 of $5.00 in 24 hours.             │
│                                                  │
│   1  Go on                                       │
│   2  Leave it paused                             │
│                                                  │
│ Go on lets hello spend again.                    │
└──────────────────────────────────────────────────┘
"#,
);

/// The answers under the mouse draw their five states apart in every look: at rest, under the
/// pointer, pressed, chosen and locked. No state moves a word.
#[test]
fn the_states_of_an_answer_draw_apart() {
    let long: Vec<String> = (1..=60).map(|n| format!("rm part-{n:02}")).collect();
    for options in [
        Options::default(),
        Options {
            tier: Tier::Rgb,
            ..Options::default()
        },
        Options {
            tier: Tier::C256,
            ..Options::default()
        },
        Options {
            tier: Tier::Rgb,
            mono: true,
            ..Options::default()
        },
        Options {
            tier: Tier::Rgb,
            ascii: true,
            ..Options::default()
        },
    ] {
        let mut state = screen(80, 30, delete());
        state.mouse = true;
        card_drawn(&mut state);
        let yes = |state: &State| {
            let all = buttons(state);
            all.into_iter()
                .find(|(button, _)| matches!(button, Button::Answer(_, 1)))
        };
        let (button, cells) = yes(&state).expect("a yes to press");
        // The box stands on the page's first column now, so the button's rect starts there and the
        // window is the rect itself: it holds the mark of the chosen answer one cell before the
        // painted button, and the styling of every state.
        let drawn = |state: &State| -> Vec<Cell> {
            let mut terminal = Terminal::new(TestBackend::new(80, 30)).expect("a terminal");
            terminal
                .draw(|frame| bots_tui::screens::draw(frame, state, &options))
                .expect("the frame draws");
            let buffer = terminal.backend().buffer();
            (cells.x..cells.right())
                .map(|x| buffer[(x, cells.y)].clone())
                .collect()
        };
        let rest = drawn(&state);
        state.hover = Some(button.clone());
        let pointed = drawn(&state);
        state.armed = Some(Armed {
            cell: (cells.x, cells.y),
            button: Some(button),
        });
        let pressed = drawn(&state);
        (state.hover, state.armed) = (None, None);
        assert!(state.card.as_mut().expect("a card").choose(1));
        let chosen = drawn(&state);

        let mut locked = screen(
            80,
            30,
            over(delete(), json!({ "args": { "command": long.join("\n") } })),
        );
        locked.mouse = true;
        card_drawn(&mut locked);
        assert!(yes(&locked).is_none(), "an unread yes is no button");
        let row = frame(&locked)
            .0
            .iter()
            .position(|row| row.contains("1  Yes"));
        let row = row.expect("the locked yes is drawn") as u16;
        let mut terminal = Terminal::new(TestBackend::new(80, 30)).expect("a terminal");
        terminal
            .draw(|frame| bots_tui::screens::draw(frame, &locked, &options))
            .expect("the frame draws");
        let buffer = terminal.backend().buffer();
        let locked: Vec<Cell> = (cells.x..cells.right())
            .map(|x| buffer[(x, row)].clone())
            .collect();

        let states = [rest, pointed, pressed, chosen, locked];
        for (at, one) in states.iter().enumerate() {
            for other in &states[..at] {
                assert_ne!(one, other, "{options:?}");
            }
        }
    }
}
