---
title: "Goal: Unlock from the Mac"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "unlock from the mac goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/013-unlock-from-the-mac"
    last_updated_at: "2026-12-27T08:30:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Landed the build on local main"
    next_safe_action: "Prove the unlock on the rented server"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-013-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Unlock from the Mac

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A copied disk of the bots server shows no login and no bot data, and after a restart the bots come back without a word typed by the operator.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The MacBook of the operator unlocks the server. No second machine is needed. |
| D2 | The Mac hands the key over. The server holds no key and no way to fetch one. |
| D3 | A recovery key opens the folder without the Mac, and setup proves it once. |
| D4 | While the folder is locked nothing starts and nothing is written in its place. |
| D5 | The job on the Mac opens no window and asks the keychain for nothing. |
| D6 | The guide says what the lock does not stop: a running server that somebody else controls. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `scratch/marker-search.txt` shows 0 hits for each planted marker on the whole disk of a locked host.
- [x] `scratch/door-trial.txt` shows a shell, a file copy and a port forward refused for the SSH key of the job.
- [x] `scratch/unlock-trial.txt` shows an unlock with nothing typed, a missed job that ran once and the recovery key opening the folder.
- [x] The unlock row in `../008-ovh-server-test/scratch/server-report.md` says passed after three real restarts and one with the Mac asleep. The sleeping Mac was replaced by one whose unlock job was taken away, accepted by the operator on 2026-12-28.
- [x] `scratch/review.md` ends with `COUNTS p0=0 p1=0`.
- [x] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/013-unlock-from-the-mac --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Wish of the operator | Recorded | "How to protect those details on server without making the autonomous bot idea impossible due to manually doing those things", 2026-12-27 |
| Choice of the MacBook | Decided | "Can we also use this macbook to handle that instead of extra servers", 2026-12-27 |
| Yes to the plan | Done | Asked "Shall I plan this as a new phase in packet 014, with your MacBook unlocking the server, and use it in the OVH test instead of a normal disk?", the operator said "Lets go for this plan yes" on 2026-12-27 |
| Money at risk | Recorded | "we only use keys attached to a subscription so worse case usage drains we dont have api spend beyond sub enabled in any sub", 2026-12-27 |
| Trial of the lock | Passed | `scratch/lock-trial.txt`: no marker readable, a wrong and a removed key refused, the recovery key opened it |
| Plan | Written | This folder |
| Yes to the build | Done | Asked on 2026-12-27 "May I build it now?", with the weakness of a copied server named, the operator chose "Yes, build it (Recommended)": workers on the OpenCode Go subscription, a second run reviews, tests in containers, landing on local main, no push, no server and no install on the Mac. The background job on the Mac gets its own question |
| Door trial | Passed | `scratch/door-trial.txt`. The home of the door user has to belong to root, found by the trial |
| Copy trial | Answered | `scratch/copy-trial.txt`. A started copy gets the key with SSH alone. The public address that Tailscale reports tells it apart |
| Contract of the parts | Written | `scratch/contract.md` |
| Build | In progress | Three workers, each in its own copy. The Mac part and the guide with the compose file are written and not landed. The server part was still being written at the hand-over |
| First reading of the Mac part | Repairs open | `scratch/lead-findings.md`, one P0 and five P1 |
| Session of 2026-12-27 | Handed over | Plan written, lock trial passed, build approved, T002 and T003 come next |
| Full trial, run 6 | Passed | `scratch/unlock-trial.txt` and `scratch/marker-search.txt`, on the final code |
| Landing | On local main, not pushed | Commit 05e206f4bfc. Both whole suites passed on b75c3eb8631: Mac 6641 passed, Linux 6625 passed |
| Open | Needs the operator | A push for the job on real Ubuntu, a yes for the job on the Mac, and the rented server |

### Deviations and findings

| Item | Note |
|------|------|
| A started copy of the server | A full copy of the disk also holds the Tailscale login and the host key, so it can pose as the server. The copy trial proved it, so the Mac compares the public address too |
| Two checks more than planned | T010 allows 3 review rounds. After round 3 two narrow checks read only the last repairs, because each had changed code |
| The missed job | The trial found that a job that had never run was forgotten over a restart. The fault was in `runtime/lib/serve.ts` and hit every host, not only a locked one |
<!-- /ANCHOR:log -->
