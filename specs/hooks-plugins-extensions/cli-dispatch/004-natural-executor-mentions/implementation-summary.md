---
title: "Implementation Summary"
description: "Pi now authorizes a direct CLI dispatch when the operator asks for the executor by a natural name such as Claude Code or use codex, while paths, quotes, negations and hook talk still refuse."
trigger_phrases:
  - "natural executor mentions implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/cli-dispatch/004-natural-executor-mentions"
    last_updated_at: "2026-12-16T09:21:45Z"
    last_updated_by: "generate-context"
    recent_action: "Built and verified natural executor mentions"
    next_safe_action: "Review diff, then commit via sk-git"
    packet_purpose: "Purpose: A request that names the executor the way a person would, such as `Claude Code`, `use codex` or `Mistral Vibe`, authorizes the matching dispatch."
    blockers: []
    key_files:
      - ".skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.ts"
      - ".skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs"
      - ".skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.test.ts"
      - ".skilled/hooks/cli-dispatch/lib/dispatch-audit.test.mjs"
    session_dedup:
      fingerprint: "sha256:cdd18e93033e34c150f7b6a98d670355bcf1d63cea3f84162bbb6128556447b6"
      session_id: "scaffold-004-natural-executor-mentions"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "f4fbcd2a-b2d4-4a4c-a7c4-e521d002a2e1"
      workspace: "/Users/michelkerkmeester/worktrees/public/751-cli-dispatch-natural-mentions"
      savedAt: "2026-12-16T09:21:45Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 004-natural-executor-mentions |
| **Completed** | 2026-12-16 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You can now ask Pi for an executor the way you would say it: `use cli claude code opus medium`, `Use Claude Code.`, `have codex review the diff` or `use Mistral Vibe` all authorize the matching dispatch. Before, only the exact skill token such as `cli-claude-code` did, so nine of the 22 probe requests were denied.

### Natural executor mentions

A multi-word name (`Claude Code`, `cli claude code`, `Codex CLI`, `Mistral Vibe`) authorizes wherever a skill name does. A one-word name (`claude`, `codex`, `opencode`, `pi`, `vibe`) authorizes only right after an intent verb, so `use claude` or `delegate it to opencode` counts while `the pi extension is broken` does not. A name inside a path or followed by a surface noun such as `hooks`, `adapter` or `extension` never counts. Quoting, negation, next-sentence retraction, history-only text, injected advisor text and env assignments refuse a natural name just as they refuse a skill name, and the reset form now works with multi-word names on both sides (`not Claude Code, use codex`).

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs` | Modified | `EXECUTOR_MENTION_ALIASES`, `foldExecutorPhrase` and `executorMentionSkill` next to the executor registry |
| `.skilled/hooks/cli-dispatch/lib/dispatch-audit.test.mjs` | Modified | Three resolver tests |
| `.skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.ts` | Modified | Natural-mention scan with the path, surface-noun and intent-verb rules, multi-word reset form, new denial text |
| `.skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.test.ts` | Modified | 41-row natural-mention matrix across all five executors |
| `.skilled/hooks/cli-dispatch/README.md`, `.skilled/hooks/cli-dispatch/pi/README.md` | Modified | Authorization description |
| `.skilled/skills/system-cli-orchestration/feature-catalog/cli-dispatch-authorization/cli-dispatch-authorization.md`, `feature-catalog/feature-catalog.md` | Modified | Behavior contract |
| `.skilled/skills/system-cli-orchestration/manual-testing-playbook/plugins-and-hooks/cli-dispatch-preflight-authorization.md`, `cli-dispatch-preflight-authorization-conversation.md` | Modified | Rule wording, new denial string, backticked turn-1 command |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Five briefs ran one at a time on DeepSeek V4.1 Flash at max through cli-pi (`opencode-go/deepseek-v4.1-flash --thinking max`), each carrying literal old and new text: the resolver, the gate scan, the reset form and denial text, the test matrix and the docs. The conductor read each diff and reran the probe and suites itself after every brief. Nothing is committed yet. The work sits on branch `worktrees/751-cli-dispatch-natural-mentions`.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| One-word names need an intent verb | `pi`, `claude` and `codex` show up in paths and in talk about these hooks. The operator picked this rule on 2026-12-16 and asked for broad verb coverage |
| Canonical `cli-*` tokens keep their old scan | No existing test changes meaning, and the natural scan only adds allows on top of it |
| Resolver in `dispatch-audit.mjs`, grammar in the Pi adapter | The registry stays the one place a spelling maps to a skill, while the intent and surface rules belong to authorization |
| CE-P05 turn 1 wraps its command in backticks | `run codex exec` is now a natural request. The old text stayed denied only because `approval_policy=never` carries the refusal word `never` |
| cli-pi as the DeepSeek route | cli-mistral-vibe refuses anything but vibe 3.2.1 (3.2.4 installed), and cli-opencode escalates on 2.5.1 against its 2.3.2 pin |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `npx tsx scratch/probe.ts` | PASS, `mismatches=0/22`, exit 0 (baseline `9/22`) |
| Both dispatch suites | PASS, `Test Files  2 passed (2)`, `Tests  428 passed (428)` (baseline 384) |
| CE-P05 turn texts (`scratch/ce-p05-probe.ts`) | Old and new turn 1 denied, turn 2 allowed |
| Stale wording grep | PASS, `rg -n "Name the matching executor|names the matching executor"` printed nothing (exit 1) |
| `git diff --check` and scope | PASS, exit 0 with no output. `git status --short` lists the ten section 3 files, the track `graph-metadata.json` that `create.sh` updated, and this packet |
| Typecheck | Not run: `.skilled/hooks` has no tsconfig. Vitest transpiling the gate is the only compile signal |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A one-word name after an intent verb in unrelated prose still authorizes.** `we have pi as a runtime` reads as `have pi`. Write the surface noun or quote the name when talking about an executor without asking for it.
2. **The live CE-P05 conversation was not rerun.** It needs Codex sign-in and network. The gate verdicts for its turn texts were probed in-process instead.
<!-- /ANCHOR:limitations -->

---
