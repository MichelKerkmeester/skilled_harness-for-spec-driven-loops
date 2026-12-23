---
title: "Resource Map — Pi chat UX parity for the bots terminal app: how exactly does the Pi chat look and behave, what does our Rust app bots-ui do differently in its chat, and how can each gap be closed? Each worker owns ONE of five areas, given to it as its frontier node: (1) the Pi chat itself, (2) the question plugin rpiv-ask-user-question and what a fork means for a Rust app, (3) the plugin pi-claude-code-ui, (4) an honest critique of our own app today, (5) feasibility in ratatui 0.30 and crossterm 0.29. Stay in the area of your node. SOURCES (absolute paths, read only): PI = /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent (dist/modes/interactive, docs) and /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui (dist). QUESTION PLUGIN = /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question. UI PLUGIN = /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui. OUR APP = /Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/.skilled/skills/system-skilled-bots/runtime/bots-tui (src, tests/golden, design). EARLIER RESEARCH, build on it and do not redo it = /Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md. Phases 002 to 005 of that packet (buttons, coloured tool boxes, live thoughts, live command output) are already built, and the operator still says the app does not look good enough and must look like Pi and work exactly like it in the chat. FIXED DECISIONS: stored secrets never appear on screen (hold-back rule) and sending an answer takes two deliberate steps. If Pi parity conflicts with one of these, name the conflict as a choice for the operator and do not settle it. EVIDENCE: every claim carries [SOURCE: absolute or repo path:line] of a line you opened. Say what is read and what is inferred. Give exact values: glyphs, colours in hex, padding in cells, key names, thresholds, timings. Quote code sparingly. RULES: change no source file, write only the files of your own research folder. Never read, copy or print auth.json, tokens, sessions or environment values. Never kill a process by name or pattern, only one you started yourself, by its stored process id. Start no other AI program, no Rust build and no Pi session. No em dashes in what you write."
description: "Auto-generated research resource map from convergence evidence."
---
# Resource Map

<!-- SPECKIT_TEMPLATE_SOURCE: resource-map | v1.1 -->

---

## Summary

- **Total references**: 99
- **By category**: READMEs=1, Documents=8, Commands=0, Agents=0, Skills=33, Specs=11, Scripts=42, Tests=0, Config=3, Meta=1
- **Missing on disk**: 2
- **Scope**: research convergence output for 006-research-pi-chat-ux-parity
- **Generated**: 2026-12-23T21:47:58.860Z

> **Action vocabulary**: `Created` · `Updated` · `Analyzed` · `Removed` · `Cited` · `Validated` · `Moved` · `Renamed`.
> **Status vocabulary**: `OK` · `MISSING` · `PLANNED`.

## 1. READMEs

| Path | Action | Status | Note |
|------|--------|--------|------|
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/README.md | Cited | OK | Citations=1; Iterations=1 |

---

## 2. Documents

> Long-form markdown artifacts that are not READMEs: guides, specs, references, install docs, catalogs, playbooks.

| Path | Action | Status | Note |
|------|--------|--------|------|
| /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/clipboard.rs | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/event.rs | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/terminal.rs | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/ratatui-0.30.2/src/lib.rs | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/docs/hosts.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/docs/keyboard.md | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/docs/tool-schema.md | Cited | OK | Citations=1; Iterations=1 |
| /Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md | Cited | OK | Citations=2; Iterations=2 |

---

## 5. Skills

> `.skilled/skills/**` including `SKILL.md`, `references/`, `assets/`, `feature-catalog/`, `manual-testing-playbook/`, `scripts/`, `shared/`, `runtime/`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .skilled/skills/system-deep-loop/runtime/scripts/record-iteration-evidence.cjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.lock | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/design/chat-mockups.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/app.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/highlight.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/markdown.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/external_editor.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/overlay.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/permissions.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat/talk.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay/card.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/notify_osc.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/buttons.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/lists.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/shell.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/card_opens.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/chat.txt | Cited | OK | Citations=2; Iterations=2 |

---

## 6. Specs

> `.opencode/specs/**` and `specs/**`. Takes precedence over `Config` for spec-folder JSON metadata.

| Path | Action | Status | Note |
|------|--------|--------|------|
| specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md | Cited | OK | Citations=2; Iterations=2 |
| specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-2/deep-research-strategy.md | Cited | OK | Citations=2; Iterations=2 |
| specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-2/frontier-focus.txt | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-2/frontier-nodes.jsonl | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-3/deep-research-state.jsonl | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-3/deep-research-strategy.md | Cited | OK | Citations=2; Iterations=2 |
| specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-3/frontier-focus.txt | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-3/frontier-nodes.jsonl | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-5/deep-research-strategy.md sections 3, 9, 11 | Cited | MISSING | Citations=1; Iterations=1 |
| specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-5/deep-research-strategy.md sections 9, 10B and 11 | Cited | MISSING | Citations=1; Iterations=1 |
| specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/research/lineages/vibe-5/vibe-prompt.txt | Cited | OK | Citations=1; Iterations=1 |

---

## 7. Scripts

> Executable or build/test scripts: `.sh`, `.js`, `.ts`, `.mjs`, `.cjs`, `.py`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/core/keybindings.js | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/core/slash-commands.js | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/chat-viewport.js | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/components/assistant-message.js | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/components/bash-execution.js | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/components/custom-editor.js | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/components/dynamic-border.js | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/components/footer.js | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/components/keybinding-hints.js | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/components/status-indicator.js | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/components/tool-execution.js | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/components/user-message.js | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/interactive-mode.js | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/theme/theme.js | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/autocomplete.js | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/colors.js | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/components/editor.js | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/components/scroll-view.js | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/keybindings.js | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/keys.js | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/stdin-buffer.js | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/terminal-image.d.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui-alt-screen.js | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui-main-screen.js | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/tui.js | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-tui/dist/wheel-scroll.js | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/ask-user-question.ts | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/config.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/rpc-fallback.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/state/external-editor.ts | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/state/key-router.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/state/state.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/tool/types.ts | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/view/components/multi-select-view.ts | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/view/components/preview/preview-layout-decider.ts | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/view/components/submit-picker.ts | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/view/components/wrapping-select.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions/bash-intent.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions/index.ts | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions/spinner.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions/terminal-theme.ts | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions/theme-colors.ts | Cited | OK | Citations=1; Iterations=1 |

---

## 9. Config

> Machine-readable configuration: `.json`, `.jsonc`, `.yaml`, `.yml`, `.toml`, `.env.example`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| /Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/theme/dark.json | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question/package.json | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/package.json | Cited | OK | Citations=1; Iterations=1 |

---

## 10. Meta

> Repository-wide governance artifacts such as `AGENTS.md`, `CLAUDE.md`, `LICENSE`, and root `README.md`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| /Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/CHANGELOG.md | Cited | OK | Citations=2; Iterations=2 |

---

---

## Lineage Delta Sources

| Lineage | Delta |
|---------|-------|
| vibe-1 | lineages/vibe-1/deltas/iter-001.jsonl |
| vibe-1 | lineages/vibe-1/deltas/iter-002.jsonl |
| vibe-2 | lineages/vibe-2/deltas/iter-001.jsonl |
| vibe-2 | lineages/vibe-2/deltas/iter-002.jsonl |
| vibe-3 | lineages/vibe-3/deltas/iter-001.jsonl |
| vibe-3 | lineages/vibe-3/deltas/iter-002.jsonl |
| vibe-4 | lineages/vibe-4/deltas/iter-001.jsonl |
| vibe-4 | lineages/vibe-4/deltas/iter-002.jsonl |
| vibe-5 | lineages/vibe-5/deltas/iter-001.jsonl |
| vibe-5 | lineages/vibe-5/deltas/iter-002.jsonl |
