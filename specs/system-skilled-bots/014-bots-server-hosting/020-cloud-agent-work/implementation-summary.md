---
title: "Implementation Summary: Normal agent work on the server"
description: "The second container and the verb bots cloud are built, tested and on main. The first real job with landed commits is open."
trigger_phrases:
  - "cloud agent work implementation summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/020-cloud-agent-work"
    last_updated_at: "2026-12-29T20:21:40Z"
    last_updated_by: "generate-context"
    recent_action: "Landed the job nightly-backup on local main and tried the documented commands"
    next_safe_action: "Verify the Linux suite on 550a2de2278, then push and follow GitHub"
    packet_purpose: "Purpose: The operator gives a task from the Mac, closes the laptop and later fetches finished commits."
    blockers:
      - "Claude app switch starts no process on the server"
    key_files:
      - "specs/system-skilled-bots/014-bots-server-hosting/020-cloud-agent-work/scratch/docs-trial.txt"
      - "specs/system-skilled-bots/014-bots-server-hosting/020-cloud-agent-work/scratch/live-job.txt"
      - "specs/system-skilled-bots/014-bots-server-hosting/020-cloud-agent-work/tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-020-cloud-agent-work"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "ae709d40-dc44-462e-9e86-9b7713668233"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-29T20:21:40Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 95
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
|---|---|
| **Spec Folder** | 020-cloud-agent-work |
| **Completed** | Not completed |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

- **A second container.** `agents` runs from the same image as the bots, with its own home, its own work folder and a limit of 12 GB memory. It sees no folder of the bots, opens no port and has no added capability.
- **The verb `bots cloud`.** It starts a Claude Code session on the server from the Mac, lists and shows jobs, sends a follow-up, opens, stops and removes them, and fetches finished commits under `refs/cloud/<job>`. The Mac sends the server program along with each call, so nothing has to be installed inside the container.
- **The switch for the Claude app.** `bots cloud app on` and `off`, off at first.
- **The fifth mode.** `skilled-bot-cloud` with its command `/bots:cloud`, routing words, guides and catalog entry.

### Files Changed

| File | Action | Purpose |
|---|---|---|
| `docker/compose.yaml`, `docker/compose.vault.yaml`, `docker/start-agents.sh` | Modified, created | The container and its folders in the vault |
| `docker/check-image.sh` | Modified | The step that proves the wall between both containers |
| `backend/scripts/server-vault.sh` | Modified | Makes the new folders and starts both containers after an unlock |
| `backend/lib/cloud.ts`, `backend/scripts/cloud-server.cjs` | Created | The Mac side and the server side of `bots cloud` |
| `.skilled/bin/bots.cjs` | Modified | The verb |
| `skilled-bot-cloud/`, `.skilled/commands/bots/cloud.md` and the hub files | Created, modified | The mode, its command and its routing |
| `INSTALL-GUIDE.md`, `USER-GUIDE.md`, `README.md`, `ARCHITECTURE.md`, `docker/README.md` | Modified | Setup, daily use and removal |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Three workers built the container, the module and the mode in copies of their own on 2026-12-28. A second model reviewed each part in three rounds. The lead joined the parts, tried them twice against the real Claude Code without a login, repaired the last findings and landed them on `main` with commit 180a49624ce.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|---|---|
| A container of its own for agent work | A session in the bots container can read the state of every bot |
| Send one commit without its history | The whole history of Skilled is 2.6 GB, one commit is 578 MB |
| A lock names its holder in an entry that is never used twice | Moving a whole lock folder let two waiters in at once |
| Use the background sessions of Claude Code | The version on the server already starts, lists, opens and stops them |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|---|---|
| Whole suites on commit 180a49624ce | Mac 6895 passed, Linux 6875 passed, 0 failed, `scratch/suites.txt` |
| Image check | Exit 0, and six broken setups are refused, `scratch/image-check.txt` |
| Review by a second model | 0 open P0, 0 open P1, `scratch/review.md` |
| Routing | 20 requests, `scratch/routing.txt` |
| Real Claude Code without a login | `scratch/cloud-trial-second.txt` |
| Second container on the server | Both containers healthy, the setup check names each missing piece, `scratch/server-setup.txt` |
| Suites after the repair of the vault question | One timing case of the tests failed on both, repaired and run again, `scratch/suites.txt` |
| Trial jobs with a real login | One worked 12 minutes without a connection and one went on after a restart, `scratch/closed-connection.txt` and `scratch/session-trial.txt` |
| One job in each state | One list shows all five states, `backend/tests/cloud.vitest.ts`, commit c08e682dab3 |
| A real job with landed commits | The nightly backup, ten commits with one follow-up, landed as 979c86ff26d, `scratch/live-job.txt` |
| The commands of the guides | Run as written but for `open`. The switch for the Claude app turned on without a running process, `scratch/docs-trial.txt` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The switch for the Claude app is not proven on the real server yet.** Claude Code waits for a one-time yes to Remote Control at a terminal of the operator. Since 1.18.1.0 `bots cloud app on` turns itself off again until then and names the command. `bots cloud open` is not tried, because it needs a terminal of the operator.
2. **The last repairs had no second reader.** The lead made them after the third and last review round. Each has a case that fails on the code before it.
3. **One refusal has an unknown cause.** Claude Code answered four times that its background service may be restarting. `bots cloud` starts that service itself now, proven with a stand-in only.
4. **Two older routing cases do not agree.** `schedule this bot and show its status` and `drain the bottleneck in the pipeline` route where the canary of the hub expects no route. Both did so before this phase.
<!-- /ANCHOR:limitations -->

