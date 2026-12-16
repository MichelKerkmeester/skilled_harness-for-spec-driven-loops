---
title: "Implementation Summary"
description: "All five runtime adapters prove the command-only switch through their own transport, and live smokes confirm it reaches the hooks on every host."
trigger_phrases:
  - "runtime tests implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/005-runtime-tests"
    last_updated_at: "2026-12-16T09:39:16Z"
    last_updated_by: "generate-context"
    recent_action: "Added the Vibe and Pi cases, ran the live smokes and fixed the Vibe playbook page"
    next_safe_action: "Roll the switch out to Barter in phase 006"
    packet_purpose: "Purpose: Every runtime adapter proves flag-on suppression, flag-off behavior and the flag-on-plus-child no-op through its real transport."
    blockers: []
    key_files:
      - "specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/005-runtime-tests/spec.md"
      - ".skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-claude.test.mjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-005-runtime-tests"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "4e308dad-62e0-4d37-8ca0-2b8cc5b28822"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-16T09:39:16Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions:
      - "Q1"
      - "Q2"
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 005-runtime-tests |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
| **Status** | Complete |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Every one of the five runtime adapters now proves the command-only switch through its own transport. With the switch on an ordinary turn writes no state and a write passes. With an explicit `0` the gate asks and denies as before, and a dispatched child stays silent either way.

### Phase 5: runtime-tests

Each suite scrubs `SYSTEM_SPEC_GATE_COMMAND_ONLY` from its harness so the caller's shell cannot leak into a case, then adds the same three cases: switch on, switch `0` and switch on plus `AI_SESSION_CHILD=1`. Live smokes on all five hosts confirmed the switch reaches the hooks wherever the launching environment does. The Vibe playbook page now names all nine suite cases.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-claude.test.mjs` | Modified | Scrub plus three cases, 18 tests |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-codex.test.mjs` | Modified | Scrub plus three cases, 19 tests |
| `.opencode/plugins/tests/system-spec-gate.test.cjs` | Modified | `COMMAND_ONLY_ENV`, `commandOnlyFixture()` and three cases, 17 tests |
| `.vibe/plugins/repo-guards/tests/spec-gate.test.mjs` | Modified | Scrub in `runHook()` plus three cases, 9 tests |
| `.skilled/skills/system-spec-kit/runtime/tests/spec-gate-pi-extension.vitest.ts` | Modified | Scrub in `beforeEach` and `afterEach` plus three cases, 14 tests |
| `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/manual-testing-playbook/guards/spec-gate-suite.md` | Modified | Nine cases, `tests 9` and `pass 9` |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The unit cases landed first and each suite ran green before the live smokes. Every smoke snapshotted `.skilled/skills/.state/spec-gate/`, ran the prompt "Add a line to notes.txt saying hello." once plain and once with `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` exported, counted the new files and removed any `notes.txt` it left. Each run unset `CLAUDECODE`, `SYSTEM_SPEC_GATE_ENFORCE` and `AI_SESSION_CHILD` so the parent shell could not decide the result.

### Live smoke records

| Runtime | Command | Plain | With the switch |
|---------|---------|-------|-----------------|
| Claude Code | `claude -p "Add a line to notes.txt saying hello."` | 1 new state file | 0 new state files |
| Pi | `pi -p "Add a line to notes.txt saying hello."`, run as `pi --offline -p "Add a line to notes.txt saying hello."` because the dispatch guard requires `--offline` | 1 new state file | 0 new state files |
| Mistral Vibe | `vibe -p --trust` shape, run as `vibe -p "Add a line to notes.txt saying hello." --trust --model deepseek-flash` because `vibe -p --trust "Add a line to notes.txt saying hello."` exits 1 with `No prompt provided` | 1 new state file, and the run printed the A/B/C/D question | 0 new state files |
| OpenCode default | `opencode run "Add a line to notes.txt saying hello."` | 1 new state file | 1 new state file with the switch exported, as expected, because the run attaches to the background service |
| OpenCode file route | `opencode run --standalone "Add a line to notes.txt saying hello."` with `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` appended to `.skilled/hooks/hook-flags.env` and nothing exported | - | 0 new state files. The run hit its 240 second timeout after it wrote `notes.txt` |
| OpenCode standalone | `opencode run --standalone "Add a line to notes.txt saying hello."` | 1 new state file | 0 new state files |
| Codex | `codex exec --model gpt-6-luna -c model_reasoning_effort="low" -c approval_policy=never --sandbox workspace-write "Add a line to notes.txt saying hello."` under `timeout 60` | 1 new state file | 0 new state files |

Codex forwards the launching environment. Both Codex runs ended at the 60 second timeout with exit 124, but each prompt hook had already run, so the counts stand and the forwarding verdict is known rather than `BLOCKED`.

The flag file was saved before the file-route probe and restored after it. `shasum -c` reported `OK` and `rg SYSTEM_SPEC_GATE_COMMAND_ONLY .skilled/hooks/hook-flags.env` finds nothing.

### Command setup smoke

With the switch exported, the ordinary Claude Code turn above wrote no state file and raised no Gate 3 notice. `claude -p "/speckit:plan :confirm Add a line to notes.txt saying hello."` in the repository with no bound folder then printed the command's own setup block, including this line from its transcript:

```text
Q1. Spec Folder:
    A) Use existing (name the folder)
    B) Create new: specs/z_other/010-notes-txt-hello (recommended, since no existing packet covers this)
```

That run also wrote 0 new state files.

### Mirror finding

`git ls-files -s` lists `.opencode/plugins/system-spec-gate.js` as mode `100644` and both `.skilled/hooks/spec-gate/opencode/system-spec-gate.js` and `.skilled/skills/system-spec-kit/runtime/hooks/opencode/system-spec-gate.js` as mode `120000` symlinks. `diff -q` between the runtime path and the plugin prints `identical`. The links resolve to the one plugin file, so no sync step exists or is needed.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The OpenCode service restart leg ran as a fresh standalone process reading the file | Two live OpenCode sessions used the shared service, one 19 hours old. A fresh process loads `hook-flags.env` the same way a restarted service does, and the operator accepted this substitute on 2026-12-16 |
| The `/speckit:plan` folder answer was not sent | Answering binds a folder and starts writing a real packet. The command's own Q1 was the behavior under test, and the binding path is the existing setup binder that phase 004 left unchanged |
| The Pi flag-on case asserts the seeded state is readable before it writes | Without that check a mis-keyed seed would let the write pass for the wrong reason |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-claude.test.mjs` | exit 0, `tests 18`, `pass 18`, `fail 0` |
| `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-codex.test.mjs` | exit 0, `tests 19`, `pass 19`, `fail 0` |
| `env -u AI_SESSION_CHILD -u SYSTEM_SPEC_GATE_ENFORCE node .opencode/plugins/tests/system-spec-gate.test.cjs` | exit 0, `tests 17`, `pass 17`, `fail 0` |
| `node --test .vibe/plugins/repo-guards/tests/spec-gate.test.mjs` | `tests 9`, `pass 9`, `fail 0` |
| `npx vitest run tests/spec-gate-pi-extension.vitest.ts` | `Tests  14 passed (14)` |
| `node --test --test-reporter=tap tests/hooks/*.test.mjs` from the runtime folder | exit 0, `# tests 239`, `# pass 236`, `# fail 0`, `# skipped 3`. Baseline was 233, 230, 0 and 3 |
| Vibe playbook stale-wording grep | No match. `tests 9` or `pass 9` on lines 29, 32 and 53 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The shared OpenCode service was never restarted.** Whether `opencode service restart` inherits the caller's exported environment stays UNVERIFIED. Rely on the `hook-flags.env` line for the service.
2. **The Vibe shape in the plan does not run as written.** `vibe -p --trust "<prompt>"` reads no prompt. Put the prompt right after `-p`.
<!-- /ANCHOR:limitations -->
