---
title: "Goal: Bots server hosting"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "packet goal"
  - "durable directive"
  - "completion criteria"
  - "goal binding"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting"
    last_updated_at: "2026-12-26T09:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-014-014"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Bots server hosting

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** An operator puts bots on a Linux server in a few steps, reaches it privately and can lose that server without losing work or doing it twice.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Bots on a server keep every safety rule of today: approvals, sandboxes, hidden secrets and no open port. No `privileged`, no added capability and a call filter that is never switched off. |
| D2 | People build the image themselves. Nothing is published, and it always holds all five AI tools at fixed versions. |
| D3 | The operator rents the OVH server only when phases 001 to 007 are complete, so phase 008 comes last. |
| D4 | Workers are `opencode-go/muse-ember-1.1#max` through OpenCode, as many at once as there are work orders. Each builds in its own copy, a second run reviews it and the lead lands it on `main` in this folder. |
| D5 | A push, a release, a paid run and a login each need their own yes. A check that needs a CI job stays open until a push is approved. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001-container-disk-warning | `001-container-disk-warning/goal.md` |
| 002-private-access-guide | `002-private-access-guide/goal.md` |
| 003-backup-and-restore | `003-backup-and-restore/goal.md` |
| 004-jobs-without-systemd | `004-jobs-without-systemd/goal.md` |
| 005-docker-image | `005-docker-image/goal.md` |
| 006-upgrade-and-rollback-test | `006-upgrade-and-rollback-test/goal.md` |
| 007-linux-pictures | `007-linux-pictures/goal.md` |
| 008-ovh-server-test | `008-ovh-server-test/goal.md` |
| 009-loop-build-and-landing | `009-loop-build-and-landing/goal.md` |
| 010-bladebro-linux-test | `010-bladebro-linux-test/goal.md` |
| 011-bladebro-auto-update | `011-bladebro-auto-update/goal.md` |
| 012-browser-for-bots | `012-browser-for-bots/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `loop.cjs status --packet specs/system-skilled-bots/014-bots-server-hosting/009-loop-build-and-landing` prints `"stop":"done"`.
- [ ] `npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` prints no failed test on macOS and in a Linux container, both on one commit.
- [ ] `docker/check-image.sh` of the bots skill exits 0: the image builds, its five tools print the fixed versions and bot data outlives the container.
- [ ] `upgrade-drill.cjs --from v4.2.2.2` exits 0 on the way to the new version and back.
- [ ] The GitHub jobs `bots-runtime` and `bots-image` are green on the pushed commit, on both processors. Open until the operator approves a push.
- [ ] `scratch/server-report.md` in 008-ovh-server-test has a passed row for each of its steps. Open until the operator rents the server.
- [ ] `validate.sh specs/system-skilled-bots/014-bots-server-hosting --recursive --strict` prints `RESULT: PASSED` on each line.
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
| Approval of the build | Done | The operator approved the build of all open bots work on 2026-12-26 |
| Build | Pending | No work order of this goal has landed |
| Goals and checker | Done | 18 goals pass check-goal.cjs, node --test on check-item.test.cjs passes 17 of 17 |
| Loop contract | Written, not judged or pinned | loop.cjs check prints ok for 35 steps here and 18 in packet 015 |
| Loop pinned, workers started | In progress | loop-state.jsonl holds a passed verify_review row, the pin and verified builds of disk and image-rt |
| Builds judged | In progress | loop-state.jsonl holds verified builds of disk, image-rt, sandbox, locks, access and backup, no order has landed |
| Reviews and landings | In progress | All ten builds and reviews are verified, disk, sandbox, access and locks are committed on main (28da1bc7d54, 005d4ab9ef1, 0c5aff5a33d, d2107130580). One of the two held failed reviews of drill was refused by the runner and is not in loop-state.jsonl |
| Landings serve and image-rt | Done | land-serve and land-image-rt read verified, commits 203a460f5f0 and 7f1c9902ceb |
| Landing image | Done | land-image reads verified, all nine parts of check-image.sh passed on arm64, commits 150f896ff95 and 34daf3a1c5c |
| Landing pictures | Done | land-pictures reads verified, check-image.sh passed again with the browser in the image, commit bb196d2b96e |
| Phase 010 | Done | Every criterion met, `010-bladebro-linux-test/scratch/report.md` holds the rows |
| Automatic Bladebro update | Committed, job open | Review 3 found no P0 and no P1, all trials passed, commit 60c9925085a. The job is not installed on this Mac yet |
| Browser for bots | Planned | `012-browser-for-bots` passes validation as Draft. The build waits for a yes of the operator |
| Bladebro job | Installed | The first run on this Mac moved 4.8.2 to 4.11.0 without a window, exit 0, `011-bladebro-auto-update/scratch/job.txt` |
| Build of phase 012 | In progress | The operator approved it on 2026-12-26, quoted in `012-browser-for-bots/goal.md` |
| Bots Image on GitHub | Cause proven, fix approved | The default AppArmor profile of Docker refuses the mount of bubblewrap on both processors, `005-docker-image/scratch/apparmor-trial.txt`. The operator chose "Yes, own profile (Recommended)" on 2026-12-26 |
| Browser trials on the Mac | Stopped | The operator needs the Mac on 2026-12-26, so browser trials run in a Linux container only |
| AppArmor profile and parts of phase 012 | In review | The profile parses with AppArmor 3.0.8 and 4.0.1, the parts field and image are under review, nothing of them has landed |
| Browser key of a bot | Reviewed, not landed | Review 2 found no P0 and no P1, the image part is in its second review, commit 09e0bac6e26 closes three phases of 015 |
| One push of local main | Approved, not used | "Yes, one push when it passes (Recommended)" on 2026-12-26: once the image review and the full image check on the Mac passed, for this one push |
| Install of agent-browser on the Mac | Approved, not done | "Yes, as soon as it passes" on 2026-12-26, after its trials and its review |
| Image review and way-in trial | Passed | Review 2 has no P0 and no P1, `012-browser-for-bots/scratch/way-in-shipped.txt` holds the way-in run under the shipped setting |
| Image part and browser key of phase 012 | On main, not committed | Copied to `main` on 2026-12-26 after both reviews. The full `docker/check-image.sh` run decides the commit |
| Full image check on the Mac | Passed | All ten steps, `012-browser-for-bots/scratch/image-check-mac.txt`. The first run failed because `agent-browser` rewrites a `view-source:` address, so the check now sends it to Chromium directly and sees the refusal by policy |
| Bots Image on GitHub | Passed | Run 51984727578 is green on amd64 and arm64 with our AppArmor profile, commit c68e58dbf26 |
| Bots runtime on GitHub | Red, repaired here | Four jobs failed and one was cancelled at its time limit in run 51984727433. The causes are repaired in d2c9d8b896b, which is not pushed |
| Eleven builders at once | Done | The operator said on 2026-12-26 "Increase parallel active builder agents if thst can speed things up, also skip tests untill all implemented so we can batch test all at end" |
| Reviews of the merged parts | In progress | All parts stand in one integration copy and the type checks exit 0. Four reviewers read it side by side and the browser part is in its third and last review. No test ran on it and nothing of it is on `main` |

### Deviations and findings

| Item | Note |
|------|------|
| First contract review failed | The second model found that a landing leaned on the copy of the worker, that a missing case counted as red, that the call filter was barely compared and that the image tag was not read. All four checks were repaired before the pin. The answer stands in `009-loop-build-and-landing/scratch/contract-review-1.txt` |
| Browser for bots chosen | The operator said "go for agent-browser" on 2026-12-26, to the question "Shall I plan it with `agent-browser`?". The question named that a yes covers planning only, that the plan starts with two open tests and that it includes a skill like the one for Aside |
| Two open browser tests passed | A model read four random positions from a picture and hit two drawn buttons and two fields with `agent-browser` 0.45.1. `keyboard type` and `keyboard inserttext` filled the fields, but the page saw no key press for that text. arm64, `chroot` allowed, sandbox on |
<!-- /ANCHOR:log -->
