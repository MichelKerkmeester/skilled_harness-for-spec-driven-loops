# Iteration 1: rpiv-ask-user-question 2.16.0 schema, states, keys, previews, notes, multi-select, review step, external editor and fallbacks

## Focus

Frontier node F-1-002 (depth 1, scope /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question): The question plugin rpiv-ask-user-question 2.16.0: what are its schema, states, keys, previews, notes, multi-select, review step, external editor and fallbacks, and what would a fork mean for a Rust app and connect to our needs-you items and approve cards?

This iteration covers the plugin half of the node question: schema, states, keys, previews, notes, multi-select, review step, external editor and fallbacks, read directly from the plugin source and its docs. The fork-for-a-Rust-app half, including the connection to our needs-you items and approve cards, is deferred to iteration 2. Selected interpretation: the node question is one question with two halves, and the plugin half comes first because the fork analysis depends on it.

## Actions Taken

1. Mapped the plugin package (version 2.16.0, TypeScript source, about 7900 lines across tool/, state/, view/, docs/).
2. Read the tool schema types and the tool-schema doc for limits, reserved labels, answer kinds, error codes and the result envelope.
3. Read the keyboard doc and key-router hits for the full key table and multi-select commit semantics.
4. Read the canonical state shape, the multi-select and wrapping-select glyphs, and the Submit-tab picker for the review step.
5. Read the external-editor module, the RPC fallback module, the preview layout decider and the config key resolution.

## Findings

1. Schema limits: ask_user_question takes 1 to 4 questions; each question carries 2 to 4 options, a header of at most 16 characters, option labels of at most 60 characters, and an optional multiSelect boolean defaulting to false. [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/tool/types.ts:4-8]
2. Reserved labels: authoring an option labelled "Other", "Type something." or "Next" is rejected with reserved_label; the dialog appends the "Type something." custom-answer row to every question and the "Next" commit row to multi-select questions itself. [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/tool/types.ts:37]
3. Answer kinds: each answer carries kind "option", "custom" or "multi"; multi answers carry a selected label array, and a chosen option's preview markdown is echoed back in the preview field. [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/tool/types.ts:107-122]
4. Error vocabulary: ten codes cover no_ui, no_custom_ui, no_questions, empty_options, too_many_questions, duplicate_question, duplicate_option_label, reserved_label, session_load_failed and stale_module_cache; every rejection returns cancelled true with an empty answers array, and reserved_label short-circuits before duplicate_option_label. [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/tool/types.ts:124-134]
5. Default keys: up and down arrows move between rows and wrap at both ends, Enter confirms, Shift+Enter inserts a newline, Esc cancels the whole questionnaire, Tab and Shift+Tab (also right and left arrows) switch tabs in multi-question dialogs, digits 1-9 act on the numbered row, Space toggles a multi-select option, n opens the notes editor, Ctrl+G opens the external editor, Ctrl+U clears the custom draft, and Ctrl+] collapses the dialog. [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/docs/keyboard.md:10-20]
6. Multi-select commit semantics: on a multi-select question Enter on a regular row toggles its checkbox exactly like Space and does not submit; only focusing the Next row and pressing Enter commits the question, and Space does nothing on Next. [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/docs/keyboard.md:29-32]
7. Checkbox and confirmed glyphs: multi-select rows render "[✔]" when checked and "[ ]" when unchecked, and a confirmed single-select row renders its label followed by " ✔". [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/view/components/multi-select-view.ts:10-11]
8. Review step: multi-question dialogs end in a Submit tab whose picker is a fixed two rows, "Submit answers" and "Cancel", with the active row marked by the pointer "❯ " and rows numbered "1. " and "2. "; partial submission is allowed and the questions left blank are named in an unanswered segment and listed in details.unanswered. [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/view/components/submit-picker.ts:6-11]
9. Notes: n opens a per-question notes editor stored in a side band keyed by tab index so writing a note never marks a question answered; on the Submit tab n opens one global note for the whole questionnaire; notes reach the model as "user notes: <text>" and "global note: <text>", and a global note alone still yields an answered result. [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/docs/keyboard.md:63-80]
10. External editor: Ctrl+G sends the current custom-answer draft to Pi's configured external editor through a temp file named answer.md, strips one trailing newline on return, and stops and restarts the TUI around the editor run. [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/state/external-editor.ts:39-50]
11. Preview layout: the side-by-side options-plus-preview layout engages only when both the terminal and the dialog pane are at least 100 columns wide (PREVIEW_MIN_WIDTH = 100), otherwise the preview stacks under the options; the left column has a floor of 30 cells (MIN_LEFT = 30) and the preview column a floor of 45 cells (MIN_PREVIEW_WIDTH = 45). [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/view/components/preview/preview-layout-decider.ts:7-20]
12. Dialog footprint: the dialog takes at most 70 percent of the terminal height with a floor of 12 rows, scrolls its body between a sticky heading and a sticky footer, and shows overflow indicators (up arrow for content above, down arrow for content below, both when clipped either way). [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/docs/keyboard.md:86-88]
13. Fallback ladder: with no UI the tool returns the no_ui error; a host that cannot render custom UI but exposes select and input dialogs gets an RPC walker that asks one native dialog per question, folds previews into the prompt title capped at 600 characters (MAX_PREVIEW_CHARS = 600), and takes multi-select as free-text numbers such as "1,3; custom answer"; a host with neither gets the no_custom_ui error. [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/rpc-fallback.ts:14-16]
14. State model: one canonical QuestionnaireState holds currentTab, optionIndex, inputMode, notesVisible, an answers map, a multiSelectChecked set, per-tab custom drafts, a per-tab notes side band, submitChoiceIndex, notesDraft and a collapsed flag; while collapsed every keystroke except cancel is swallowed. [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/state/state.ts:8-44]
15. Configurable keys: collapseKey (default ctrl+], the string "off" disables it) and notesKey (default "n") are the two configurable key specs, resolved at dialog time. [SOURCE: /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/config.ts:20-26]

## Ruled Out

- Reading the compiled dist bundle: the package ships TypeScript source, so the source files are the canonical record and no dist read was needed.
- Web search for the plugin docs: the package carries its own docs/ folder (tool-schema.md, keyboard.md, configuration.md, hosts.md), which is more precise than any external summary.

## Dead Ends

- None. Every planned source opened on the first attempt.

## Edge Cases

- Ambiguous input: the node question has two halves (plugin behaviour, fork for a Rust app). Selected interpretation: plugin behaviour first, fork analysis in iteration 2. Deferred alternative: none, both halves stay in scope of this node.
- Contradictory evidence: none found.
- Missing dependencies: none. The `find` command returned nothing on this host for this path (an environment quirk); `rg --files` was used instead and lost no coverage.
- Partial success: none. All five research actions succeeded.

## Sources Consulted

- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/package.json (version 2.16.0)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/tool/types.ts:4-163
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/docs/tool-schema.md:1-110
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/docs/keyboard.md:1-153
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/state/state.ts:1-67
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/state/key-router.ts (rg hits at lines 55, 151, 341-345)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/state/external-editor.ts:1-62
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/view/components/multi-select-view.ts:10-11
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/view/components/wrapping-select.ts:48
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/view/components/submit-picker.ts:6-64
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/view/components/preview/preview-layout-decider.ts:6-47
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/rpc-fallback.ts:1-110
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/ask-user-question.ts (rg hits at lines 83, 271-279, 366-368, 520-536)
- /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/config.ts:20-91
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-2/deep-research-strategy.md (Next Focus, Key Questions)
- specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-2/frontier-nodes.jsonl (node F-1-002)

## Assessment

- New information ratio: 1.0 (15 of 15 findings new; first iteration on this node)
- Questions addressed: the plugin-behaviour half of the F-1-002 frontier question (schema, states, keys, previews, notes, multi-select, review step, external editor, fallbacks)
- Questions answered: none fully yet; the frontier question also asks what a fork means for a Rust app, which iteration 2 takes

## Reflection

- What worked and why: reading the plugin's own docs/ folder alongside the source gave exact values (glyphs, thresholds, key names) with line-level citations, because the docs are written as the contract and the source confirms them.
- What did not work and why: the `find` command silently returned no files under the plugin path on this host; root cause is an environment quirk with that path, and `rg --files` replaced it without loss.
- What I would do differently: nothing material; iteration 2 should go straight to the fork analysis (our card.rs, attention.rs, overlay/card.rs and the earlier research packet) since the plugin half is now captured.

## Recommended Next Focus

Frontier node F-1-002 continues: what would a fork of rpiv-ask-user-question mean for our Rust app bots-tui, connecting the plugin's schema, sentinel rows, notes side band, Submit-tab review step and fallback ladder to our needs-you items and approve cards in src/state/card.rs, src/state/attention.rs and src/layout/overlay/card.rs, and to the fixed decisions (hold-back rule for secrets, two deliberate steps to send an answer).
