#!/usr/bin/env python3
"""Build deltas/iter-001.jsonl and the gateway event file for iteration 1.

Verifies every citation quote as a whitespace-collapsed substring of its cited
line range before writing anything. Exits non-zero on any mismatch.
"""
import json
import re
import sys

P = "/Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question"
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
        print(f"MISMATCH {ref}\n  quote: {quote[:120]}\n  region: {collapse(region)[:200]}")
    return ok

FOCUS = ("Frontier node F-1-002 (depth 1, scope /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question): "
         "The question plugin rpiv-ask-user-question 2.16.0: what are its schema, states, keys, previews, notes, multi-select, review step, "
         "external editor and fallbacks, and what would a fork mean for a Rust app and connect to our needs-you items and approve cards?")
KEY_Q = ("The question plugin rpiv-ask-user-question 2.16.0: what are its schema, states, keys, previews, notes, multi-select, review step, "
         "external editor and fallbacks, and what would a fork mean for a Rust app and connect to our needs-you items and approve cards?")

findings = [
    ("f-iter001-001",
     "Schema limits: ask_user_question takes 1 to 4 questions; each question carries 2 to 4 options, a header of at most 16 characters, option labels of at most 60 characters, and an optional multiSelect boolean defaulting to false.",
     [f"{P}/tool/types.ts:4-8"],
     [{"ref": f"{P}/tool/types.ts:4-8",
       "quote": "export const MAX_QUESTIONS = 4; export const MIN_OPTIONS = 2; export const MAX_OPTIONS = 4; export const MAX_HEADER_LENGTH = 16; export const MAX_LABEL_LENGTH = 60;"}]),
    ("f-iter001-002",
     "Reserved labels: authoring an option labelled \"Other\", \"Type something.\" or \"Next\" is rejected with reserved_label; the dialog appends the \"Type something.\" custom-answer row to every question and the \"Next\" commit row to multi-select questions itself.",
     [f"{P}/tool/types.ts:37", f"{P}/docs/keyboard.md:40-43"],
     [{"ref": f"{P}/tool/types.ts:37",
       "quote": "export const RESERVED_LABELS = [\"Other\", ROW_INTENT_META.other.label, ROW_INTENT_META.next.label] as const;"},
      {"ref": f"{P}/docs/keyboard.md:42-43",
       "quote": "| `Type something.` | Every question"}]),
    ("f-iter001-003",
     "Answer kinds: each answer carries kind \"option\", \"custom\" or \"multi\"; multi answers carry a selected label array, and a chosen option's preview markdown is echoed back in the preview field.",
     [f"{P}/tool/types.ts:107-122"],
     [{"ref": f"{P}/tool/types.ts:110-112",
       "quote": "kind: \"option\" | \"custom\" | \"multi\"; answer: string | null; selected?: string[];"}]),
    ("f-iter001-004",
     "Error vocabulary: ten codes cover no_ui, no_custom_ui, no_questions, empty_options, too_many_questions, duplicate_question, duplicate_option_label, reserved_label, session_load_failed and stale_module_cache; every rejection returns cancelled true with an empty answers array, and reserved_label short-circuits before duplicate_option_label.",
     [f"{P}/tool/types.ts:124-134", f"{P}/docs/tool-schema.md:68"],
     [{"ref": f"{P}/tool/types.ts:125-127",
       "quote": "| \"no_ui\" | \"no_custom_ui\" | \"no_questions\""},
      {"ref": f"{P}/docs/tool-schema.md:68",
       "quote": "`reserved_label` short-circuits before `duplicate_option_label`."}]),
    ("f-iter001-005",
     "Default keys: up and down arrows move between rows and wrap at both ends, Enter confirms, Shift+Enter inserts a newline, Esc cancels the whole questionnaire, Tab and Shift+Tab (also right and left arrows) switch tabs in multi-question dialogs, digits 1-9 act on the numbered row, Space toggles a multi-select option, n opens the notes editor, Ctrl+G opens the external editor, Ctrl+U clears the custom draft, and Ctrl+] collapses the dialog.",
     [f"{P}/docs/keyboard.md:10-20"],
     [{"ref": f"{P}/docs/keyboard.md:10-11",
       "quote": "| `↑` / `↓` | Move between rows. Wraps at both ends. | Option list, Submit picker | | `Enter` | Confirm the focused option, commit typed text, close notes, or activate the focused Submit-picker row. | Everywhere |"},
      {"ref": f"{P}/docs/keyboard.md:18-20",
       "quote": "| `Ctrl+G` | Open Pi's configured external editor with the current custom-answer draft. | `Type something.` input | | `Ctrl+U` | Clear the current custom-answer draft. | `Type something.` input | | `Ctrl+]` | Collapse or expand the dialog. Configurable via `collapseKey`. | Everywhere, including while collapsed |"}]),
    ("f-iter001-006",
     "Multi-select commit semantics: on a multi-select question Enter on a regular row toggles its checkbox exactly like Space and does not submit; only focusing the Next row and pressing Enter commits the question, and Space does nothing on Next.",
     [f"{P}/docs/keyboard.md:29-32"],
     [{"ref": f"{P}/docs/keyboard.md:29-32",
       "quote": "In a multi-select question, `Enter` on a regular row toggles its checkbox exactly like `Space`. It does not submit. Focus `Next` and press `Enter` to commit the question."}]),
    ("f-iter001-007",
     "Checkbox and confirmed glyphs: multi-select rows render \"[✔]\" when checked and \"[ ]\" when unchecked, and a confirmed single-select row renders its label followed by \" ✔\".",
     [f"{P}/view/components/multi-select-view.ts:10-11", f"{P}/view/components/wrapping-select.ts:48"],
     [{"ref": f"{P}/view/components/multi-select-view.ts:10-11",
       "quote": "const CHECKED = \"[✔]\"; const UNCHECKED = \"[ ]\";"},
      {"ref": f"{P}/view/components/wrapping-select.ts:48",
       "quote": "private static readonly CONFIRMED_MARK = \" ✔\";"}]),
    ("f-iter001-008",
     "Review step: multi-question dialogs end in a Submit tab whose picker is a fixed two rows, \"Submit answers\" and \"Cancel\", with the active row marked by the pointer \"❯ \" and rows numbered \"1. \" and \"2. \"; partial submission is allowed and the questions left blank are named in an unanswered segment and listed in details.unanswered.",
     [f"{P}/view/components/submit-picker.ts:6-11", f"{P}/docs/tool-schema.md:100-104"],
     [{"ref": f"{P}/view/components/submit-picker.ts:6-11",
       "quote": "const ACTIVE_POINTER = \"❯ \"; const INACTIVE_POINTER = \"  \"; const NUMBER_SEPARATOR = \". \"; export const SUBMIT_LABEL = \"Submit answers\"; export const CANCEL_LABEL = \"Cancel\";"},
      {"ref": f"{P}/docs/tool-schema.md:100-104",
       "quote": "Partial submission is allowed"}]),
    ("f-iter001-009",
     "Notes: n opens a per-question notes editor stored in a side band keyed by tab index so writing a note never marks a question answered; on the Submit tab n opens one global note for the whole questionnaire; notes reach the model as \"user notes: <text>\" and \"global note: <text>\", and a global note alone still yields an answered result.",
     [f"{P}/docs/keyboard.md:66-67", f"{P}/docs/keyboard.md:75-77"],
     [{"ref": f"{P}/docs/keyboard.md:66-67",
       "quote": "Notes are stored in a side-band keyed by tab index, not inside the answer"},
      {"ref": f"{P}/docs/keyboard.md:75-77",
       "quote": "It lives outside every answer, so it survives tab switches and never marks a question as answered; it reaches the model as `global note: <text>`, and submitting with nothing but a global note still returns an answered result rather than a decline."}]),
    ("f-iter001-010",
     "External editor: Ctrl+G sends the current custom-answer draft to Pi's configured external editor through a temp file named answer.md, strips one trailing newline on return, and stops and restarts the TUI around the editor run.",
     [f"{P}/state/external-editor.ts:39-61"],
     [{"ref": f"{P}/state/external-editor.ts:41",
       "quote": "const tempFile = join(tempDir, \"answer.md\");"},
      {"ref": f"{P}/state/external-editor.ts:45-46",
       "quote": "writeFileSync(tempFile, value, \"utf8\"); tui.stop();"},
      {"ref": f"{P}/state/external-editor.ts:50",
       "quote": "return readFileSync(tempFile, \"utf8\").replace(/\\r?\\n$/, \"\");"}]),
    ("f-iter001-011",
     "Preview layout: the side-by-side options-plus-preview layout engages only when both the terminal and the dialog pane are at least 100 columns wide (PREVIEW_MIN_WIDTH = 100), otherwise the preview stacks under the options; the left column has a floor of 30 cells (MIN_LEFT = 30) and the preview column a floor of 45 cells (MIN_PREVIEW_WIDTH = 45).",
     [f"{P}/view/components/preview/preview-layout-decider.ts:7-37"],
     [{"ref": f"{P}/view/components/preview/preview-layout-decider.ts:7",
       "quote": "export const PREVIEW_MIN_WIDTH = 100;"},
      {"ref": f"{P}/view/components/preview/preview-layout-decider.ts:16",
       "quote": "export const MIN_LEFT = 30;"},
      {"ref": f"{P}/view/components/preview/preview-layout-decider.ts:20",
       "quote": "export const MIN_PREVIEW_WIDTH = 45;"},
      {"ref": f"{P}/view/components/preview/preview-layout-decider.ts:37",
       "quote": "return terminalWidth >= PREVIEW_MIN_WIDTH && paneWidth >= PREVIEW_MIN_WIDTH ? \"side-by-side\" : \"stacked\";"}]),
    ("f-iter001-012",
     "Dialog footprint: the dialog takes at most 70 percent of the terminal height with a floor of 12 rows, scrolls its body between a sticky heading and a sticky footer, and shows overflow indicators (up arrow for content above, down arrow for content below, both when clipped either way).",
     [f"{P}/docs/keyboard.md:86-88", f"{P}/docs/keyboard.md:142-144"],
     [{"ref": f"{P}/docs/keyboard.md:86-87",
       "quote": "The dialog takes at most 70% of the terminal height (at least 12 rows)"},
      {"ref": f"{P}/docs/keyboard.md:143-144",
       "quote": "an overflow indicator shows which direction is clipped: `↑` for content above, `↓` for content below, `↕` for both."}]),
    ("f-iter001-013",
     "Fallback ladder: with no UI the tool returns the no_ui error; a host that cannot render custom UI but exposes select and input dialogs gets an RPC walker that asks one native dialog per question, folds previews into the prompt title capped at 600 characters (MAX_PREVIEW_CHARS = 600), and takes multi-select as free-text numbers such as \"1,3; custom answer\"; a host with neither gets the no_custom_ui error.",
     [f"{P}/docs/hosts.md:40-49", f"{P}/rpc-fallback.ts:36", f"{P}/ask-user-question.ts:83", f"{P}/ask-user-question.ts:368"],
     [{"ref": f"{P}/docs/hosts.md:40-41",
       "quote": "The walker asks one question per dialog and returns exactly the same result envelope the TUI produces."},
      {"ref": f"{P}/docs/hosts.md:43-44",
       "quote": "No side-by-side preview pane. Previews are folded into the dialog title instead, truncated at 600 characters each."},
      {"ref": f"{P}/docs/hosts.md:49",
       "quote": "Multi-select is a free-text input. Type option numbers separated by commas (`1,3`)."},
      {"ref": f"{P}/rpc-fallback.ts:36",
       "quote": "const MAX_PREVIEW_CHARS = 600;"},
      {"ref": f"{P}/ask-user-question.ts:83",
       "quote": "return buildToolResult(ERROR_NO_UI, { answers: [], cancelled: true, error: \"no_ui\" });"},
      {"ref": f"{P}/ask-user-question.ts:368",
       "quote": "return buildToolResult(ERROR_NO_CUSTOM_UI, { answers: [], cancelled: true, error: \"no_custom_ui\" });"}]),
    ("f-iter001-014",
     "State model: one canonical QuestionnaireState holds currentTab, optionIndex, inputMode, notesVisible, an answers map, a multiSelectChecked set, per-tab custom drafts, a per-tab notes side band, submitChoiceIndex, notesDraft and a collapsed flag; while collapsed every keystroke except cancel is swallowed.",
     [f"{P}/state/state.ts:8-44"],
     [{"ref": f"{P}/state/state.ts:9-14",
       "quote": "currentTab: number; optionIndex: number; inputMode: boolean; notesVisible: boolean; answers: ReadonlyMap<number, QuestionAnswer>; multiSelectChecked: ReadonlySet<number>;"},
      {"ref": f"{P}/state/state.ts:30-31",
       "quote": "while true, every keystroke except cancel is swallowed"}]),
    ("f-iter001-015",
     "Configurable keys: collapseKey (default ctrl+], the string \"off\" disables it) and notesKey (default \"n\") are the two configurable key specs, resolved at dialog time.",
     [f"{P}/config.ts:20-26", f"{P}/docs/keyboard.md:130"],
     [{"ref": f"{P}/config.ts:20",
       "quote": "collapseKey?: CollapseKeySpec;"},
      {"ref": f"{P}/config.ts:26",
       "quote": "notesKey?: string;"},
      {"ref": f"{P}/docs/keyboard.md:130",
       "quote": "The default `ctrl+]` is free in Terminal.app, iTerm2, Warp, tmux, zellij and screen."}]),
]

iteration_record = {
    "type": "iteration",
    "iteration": 1,
    "run": 1,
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
    "noveltyJustification": "All 15 findings were new: this is the first iteration on node F-1-002 and every finding cites source lines opened for the first time in this lineage.",
    "ruledOut": [
        "Reading a compiled dist bundle: the package ships TypeScript source, so no dist read was needed",
        "Web search for plugin docs: the package docs/ folder is the canonical contract and more precise than any external summary",
    ],
    "toolsUsed": ["bash", "read_file", "write_file"],
    "sourcesQueried": [
        f"{P}/package.json",
        f"{P}/tool/types.ts",
        f"{P}/docs/tool-schema.md",
        f"{P}/docs/keyboard.md",
        f"{P}/docs/hosts.md",
        f"{P}/state/state.ts",
        f"{P}/state/key-router.ts",
        f"{P}/state/external-editor.ts",
        f"{P}/view/components/multi-select-view.ts",
        f"{P}/view/components/wrapping-select.ts",
        f"{P}/view/components/submit-picker.ts",
        f"{P}/view/components/preview/preview-layout-decider.ts",
        f"{P}/rpc-fallback.ts",
        f"{P}/ask-user-question.ts",
        f"{P}/config.ts",
        f"{LINEAGE}/deep-research-strategy.md",
        f"{LINEAGE}/frontier-nodes.jsonl",
    ],
    "keyQuestions": [KEY_Q],
    "answeredQuestions": [],
    "focusTrack": "plugin-behaviour",
    "edgeCase": "ambiguous-input",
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
        "iteration": 1,
        "sources": sources,
        "citations": citations,
        "oracleKind": "citation",
    })

with open(f"{LINEAGE}/deltas/iter-001.jsonl", "w", encoding="utf-8") as fh:
    for row in rows:
        fh.write(json.dumps(row, ensure_ascii=False) + "\n")

with open(f"{LINEAGE}/.gateway-events/iter-001.json", "w", encoding="utf-8") as fh:
    json.dump(iteration_record, fh, ensure_ascii=False)

print(f"OK: {len(findings)} findings, all quotes verified; delta and gateway event written")
