---
title: "Implementation Summary"
description: "GPT-6.3 Astra and GPT-6.2 Sol are now named models on cli-codex, cli-opencode and cli-pi, and the cli-pi fan-out accepts both."
trigger_phrases:
  - "gpt 6 3 astra 6 2 sol roster implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/model-rosters/012-gpt-6-3-astra-6-2-sol-roster"
    last_updated_at: "2026-12-17T09:40:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Added Astra 6.3 and Sol 6.2 to three CLI rosters"
    next_safe_action: "Rerun the six one-turn smoke dispatches after the ChatGPT usage limit resets"
    blockers:
      - "ChatGPT usage limit blocks the live smoke dispatches until 11:26 on 2026-12-17"
    key_files:
      - ".skilled/skills/system-cli-orchestration/cli-codex/references/providers-and-models.md"
      - ".skilled/skills/system-cli-orchestration/cli-opencode/references/providers-and-models.md"
      - ".skilled/skills/system-cli-orchestration/cli-pi/references/providers-and-models.md"
      - ".skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts"
      - ".skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs"
      - ".pi/extensions/pi-fast-mode-w-subagent-support/src/config.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-012-gpt-6-3-astra-6-2-sol-roster"
      parent_session_id: null
    completion_pct: 95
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
| **Spec Folder** | 012-gpt-6-3-astra-6-2-sol-roster |
| **Completed** | 2026-12-17 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You can now ask any of the three openai-capable CLI skills for GPT-6.3 Astra or GPT-6.2 Sol by name. Codex takes `--model gpt-6.3-astra` or `--model gpt-6.2-sol`. OpenCode takes `openai/<id>` or its `-fast` tier. Pi takes `openai/<id>`, and a deep-loop lineage can now pin either one.

### Add GPT-6.3 Astra and GPT-6.2 Sol through the openai provider

GPT-6.3 Astra and GPT-6.2 Sol are the newest Astra and Sol models in the Codex catalog. Both run from `low` to `ultra`. Astra also takes `persistent`, which the catalog describes as keeping work going on long-running tasks. The references call it a mode outside the depth ladder. The request also named the newest Terra. That is `gpt-6.1-terra`, which packet 005 already put on all three rosters, so nothing changed for Terra. Nothing was removed.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `cli-codex/` SKILL.md, two references, prompt templates, two playbook files | Modified | Seven-model roster with ceilings and two phrase rows |
| `cli-opencode/` SKILL.md and two references | Modified | Ten-slug GPT grid |
| `cli-pi/` SKILL.md, two references, allowlist playbook | Modified | Five-id openai roster and eight-id allowlist |
| Three `changelog/` entries | Created | v1.9.17.0, v2.0.7.0 and v1.5.26.0 |
| `executor-config.ts`, `fanout-run.cjs` and two unit tests | Modified | Fan-out allowlist and provider map |
| Pi fast-mode extension `src/config.ts`, its test and README | Modified | Two priority-tier `openai` targets |
| `.pi/settings.json` and `~/.pi/agent/settings.json` | Modified | Both models in the Pi picker (follow-up) |
| `run-cost.ts` | Modified | `gpt-6.3-astra` at $8.00 in, $0.40 cached, $40.00 out per million tokens (follow-up) |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The ids came from the Codex catalog, `opencode models` and `pi --list-models`, all read on 2026-12-17. The edits follow packet 005's touch set. The deep-loop typechecks and every suite that reads the Pi allowlist ran after the edits. The fast-mode extension suite ran with the main checkout's `node_modules` linked in for the run and removed afterwards.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Keep `gpt-6-sol` and its `sol-verify` profile | The request says add, and Codex still lists the older Sol |
| Add Astra and Sol to the fast-mode targets under `openai` only | The operator's standing rule is that every GPT dispatch runs fast, and Pi gets that from this extension. The request limits the route to the gpt provider |
| Record Astra's `persistent` as a mode, not a ninth tier | The catalog describes it as long-running work, not deeper reasoning, and no deep-loop or Pi code path admits it |
| Price Astra but keep the table date | The Astra row was read from the same pricing page on 2026-12-17, Standard tier, short context. The table date stamps every priced cost, and the other rows were not re-read, so a code comment carries the later date instead |
| Add both to the Pi picker on request | The operator asked for it after the first pass left the picker alone |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Deep-loop `npm run typecheck` | PASS, exit 0, no output |
| Deep-loop `npm run typecheck:tests` | PASS, exit 0, no output |
| executor-config, fanout-run and combo-matrix suites | PASS, 3 files, 365 of 365 tests |
| Pi fast-mode extension vitest | PASS, 7 files, 81 of 81 tests. Before linking `node_modules`, 4 files failed to import `@earendil-works/pi-coding-agent` with or without this change |
| Pi fast-mode extension `tsc --noEmit` | PASS, no output |
| Changelog entries | PASS, `validate_document.py` reports 0 issues for each |
| `run-cost.vitest.ts` after the Astra price | PASS, 22 of 22. The bots typecheck has 16 errors both before and after, all from `fast-check` missing in the clone |
| Live one-turn smoke, Codex, OpenCode and Pi, both models | BLOCKED. All six reached OpenAI and stopped on the ChatGPT usage limit. Codex printed `model: gpt-6.3-astra` and `model: gpt-6.2-sol`, and OpenCode printed `build · gpt-6.3-astra`, before the quota error |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live reply is recorded yet.** The quota refusal shows each CLI accepted the id, but not that the model answers. Rerun `codex exec`, `opencode run` and `pi -p` with "Reply with exactly: OK" after the limit resets.
2. **The persisted fast-mode config on this machine still lacks both models.** `~/.pi/agent/extensions/pi-fast-mode-w-subagent-support-config.json` lists the older targets. Packet 005 recorded that the extension resets its targets to the built-in list at session start, so the code change should cover it, but that was not observed for these two ids.
3. **The `-fast` OpenCode slugs are list-verified only.** OpenCode's catalog lists them, and no dispatch ran on them.
4. **The user-level Pi picker carries a stale entry.** `~/.pi/agent/settings.json` lists `mistral/deepseek-v4-1-flash-1214`, which Pi no longer matches, so every `pi` run prints a warning. It was left alone.
<!-- /ANCHOR:limitations -->

---
