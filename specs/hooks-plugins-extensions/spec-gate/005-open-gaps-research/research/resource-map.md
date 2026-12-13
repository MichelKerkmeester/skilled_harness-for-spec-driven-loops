---
title: "Resource Map — How to properly fix eight open spec-gate gaps, one ranked fix per gap with the root cause confirmed against the code. Shared code: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs. Recorded state: Known Limitations in specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md (gaps 2, 4, 5, 7, 8), specs/hooks-plugins-extensions/spec-gate/003-quoted-path-self-binding (gap 3), specs/hooks-plugins-extensions/spec-gate/004-agent-report-prompt-filter (gap 6), and the decision-capture packet 018-auto-record-bound-packet (gap 1). Gap 1: linked worktrees skip auto-record; when a session moves into a linked worktree the gate state lands there but the Stop hook reads the main checkout, so answers wait for /speckit:save. Gap 2: detection skips deferral runtimes; DSH, OpenCode, Vibe and Pi without a dialog never auto-bind a detected packet, only Claude, Codex, Cursor, Devin and Pi with a dialog do. Gap 3: one real path in a first prompt still binds; a review report about exactly one existing packet binds the session to it. Gap 4: a menu-shaped answer to an unrelated question binds; \"Which spec folder should I validate?\" answered with A) specs/x reads as placement. Gap 5: Cursor binds only from typed replies; no Cursor question tool has been seen returning an answer to a hook. Gap 6: the report filter knows one wrapper; if Claude renames the task-notification block, agent reports reach the gate again, and other runtimes are not covered. Gap 7: POSIX paths only; containment checks append /, so binding fails on Windows paths. Gap 8: two registration tests carry stale counts; they failed on main before this work and still fail. For each gap give the confirmed root cause with file:line, the proper fix (not a symptom patch), its blast radius and callers, the test that would prove it, and a rank by value over risk. Research only, no implementation."
description: "Auto-generated research resource map from convergence evidence."
---
# Resource Map

<!-- SPECKIT_TEMPLATE_SOURCE: resource-map | v1.1 -->

---

## Summary

- **Total references**: 45
- **By category**: READMEs=0, Documents=0, Commands=1, Agents=0, Skills=34, Specs=5, Scripts=3, Tests=0, Config=2, Meta=0
- **Missing on disk**: 5
- **Scope**: research convergence output for 005-open-gaps-research
- **Generated**: 2026-12-13T13:28:09.680Z

> **Action vocabulary**: `Created` · `Updated` · `Analyzed` · `Removed` · `Cited` · `Validated` · `Moved` · `Renamed`.
> **Status vocabulary**: `OK` · `MISSING` · `PLANNED`.

## 3. Commands

> `.skilled/commands/**` and any runtime-specific command surfaces.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .skilled/commands/speckit/save.md | Cited | OK | Citations=1; Iterations=1 |

---

## 5. Skills

> `.skilled/skills/**` including `SKILL.md`, `references/`, `assets/`, `feature-catalog/`, `manual-testing-playbook/`, `scripts/`, `shared/`, `runtime/`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .skilled/skills/system-deep-loop/deep-research/assets/runtime-capabilities.json | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-deep-loop/deep-research/scripts/runtime-capabilities.cjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-advisor/runtime/tests/hooks/settings-driven-invocation-parity.vitest.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-advisor/runtime/tests/hooks/settings-driven-invocation-parity.vitest.ts:102-106,162-166 | Cited | MISSING | Citations=1; Iterations=1 |
| .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/hook-registry.json | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-spec-kit/runtime/cli/tests/hook-registration-sync.vitest.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-answer.mjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-enforce.mjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-spec-kit/runtime/hooks/codex/spec-gate-answer.mjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-spec-kit/runtime/hooks/cursor/post-tool-use.mjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-spec-kit/runtime/hooks/cursor/session-end.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-spec-kit/runtime/hooks/cursor/spec-gate-classify.mjs | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-spec-kit/runtime/hooks/cursor/spec-gate-enforce.mjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-spec-kit/runtime/hooks/cursor/spec-gate-prebind.mjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-spec-kit/runtime/hooks/devin/session-stop.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-spec-kit/runtime/hooks/devin/spec-gate-answer.mjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-spec-kit/runtime/hooks/dsh/spec-gate-classify.mjs | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-spec-kit/runtime/hooks/dsh/spec-gate-enforce.mjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/question-tool-answers.mjs | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/question-tool-answers.mjs:73-87,157-247 | Cited | MISSING | Citations=1; Iterations=1 |
| .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs | Cited | OK | Citations=5; Iterations=5 |
| .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:897-929,2206-2217 | Cited | MISSING | Citations=1; Iterations=1 |
| .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1891-1910,1956-1981 | Cited | MISSING | Citations=1; Iterations=1 |
| .skilled/skills/system-spec-kit/runtime/hooks/lib/workspace/repo-root.mjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-spec-kit/runtime/hooks/opencode/system-spec-gate.js | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-spec-kit/runtime/hooks/pi/session-stop-context.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-classify.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-enforce.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-spec-kit/runtime/hooks/vibe/completion-evidence-post-agent.cjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-spec-kit/runtime/tests/hook-session-stop.vitest.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-spec-kit/runtime/tests/hooks/gate-3-menu-parity.test.mjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs | Cited | OK | Citations=4; Iterations=4 |

---

## 6. Specs

> `.opencode/specs/**` and `specs/**`. Takes precedence over `Config` for spec-folder JSON metadata.

| Path | Action | Status | Note |
|------|--------|--------|------|
| specs/hooks-plugins-extensions/decision-capture/001-decision-capture/018-auto-record-bound-packet/implementation-summary.md | Cited | OK | Citations=1; Iterations=1 |
| specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md | Cited | OK | Citations=5; Iterations=5 |
| specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:142,146 | Cited | MISSING | Citations=1; Iterations=1 |
| specs/hooks-plugins-extensions/spec-gate/003-quoted-path-self-binding/implementation-summary.md | Cited | OK | Citations=1; Iterations=1 |
| specs/hooks-plugins-extensions/spec-gate/004-agent-report-prompt-filter/implementation-summary.md | Cited | OK | Citations=2; Iterations=2 |

---

## 7. Scripts

> Executable or build/test scripts: `.sh`, `.js`, `.ts`, `.mjs`, `.cjs`, `.py`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .opencode/plugins/system-spec-gate.js | Cited | OK | Citations=2; Iterations=2 |
| .vibe/plugins/repo-guards/spec-gate-answer.mjs | Cited | OK | Citations=1; Iterations=1 |
| .vibe/plugins/repo-guards/spec-gate-classify.mjs | Cited | OK | Citations=1; Iterations=1 |

---

## 9. Config

> Machine-readable configuration: `.json`, `.jsonc`, `.yaml`, `.yml`, `.toml`, `.env.example`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .claude/settings.json | Cited | OK | Citations=2; Iterations=2 |
| .cursor/hooks.json | Cited | OK | Citations=1; Iterations=1 |

---

---

## Lineage Delta Sources

| Lineage | Delta |
|---------|-------|
| luna | lineages/luna/deltas/iter-001.jsonl |
| luna | lineages/luna/deltas/iter-002.jsonl |
| luna | lineages/luna/deltas/iter-003.jsonl |
| luna | lineages/luna/deltas/iter-004.jsonl |
| luna | lineages/luna/deltas/iter-005.jsonl |
| vibe-deepseek | lineages/vibe-deepseek/deltas/iter-001.jsonl |
| vibe-deepseek | lineages/vibe-deepseek/deltas/iter-002.jsonl |
| vibe-deepseek | lineages/vibe-deepseek/deltas/iter-003.jsonl |
| vibe-deepseek | lineages/vibe-deepseek/deltas/iter-004.jsonl |
| vibe-deepseek | lineages/vibe-deepseek/deltas/iter-005.jsonl |
