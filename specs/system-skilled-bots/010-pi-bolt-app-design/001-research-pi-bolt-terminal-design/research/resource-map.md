---
title: "Resource Map — Pi-Bolt terminal design for the bots app: how Pi and Pi-Bolt draw thinking, tool calls, streaming, scrolling and clickable controls in the terminal, how the question tool of Claude Code takes mouse and keys, and what of that the Rust app bots-tui of system-skilled-bots should copy as code or as design, including what its step recorder drops today, how raw live thinking can stay free of secrets and what a click on an approve or reject button may do"
description: "Auto-generated research resource map from convergence evidence."
---
# Resource Map

<!-- SPECKIT_TEMPLATE_SOURCE: resource-map | v1.1 -->

---

## Summary

- **Total references**: 34
- **By category**: READMEs=0, Documents=0, Commands=0, Agents=0, Skills=24, Specs=4, Scripts=4, Tests=0, Config=0, Meta=2
- **Missing on disk**: 0
- **Scope**: research convergence output for 001-research-pi-bolt-terminal-design
- **Generated**: 2026-12-23T11:10:44.225Z

> **Action vocabulary**: `Created` · `Updated` · `Analyzed` · `Removed` · `Cited` · `Validated` · `Moved` · `Renamed`.
> **Status vocabulary**: `OK` · `MISSING` · `PLANNED`.

## 5. Skills

> `.skilled/skills/**` including `SKILL.md`, `references/`, `assets/`, `feature-catalog/`, `manual-testing-playbook/`, `scripts/`, `shared/`, `runtime/`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/app.rs | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/argv.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/key_fit.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/markdown.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/mod.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/lib.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/selection.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/live.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/messages.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/overlay.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/attention_tests.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/README.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/run-steps-diff.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/run-steps-recorder.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/run-steps.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/lib/secret-matcher.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/THIRD-PARTY-NOTICES.md | Cited | OK | Citations=1; Iterations=1 |

---

## 6. Specs

> `.opencode/specs/**` and `specs/**`. Takes precedence over `Config` for spec-folder JSON metadata.

| Path | Action | Status | Note |
|------|--------|--------|------|
| specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/iterations/iteration-001.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/iterations/iteration-003.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/iterations/iteration-004.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/010-pi-bolt-app-design/001-research-pi-bolt-terminal-design/research/research.md | Cited | OK | Citations=2; Iterations=2 |

---

## 7. Scripts

> Executable or build/test scripts: `.sh`, `.js`, `.ts`, `.mjs`, `.cjs`, `.py`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| /private/tmp/claude-501/s/529612954459/scratchpad/proto/proto.ts | Cited | OK | Citations=1; Iterations=1 |
| /private/tmp/claude-501/s/529612954459/scratchpad/proto/proto2.ts | Cited | OK | Citations=1; Iterations=1 |
| /private/tmp/claude-501/s/529612954459/scratchpad/proto/proto3.ts | Cited | OK | Citations=1; Iterations=1 |
| /private/tmp/claude-501/s/837029824296/scratchpad/proto/full.ts | Cited | OK | Citations=1; Iterations=1 |

---

## 10. Meta

> Repository-wide governance artifacts such as `AGENTS.md`, `CLAUDE.md`, `LICENSE`, and root `README.md`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| /private/tmp/claude-501/s/403599346878/scratchpad/src/pi-bolt/LICENSE | Cited | OK | Citations=1; Iterations=1 |
| /private/tmp/claude-501/s/403599346878/scratchpad/src/pi/LICENSE | Cited | OK | Citations=1; Iterations=1 |

---
