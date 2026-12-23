#!/usr/bin/env python3
"""Build deltas/iter-002.jsonl and the gateway event file for iteration 2.

Verifies every citation quote as a whitespace-collapsed substring of its cited
line range before writing anything. Exits non-zero on any mismatch.
Run from the repository root.
"""
import json
import re
import sys

P = "/Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question"
B = ".skilled/skills/system-skilled-bots/runtime/bots-tui"
E = "specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md"
LINEAGE = "specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-2"
SESSION = "fanout-vibe-2-1798060095932-6ve8hx"

def collapse(text):
    return re.sub(r"\s+", " ", text).strip()

def check(ref, quote):
    path, span = ref.rsplit(":", 1)
    if "-" in span:
        start, end = (int(x) for x in span.split("-"))
    else:
        start = end = int(span)
    with open(path, encoding="utf-8") as fh:
        lines = fh.read().splitlines()
    region = "\n".join(lines[start - 1:end])
    ok = collapse(quote) in collapse(region)
    if not ok:
        print(f"MISMATCH {ref}\n  quote: {quote[:120]}\n  region: {collapse(region)[:220]}")
    return ok

FOCUS = ("Frontier node F-1-002 (depth 1, scope /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question): "
         "The question plugin rpiv-ask-user-question 2.16.0: what are its schema, states, keys, previews, notes, multi-select, review step, "
         "external editor and fallbacks, and what would a fork mean for a Rust app and connect to our needs-you items and approve cards?")
KEY_Q = ("The question plugin rpiv-ask-user-question 2.16.0: what are its schema, states, keys, previews, notes, multi-select, review step, "
         "external editor and fallbacks, and what would a fork mean for a Rust app and connect to our needs-you items and approve cards?")

findings = [
    ("f-iter002-001",
     "Our app surfaces bot questions as cards in a needs-you flow: the board row group word is needs_you and open_items counts the bot's open questions, Ctrl+N and Alt+N open the next waiting question, and the card Sort enum covers Ask, Memory, Skill, Test, Failed, Warning, SwitchedOff and SpendPaused.",
     [f"{B}/src/model.rs:634-636", f"{B}/src/keys/permissions.rs:112-122", f"{B}/src/state/card.rs:100-130"],
     [{"ref": f"{B}/src/model.rs:634", "quote": "The group word: needs_you, failed, working, scheduled, done or idle."},
      {"ref": f"{B}/src/model.rs:636", "quote": "How many of the bot's questions are open."},
      {"ref": f"{B}/src/keys/permissions.rs:117-119", "quote": "action: Action::NextNeedsYou, label: \"Ctrl+N Next question\", description: \"Open the next question that waits\","},
      {"ref": f"{B}/src/state/card.rs:100", "quote": "pub enum Sort {"},
      {"ref": f"{B}/src/state/card.rs:102", "quote": "Ask(Box<Ask>),"},
      {"ref": f"{B}/src/state/card.rs:130", "quote": "SpendPaused,"}]),
    ("f-iter002-002",
     "Our app separates approval from answer at the type level: Asks::Approval is a yes to an action and Asks::Answer is an answer which approves nothing; the plugin's answer kinds option, custom and multi carry no approval flag, so approval semantics would have to stay in our runtime rather than move into a forked dialog.",
     [f"{B}/src/state/card.rs:183-188", f"{P}/tool/types.ts:110-112"],
     [{"ref": f"{B}/src/state/card.rs:184-185", "quote": "A yes to an action."},
      {"ref": f"{B}/src/state/card.rs:186-187", "quote": "An answer, which approves nothing."},
      {"ref": f"{P}/tool/types.ts:110-112", "quote": "kind: \"option\" | \"custom\" | \"multi\"; answer: string | null; selected?: string[];"}]),
    ("f-iter002-003",
     "Sending an answer in our app already takes two deliberate steps: the first Enter chooses and sends nothing, only a later Enter sends, and the update path produces send effects only for Enter::Send; the plugin's Enter confirms a focused option in one step, so porting the plugin's one-step confirm conflicts with the fixed decision that sending an answer takes two deliberate steps, named as a choice for the operator and not settled.",
     [f"{B}/src/state/card.rs:755-758", f"{B}/src/update/overlay.rs:309-322", f"{P}/docs/keyboard.md:11"],
     [{"ref": f"{B}/src/state/card.rs:755-756", "quote": "It takes the typed word away, chooses this number and sends nothing."},
      {"ref": f"{B}/src/state/card.rs:757-758", "quote": "It sends this. Send(Reply),"},
      {"ref": f"{B}/src/update/overlay.rs:320", "quote": "Enter::Send(reply) => effects = send(state, reply),"},
      {"ref": f"{P}/docs/keyboard.md:11", "quote": "| `Enter` | Confirm the focused option, commit typed text, close notes, or activate the focused Submit-picker row. | Everywhere |"}]),
    ("f-iter002-004",
     "Our send words name the consequence per answer: Send Yes, Send Yes for {} h, Send No, Send your words and Send {number}; the plugin's review step is a fixed two-row picker labelled Submit answers and Cancel, so a fork could port the explicit review tab but our footer already names what a send would send.",
     [f"{B}/src/state/card.rs:1609-1620", f"{P}/view/components/submit-picker.ts:6-11"],
     [{"ref": f"{B}/src/state/card.rs:1609", "quote": "pub fn send_words(&self) -> String {"},
      {"ref": f"{B}/src/state/card.rs:1614", "quote": "Some(Answer::Yes) => \"Send Yes\".to_string(),"},
      {"ref": f"{P}/view/components/submit-picker.ts:6-11", "quote": "const ACTIVE_POINTER = \"❯ \"; const INACTIVE_POINTER = \"  \"; const NUMBER_SEPARATOR = \". \"; export const SUBMIT_LABEL = \"Submit answers\"; export const CANCEL_LABEL = \"Cancel\";"}]),
    ("f-iter002-005",
     "The hold-back rule is already modeled end to end in our card: Ask.masked records that a stored secret was taken out of the action, Note::Masked says so on the card, a masked action locks Yes with Say no: hidden secret., and the runtime refusal code answer-secret returns not_sent with Your words hold a stored secret.; the plugin schema has no secret-masking concept, so a fork must keep our hold-back and must not let ported behaviour echo stored secrets, with any parity gap named for the operator.",
     [f"{B}/src/state/card.rs:159-160", f"{B}/src/state/card.rs:539-540", f"{B}/src/state/card.rs:1321", f"{B}/src/state/card.rs:1729"],
     [{"ref": f"{B}/src/state/card.rs:159-160", "quote": "Whether a stored secret was taken out of the action, absent from an older runtime. pub masked: Option<bool>,"},
      {"ref": f"{B}/src/state/card.rs:539-540", "quote": "A secret was taken out of the action. Masked,"},
      {"ref": f"{B}/src/state/card.rs:1321", "quote": "Lock::Never(Gap::Masked) => &[\"Say no: hidden secret.\"],"},
      {"ref": f"{B}/src/state/card.rs:1729", "quote": "\"answer-secret\" => not_sent(\"Your words hold a stored secret.\", false),"}]),
    ("f-iter002-006",
     "Our cards have no multi-select: replies are a flat Vec<String> chosen with digit keys 1-9, each answer row carrying its number; the plugin's multi-select uses checkbox rows [✔] and [ ] with Enter toggling and Next plus Enter committing, so porting it means new state, a checked set per question plus a commit row, not a translation of existing state.",
     [f"{B}/src/state/card.rs:152-153", f"{B}/src/keys/overlay.rs:41-44", f"{B}/src/layout/overlay/card.rs:253", f"{P}/view/components/multi-select-view.ts:10-11", f"{P}/docs/keyboard.md:29-32"],
     [{"ref": f"{B}/src/state/card.rs:153", "quote": "pub replies: Vec<String>,"},
      {"ref": f"{B}/src/keys/overlay.rs:41-44", "quote": "key: KeyMatch::Digit, when: &[], action: Action::Pick(0), label: \"1-9 Choose\","},
      {"ref": f"{B}/src/layout/overlay/card.rs:253", "quote": "Chooses the answer with this number."},
      {"ref": f"{P}/view/components/multi-select-view.ts:10-11", "quote": "const CHECKED = \"[✔]\"; const UNCHECKED = \"[ ]\";"},
      {"ref": f"{P}/docs/keyboard.md:29-32", "quote": "In a multi-select question, `Enter` on a regular row toggles its checkbox exactly like `Space`. It does not submit. Focus `Next` and press `Enter` to commit the question."}]),
    ("f-iter002-007",
     "Our cards have no operator-typed notes: the Note type is app-generated, clash notes built in notes(); the plugin's n key opens per-question and global notes kept in a side band, and a global note alone still returns an answered result, which conflicts with our waiting-question counting where the title place 2 of 2 shows only while more than one question waits; the notes gap and the answered-semantics conflict are named for the operator.",
     [f"{B}/src/state/card.rs:518", f"{B}/src/state/card.rs:1218", f"{B}/src/state/card.rs:498-503", f"{P}/docs/keyboard.md:66-77"],
     [{"ref": f"{B}/src/state/card.rs:518", "quote": "pub struct Note {"},
      {"ref": f"{B}/src/state/card.rs:1218", "quote": "pub fn notes(&self) -> Vec<Note> {"},
      {"ref": f"{B}/src/state/card.rs:501-502", "quote": "`2 of 2`, only while more than one question waits."},
      {"ref": f"{P}/docs/keyboard.md:66-67", "quote": "Notes are stored in a side-band keyed by tab index, not inside the answer"},
      {"ref": f"{P}/docs/keyboard.md:75-77", "quote": "It lives outside every answer, so it survives tab switches and never marks a question as answered; it reaches the model as `global note: <text>`, and submitting with nothing but a global note still returns an answered result rather than a decline."}]),
    ("f-iter002-008",
     "Our app already runs an external editor on a temp file seeded with the draft, lifted from OpenAI Codex codex-rs and wired through open_editor, but only for the chat draft through update::chat::on_editor_done, not for card answers; the plugin's Ctrl+G edits the custom-answer draft in a temp file named answer.md, so wiring our existing editor to the card's own-words answer is a small fork, and the licence duty for translated code is already recorded.",
     [f"{B}/src/external_editor.rs:29", f"{B}/src/app.rs:291-306", f"{P}/state/external-editor.ts:41", f"{E}:178"],
     [{"ref": f"{B}/src/external_editor.rs:29", "quote": "Lifted from OpenAI Codex, codex-rs/tui/src/external_editor.rs"},
      {"ref": f"{B}/src/app.rs:291", "quote": "fn open_editor(&mut self, command: &[String], draft: &str) {"},
      {"ref": f"{B}/src/app.rs:302", "quote": "crate::update::chat::on_editor_done("},
      {"ref": f"{P}/state/external-editor.ts:41", "quote": "const tempFile = join(tempDir, \"answer.md\");"},
      {"ref": f"{E}:178", "quote": "Any copied or translated code needs a section in"}]),
    ("f-iter002-009",
     "Our previews are counts, not markdown: Shows offers Nothing, Command { lines }, Plan { steps } and Details; the plugin renders option preview markdown side-by-side only at 100 columns or wider, so porting previews means markdown rendering beside each reply, and ratatui feasibility belongs to another lineage's node, so this iteration names the gap only.",
     [f"{B}/src/state/card.rs:192-207", f"{P}/view/components/preview/preview-layout-decider.ts:7", f"{P}/view/components/preview/preview-layout-decider.ts:37"],
     [{"ref": f"{B}/src/state/card.rs:192", "quote": "pub enum Shows {"},
      {"ref": f"{B}/src/state/card.rs:196-197", "quote": "A command and how many lines it has."},
      {"ref": f"{B}/src/state/card.rs:201-202", "quote": "A plan and how many steps it has."},
      {"ref": f"{B}/src/state/card.rs:206-207", "quote": "Fields with their values."},
      {"ref": f"{P}/view/components/preview/preview-layout-decider.ts:7", "quote": "export const PREVIEW_MIN_WIDTH = 100;"},
      {"ref": f"{P}/view/components/preview/preview-layout-decider.ts:37", "quote": "return terminalWidth >= PREVIEW_MIN_WIDTH && paneWidth >= PREVIEW_MIN_WIDTH ? \"side-by-side\" : \"stacked\";"}]),
    ("f-iter002-010",
     "Our card carries expiry and place that the plugin schema has no field for: the title place 2 of 2 shows only while more than one question waits and Deadline carries a last_hour flag; the plugin's question schema carries no expiry or place field, so a fork must keep our asynchronous expiry model rather than adopt the plugin's synchronous modal model.",
     [f"{B}/src/state/card.rs:498-515"],
     [{"ref": f"{B}/src/state/card.rs:501-502", "quote": "`2 of 2`, only while more than one question waits."},
      {"ref": f"{B}/src/state/card.rs:507", "quote": "pub struct Deadline {"},
      {"ref": f"{B}/src/state/card.rs:513", "quote": "pub last_hour: bool,"}]),
    ("f-iter002-011",
     "Our permission offer rides on the question: Standing::Offer { covers, max_hours } or Standing::None { because }, Covers is Action or Place { kind }, one permission answers at most PERMISSION_USES = 20 questions, the durations are HOURS [1, 4, 8, 24], and Kind::always_asks keeps Merge, Deploy, Pay and Credentials permission-less; the plugin schema has no permission field, so a forked dialog would need our runtime to keep supplying the offer.",
     [f"{B}/src/state/card.rs:316-340", f"{B}/src/state/card.rs:32-35", f"{B}/src/state/card.rs:271-275"],
     [{"ref": f"{B}/src/state/card.rs:316", "quote": "pub enum Standing {"},
      {"ref": f"{B}/src/state/card.rs:318", "quote": "Offer {"},
      {"ref": f"{B}/src/state/card.rs:322", "quote": "max_hours: u32,"},
      {"ref": f"{B}/src/state/card.rs:325", "quote": "None {"},
      {"ref": f"{B}/src/state/card.rs:333", "quote": "pub enum Covers {"},
      {"ref": f"{B}/src/state/card.rs:335", "quote": "Action,"},
      {"ref": f"{B}/src/state/card.rs:337", "quote": "Place {"},
      {"ref": f"{B}/src/state/card.rs:35", "quote": "const PERMISSION_USES: u32 = 20;"},
      {"ref": f"{B}/src/state/card.rs:32", "quote": "const HOURS: [u32; 4] = [1, 4, 8, 24];"},
      {"ref": f"{B}/src/state/card.rs:274", "quote": "Kind::Merge | Kind::Deploy | Kind::Pay | Kind::Credentials"}]),
    ("f-iter002-012",
     "Fork mechanics and licence: the plugin is MIT, and the earlier research records that porting from TypeScript to our Rust ratatui app means translating rules, not copying code, with copied or translated code owing a THIRD-PARTY-NOTICES section; a fork of the plugin is therefore a rewrite of its state machine and key router in Rust, not a code copy.",
     [f"{P}/package.json:15", f"{E}:163-178"],
     [{"ref": f"{P}/package.json:15", "quote": "\"license\": \"MIT\""},
      {"ref": f"{E}:165", "quote": "Both programs are TypeScript and ours is Rust with ratatui, so \"port\" means translate."},
      {"ref": f"{E}:178", "quote": "Any copied or translated code needs a section in"}]),
]

iteration_record = {
    "type": "iteration",
    "iteration": 2,
    "run": 2,
    "runId": SESSION,
    "sessionId": SESSION,
    "lineageId": SESSION,
    "mode": "research",
    "target_agent": "deep-research",
    "agent_definition_loaded": True,
    "resolved_route": "Resolved route: mode=research target_agent=deep-research",
    "newInfoRatio": 1.0,
    "status": "complete",
    "focus": FOCUS,
    "findingsCount": len(findings),
    "noveltyJustification": "All 12 findings were new: this is the first iteration on the fork-for-Rust half of node F-1-002 and every finding cites our app source lines opened for the first time in this lineage.",
    "ruledOut": [
        "Reading the whole of state/card.rs, state/attention.rs or layout/overlay/card.rs: the read budget allows only targeted ranges and the rg anchors answered the fork questions",
        "Rereading the plugin sources: iteration 1 already captured them with verified line numbers",
        "Stopping after the reducer marked the question resolved: the dispatch fixes maxIterations at 2 and the fork half was still uncovered",
    ],
    "toolsUsed": ["bash", "write_file"],
    "sourcesQueried": [
        f"{B}/src/components/question_card.rs",
        f"{B}/src/state/card.rs",
        f"{B}/src/keys/permissions.rs",
        f"{B}/src/keys/overlay.rs",
        f"{B}/src/update/overlay.rs",
        f"{B}/src/app.rs",
        f"{B}/src/external_editor.rs",
        f"{B}/src/layout/overlay/card.rs",
        f"{B}/src/model.rs",
        E,
        f"{P}/package.json",
        f"{LINEAGE}/deep-research-strategy.md",
        f"{LINEAGE}/frontier-focus.txt",
    ],
    "keyQuestions": [KEY_Q],
    "answeredQuestions": [KEY_Q],
    "focusTrack": "fork-rust",
    "edgeCase": "contradictory-evidence",
}

ok = True
for fid, label, sources, citations in findings:
    for cit in citations:
        if not check(cit["ref"], cit["quote"]):
            ok = False
if not ok:
    print("QUOTE VERIFICATION FAILED; nothing written")
    sys.exit(1)

rows = [iteration_record]
for fid, label, sources, citations in findings:
    rows.append({
        "type": "finding",
        "id": fid,
        "label": label,
        "iteration": 2,
        "sources": sources,
        "citations": citations,
        "oracleKind": "citation",
    })

with open(f"{LINEAGE}/deltas/iter-002.jsonl", "w", encoding="utf-8") as fh:
    for row in rows:
        fh.write(json.dumps(row, ensure_ascii=False) + "\n")

with open(f"{LINEAGE}/.gateway-events/iter-002.json", "w", encoding="utf-8") as fh:
    json.dump(iteration_record, fh, ensure_ascii=False)

print(f"OK: {len(findings)} findings, all quotes verified; delta and gateway event written")
