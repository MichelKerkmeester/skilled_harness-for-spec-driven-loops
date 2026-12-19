# Target list and approach

Audit run on 2026-12-19 with `audit_readmes.py` (817 READMEs) and a user-value score over user-facing READMEs (`readme-user-value-scores.txt`, higher is worse).

## Targets

### Hook READMEs (27) and the hooks hub
- `.skilled/hooks/ask-surface-guard/README.md`
- `.skilled/hooks/cli-dispatch/README.md`
- `.skilled/hooks/codex-global-hooks-check/README.md`
- `.skilled/hooks/completion-evidence/README.md`
- `.skilled/hooks/decision-capture/README.md`
- `.skilled/hooks/directive-lifecycle/README.md`
- `.skilled/hooks/dist-freshness/README.md`
- `.skilled/hooks/env-secret-guard/README.md`
- `.skilled/hooks/git-hooks-check/README.md`
- `.skilled/hooks/git-live-follow/README.md`
- `.skilled/hooks/git-message-gate/README.md`
- `.skilled/hooks/git-preflight/README.md`
- `.skilled/hooks/git-primary-reconcile/README.md`
- `.skilled/hooks/git-worktree-guard/README.md`
- `.skilled/hooks/goal/README.md`
- `.skilled/hooks/mcp-route-guard/README.md`
- `.skilled/hooks/native-mcp-advisory/README.md`
- `.skilled/hooks/overlay-guard/README.md`
- `.skilled/hooks/post-edit-quality/README.md`
- `.skilled/hooks/retry-loop-stall/README.md`
- `.skilled/hooks/session-cleanup/README.md`
- `.skilled/hooks/session-handover/README.md`
- `.skilled/hooks/session-lifecycle/README.md`
- `.skilled/hooks/shared/README.md`
- `.skilled/hooks/skill-advisor/README.md`
- `.skilled/hooks/spec-gate/README.md`
- `.skilled/hooks/subagent-dispatch-guard/README.md`
- `.skilled/hooks/README.md`

### Parent hub READMEs (8)
- `.skilled/skills/sk-code/README.md`
- `.skilled/skills/sk-doc/README.md`
- `.skilled/skills/sk-design/README.md`
- `.skilled/skills/system-deep-loop/README.md`
- `.skilled/skills/system-cli-orchestration/README.md`
- `.skilled/skills/mcp-tooling/README.md`
- `.skilled/skills/mcp-browser-use/README.md`
- `.skilled/skills/system-skilled-bots/README.md`

### Key mode and runtime READMEs
- `.skilled/skills/system-deep-loop/deep-loop/README.md` (lead with the on-demand loop builder: debug loop, clean-up rotation, self-improvement graph, child loops, as the root README now does)
- `.skilled/skills/system-spec-kit/README.md`
- `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/README.md`
- `.pi/README.md`, `.opencode/README.md`

### Voice-rule hard blockers
- `.skilled/skills/mcp-browser-use/mcp-bladebro/README.md` (4)
- `.skilled/skills/system-deep-loop/deep-review/README.md` (2)

### Live broken references to fix
- `.skilled/hooks/completion-evidence/README.md`: Reference `../../../../.opencode/plugins/system-completion-sentinel.js`
- `.skilled/hooks/completion-evidence/README.md`: Reference `../../../skills/system-spec-kit/runtime/hooks/codex/completion-evidence-stop.cjs`
- `.skilled/hooks/completion-evidence/README.md`: Reference `../../../skills/system-spec-kit/runtime/hooks/pi/completion-evidence.ts`
- `.skilled/hooks/completion-evidence/README.md`: Reference `../../../skills/system-spec-kit/runtime/hooks/vibe/completion-evidence-post-agent.cjs`
- `.skilled/hooks/decision-capture/bin/README.md`: Reference `decision-capture/bin/`
- `.skilled/hooks/decision-capture/lib/README.md`: Reference `decision-capture/lib/`
- `.skilled/hooks/directive-lifecycle/README.md`: Reference `../../../skills/system-spec-kit/runtime/hooks/claude/directive-lifecycle-boundary.ts`
- `.skilled/hooks/git-hooks-check/README.md`: Reference `../../../bin/check-git-hooks.sh`
- `.skilled/hooks/git-live-follow/README.md`: Reference `../../../bin/git-live-follow.sh`
- `.skilled/hooks/git-primary-reconcile/README.md`: Reference `../../../bin/git-primary-reconcile.sh`
- `.skilled/hooks/git-worktree-guard/README.md`: Reference `../../../bin/worktree-guard.sh`
- `.skilled/hooks/goal/lib/README.md`: Reference `../tests/README.md`
- `.skilled/hooks/mcp-route-guard/lib/README.md`: Reference `mcp-route-guard/lib/`
- `.skilled/hooks/mcp-route-guard/README.md`: Reference `../../../../.opencode/plugins/mcp-route-guard.js`
- `.skilled/hooks/mcp-route-guard/README.md`: Reference `../../../../.vibe/plugins/repo-guards/mcp-route-guard.mjs`
- `.skilled/hooks/native-mcp-advisory/README.md`: Reference `../../../../.opencode/plugins/native-mcp-advisory.js`
- `.skilled/hooks/post-edit-quality/lib/README.md`: Reference `post-edit-quality/lib/`
- `.skilled/hooks/post-edit-quality/README.md`: Reference `../../../../.opencode/plugins/sk-code-post-edit-quality.js`
- `.skilled/hooks/post-edit-quality/README.md`: Reference `../../../../.vibe/plugins/repo-guards/post-edit-quality.mjs`
- `.skilled/hooks/session-cleanup/README.md`: Reference `../../../../.opencode/plugins/session-cleanup.js`
- `.skilled/hooks/session-cleanup/README.md`: Reference `../../../scripts/session-cleanup.sh`
- `.skilled/hooks/session-handover/bin/README.md`: Reference `session-handover/bin/`
- `.skilled/hooks/session-handover/history/README.md`: Reference `bin/history-lookup.mjs`
- `.skilled/hooks/session-handover/lib/README.md`: Reference `session-handover/lib/`
- `.skilled/hooks/session-handover/pi/README.md`: Reference `../../.skilled/hooks/session-handover/pi/session-handover.ts`
- `.skilled/hooks/shared/tests/README.md`: Reference `shared/session-readers/`
- `.skilled/hooks/subagent-dispatch-guard/lib/README.md`: Reference `subagent-dispatch-guard/lib/`
- `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/README.md`: Reference `DIR/export.json`
- `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/README.md`: Reference `design/DESIGN.md`
- `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md`: Reference `../../skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md`

## Approach (proven on the root README and both v4.2.2.0 changelogs)
1. Per README: add a short opening that says what it does for the reader and when to use it. Keep every technical section, heading and anchor. Reuse the root README's per-hook and per-skill text where it fits.
2. Delegate drafting to DeepSeek V4.1 Flash high through OpenCode Go (`quota-failover-run.cjs opencode run --standalone -m 'opencode-go/deepseek-v4.1-flash#high'`), with `MK_SPEC_GATE_ENFORCE=0 AI_SESSION_CHILD=1` and `</dev/null`. Short literal briefs, a few files per run.
3. Check each result with `structure-check.py` (headings and anchors unchanged, no new or dropped code tokens or numbers) and `hvr_scan.py` (0 hard blockers, at least 85).
4. Run `validate_document.py` on each README, then commit and push through sk-git.
