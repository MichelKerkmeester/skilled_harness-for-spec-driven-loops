---
title: "Implementation Summary"
description: "The live probe measured twelve facts about unattended bots in a private scratch repository. Ten are a go, P09 and P10 are a no-go and the build may go on."
trigger_phrases:
  - "factory live probe implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/002-factory-live-probe"
    last_updated_at: "2026-12-22T16:35:28Z"
    last_updated_by: "generate-context"
    recent_action: "Closed the phase after the cleanup"
    next_safe_action: "Check phase 003, which builds the locked start first"
    packet_purpose: "Purpose: Each of the twelve facts has a measured go or no-go, and each no-go names the phase it blocks."
    blockers: []
    key_files:
      - "specs/system-skilled-bots/007-software-factory/002-factory-live-probe/probe-results.md"
      - "specs/system-skilled-bots/007-software-factory/002-factory-live-probe/scratch/speckit-pass-2-judging.json"
      - "specs/system-skilled-bots/007-software-factory/002-factory-live-probe/tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-factory-live-probe"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "1150ea30-04b1-4b14-a338-deab37036e6e"
      workspace: "/Users/michelkerkmeester/worktrees/public/792-software-factory"
      savedAt: "2026-12-22T16:35:28Z"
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
| **Spec Folder** | 002-factory-live-probe |
| **Completed** | 2026-12-22 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You now know what an unattended bot can and cannot do on this Mac, measured in real runs and not taken from documentation. Ten of the twelve facts are a `go`, P09 and P10 are a `no-go` and the build verdict is `BUILD: go`.

### Phase 2: factory-live-probe

Eleven paid runs went through a private scratch repository with a copy of the Skilled tree. Five throwaway bots edited files, asked a question, reviewed a planted defect and built two small tickets with the full speckit workflow.

The two items that are not a `go` do not stop the build. P10 showed that a bot can read a secret in the file store, so you chose the login keychain. P09 showed that the full speckit workflow does not end every ticket in a finished packet, so phase 005 follows the skills by path.

The runs also found things nobody asked for, such as 118 connector tools inside a read-only Claude run and allow rules that would let a bot push. They stand in section 7 of `probe-results.md`, each with the phase it reaches.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `probe-results.md` | Created | The asks, the free checks, twelve verdicts, the findings and the build verdict |
| `scratch/run-probe.sh` | Created | Starts each paid run from a plain terminal and saves the host's view before and after it |
| `scratch/short-stage-judging.md` | Created | The full text of the two judges of the short stage |
| `scratch/speckit-pass-1-judging.json` and `scratch/speckit-pass-2-judging.json` | Created | The full text of the two judges of each speckit pass |
| `../decision-record.md` | Modified | Your answers Q025 to Q027 after the short stage |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The free sandbox checks ran first, because a failure there would have stopped the build without cost. The short stage of five runs followed, then two passes of the speckit workflow. Each pass had a plan run, a plan question and a build run.

Two judges read the saved logs of each stage without seeing each other's answers. They used the session files and the host's own snapshots and never the bot's report. After the last pass the test values were removed and the clone went back to `origin/main`.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Keep the publisher key and the tracker and design tokens in the login keychain | A bot read the file store and could not read the keychain with its network off |
| Lock bot runs in the shared launcher | The connectors, hooks and allow rules came from your own Claude and Codex files, which stay as they are |
| Follow the skills by path in phase 005 | One failed point is enough for a no-go on P09 and pass 1 left its summary unwritten |
| Count started runs for the cap and not run records | Four messages that the runtime refused left a record each and started nothing |
| Let the session type the last `approve` | The app sent your answer as a chat message twice and you told the session to stop asking you and fix it |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

All checks ran on 2026-12-22 after the cleanup.

| Check | Result |
|-------|--------|
| Verdict rows for P01 to P12 in `probe-results.md` | 12, and one line `BUILD: go` |
| Rows of the two speckit passes | 12, six per pass |
| Asks before the repository, the tracker lists and the first paid run | 3 rows |
| `bots runs --json` in the pinned state root | 15 records: 11 paid runs and 4 refused messages |
| `bots secret list` | `bots: no secrets stored` |
| Search for token prefixes and private keys in `probe-results.md` | Nothing found |
| `gh repo view` and the last CI run of the scratch repository | `PRIVATE` and `success` |
| Clone after the reset | Equal to `origin/main`, no changed file, `npm test` gives 3 passed and 0 failed |
| Factory folder and queue | Only `bots-state` and `clone` are left, and the queue is empty |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The cap is passed by its letter.** REQ-004 allows 14 run records and there are 15. Eleven of them were paid runs. The other four are chat messages that the runtime refused, and each left a record without starting a model. You accepted this on 2026-12-22, because the cap was there to limit cost.
2. **The keychain is closed only while the bot's network is off.** A free check with network on reached the keychain entry. Keep network access off for every bot that runs near the publisher key.
3. **The tickets were small and clear.** Both speckit passes built one short function or fix. A large or vague ticket was not tested, so expect more questions and longer runs there.
4. **The ClickUp list was not checked through the API.** Its id was read from the web address, because this phase uses no ClickUp token. Phase 004 has to confirm it with its first call.
5. **The logs were kept.** `~/.local/state/skilled-factory-probe-logs` holds about 95 MB. The evidence rows point into it, and the approved plan does not list it for removal. It also holds `cleanup-backup.tar` with the five throwaway bots and the job file. Delete the folder by hand when you no longer need the evidence.
<!-- /ANCHOR:limitations -->

---


