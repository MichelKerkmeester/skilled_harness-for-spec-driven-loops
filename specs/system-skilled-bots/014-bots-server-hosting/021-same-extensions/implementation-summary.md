---
title: "Implementation Summary"
description: "A job copy on the server gets the packages, git hooks, plugins and extensions of the Skilled checkout before its agent starts."
trigger_phrases:
  - "same extensions implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/021-same-extensions"
    last_updated_at: "2026-12-31T12:05:54Z"
    last_updated_by: "generate-context"
    recent_action: "Closed the phase after the last Linux checks"
    next_safe_action: "Update the server for phase 022"
    packet_purpose: "Purpose: An agent in a job copy on the server works with the same packages, hooks, plugins and extensions as an agent in the checkout on the Mac."
    blockers: []
    key_files:
      - ".skilled/.bots/cloud-throwaway"
      - ".skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs"
      - "specs/system-skilled-bots/014-bots-server-hosting/021-same-extensions/scratch/live-setup.txt"
    session_dedup:
      fingerprint: "sha256:dd0e6066291949c23d5f42e33c864b545131fe47a59a62a19cc9ed0db5003bf2"
      session_id: "scaffold-021-same-extensions"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "b59283d8-4704-44e6-85a0-779597c47371"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-31T12:05:54Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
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
| **Spec Folder** | 021-same-extensions |
| **Completed** | 2026-12-29 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

An agent in a job copy on the server now starts with the packages, git hooks, Claude plugin, Pi extensions and Code Mode server of the Skilled checkout. Before, the copy held only what git tracks, and a commit there skipped the hooks.

### The setup of a job copy

A project says what a copy needs in its tracked file `.bots-cloud-setup.sh`. `bots cloud start` runs that file in the new copy before the session, ends it after ten minutes at most and notes what it made. A failed setup is named by `start`, `list`, `show` and to the agent, and the job starts all the same. `remove` leaves out what the setup made and still names each file that came later.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/.bots/cloud-setup.sh` | Created | Installs what a copy of this repository needs. It stood in the root as `.bots-cloud-setup.sh` until 2026-12-31 |
| `backend/scripts/cloud-server.cjs` of the bots skill | Modified | Runs the setup, notes its result and what it made |
| `backend/lib/cloud.ts` of the bots skill | Modified | Shows a failed setup and waits up to 45 minutes for a start |
| `backend/tests/cloud.vitest.ts` of the bots skill | Modified | Five cases for the setup |
| Guides, job reference, changelog v1.12.0.0 | Modified | The opt-in, the removal rule and the Codex limit |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The parts were tried by hand first, then written, tested with a stand-in for Claude, tried whole in a container and reviewed by `muse-ember-1.1#max`. Its first round found that a later file in a folder of the setup was lost without a word, and that is repaired with a case.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The project owns the setup file | The bots skill also runs for repositories that are not Skilled, so it must not name their packages |
| A failed setup does not stop the job | Much work needs no package, and a network fault at npm would block every start |
| Project servers only after a setup that passed | A server without its packages fails at each call, and the tracked file is how the project says they may run |
| Codex hooks stay off | A person approves them for each folder, and writing that approval ahead would go around the check |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `npx vitest run tests/cloud.vitest.ts`, in four parts | 111 passed, 0 failed |
| `npx tsc --noEmit` in the backend | No error |
| Setup file in a container | See `scratch/setup-script-trial.txt` |
| Review by a second model | See `scratch/review.md` |
| Live jobs on the server | Four ran, the last one passed every step, `scratch/live-setup.txt` |
| Whole suites on a24b05d234a | Mac 6846 tests on d357c77769a, then the 48 connection cases on a24b27e17e3, Linux 6901 tests on d357c77769a in four parts, then the 48 connection cases on a24b27e17e3 and the capture case eight times on a24b05d234a, 0 failed |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Changed files of the setup.** `remove` does not name a file the setup made when only its content changed, and nothing under `node_modules`. Commit work that must stay.
2. **Codex hooks.** They stay off in a job copy. The git hooks still check each commit.
3. **A start takes longer.** On the server a start took four to five minutes, and nine minutes for two at once. The checkout and the packages take most of it.
<!-- /ANCHOR:limitations -->

---


