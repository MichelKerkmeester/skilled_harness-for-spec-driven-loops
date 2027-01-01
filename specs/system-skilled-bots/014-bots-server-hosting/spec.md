---
title: "Feature Specification: Bots server hosting"
description: "Running bots on a server works, but the data has no backup, a container loses it unseen, setup takes many manual steps and the factory takes pictures on macOS only. Ten phases close these gaps, with ideas from HolyClaude and HolyCode that fit how bots work."
trigger_phrases:
  - "bots server hosting phase parent spec"
  - "bots docker image and backup"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting"
    last_updated_at: "2026-12-27T06:30:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed the build loop with 35 of 35 steps"
    next_safe_action: "Execute one real Claude Code run with the browser, then phase 008"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-014-parent"
      parent_session_id: null
    completion_pct: 85
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: phase-parent-spec | v2.3 -->

<!-- SPECKIT_LEVEL: 2 -->

# Feature Specification: Bots server hosting

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-25 |
| **Branch** | `main` |
| **Parent Spec** | None |
| **Parent Packet** | system-skilled-bots |
| **Predecessor** | 005-bots-refinement-research/022-cloud-hosting-build |
| **Successor** | None |
| **Handoff Criteria** | Every phase is complete, the bots suites pass on macOS and Linux and `validate.sh --strict --recursive` prints `RESULT: PASSED` on every line |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Bots can run on one always-on Linux server, and most servers run Linux. But an operator there has no backup of open questions and secrets, gets a green check for a container disk that disappears, installs a dozen things by hand and cannot use the design check of the software factory. HolyClaude and HolyCode, two Docker workstations for AI tools, solve parts of this and were read for it, and a second independent read added the failures they met.

### Purpose
An operator puts bots on a Linux server in a few steps, reaches it privately and can lose that server without losing work or doing it twice.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level. All detailed planning, task breakdowns, checklists and decisions live in the child phase folders listed in the Phase Documentation Map below.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- A host check that refuses a container's temporary disk.
- Private access with Tailscale and Mosh, as guide text.
- An encrypted backup and a restore that is safe to run.
- The same schedules and listeners on a host without systemd.
- A Docker image that people build themselves, with all five AI tools at fixed versions.
- A drill that updates a host with data in it and goes back.
- Factory pictures on Linux, behind a lock as tight as on macOS.
- One last test on a rented server at Contabo.
- A test of Bladebro with Chromium on Linux, in throwaway containers.
- Automatic updates of Bladebro on the Mac of the operator.
- A closed browser for bots on Linux. Its build waits for a yes of its own.
- An encrypted folder for the bots data that the Mac of the operator unlocks after a restart.
- Smaller copies for the bots, a daily clean-up and no run on a nearly full disk.
- A plan for a nightly backup that the Mac fetches. Its build waits for a yes of its own.
- A plan in four phases for a public repository of the bots, built from Skilled. Each build and each step on GitHub waits for a yes of its own.

### Out of Scope
- Publishing an image. The operator chose on 2026-12-25 that people build it themselves.
- Copying what does not fit bots: the web page, the SSH server in the container, the browser without its sandbox, wide container rights and skipped permission questions.
- Another AI tool or a cloud deploy tool. No bot needs one today.
- Paid or live runs. They wait for a yes of the operator.

### Files to Change

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `runtime/lib/setup-steps.ts` | Modify | 001, 004, 005 | The disk row, the rows for a host without systemd and the login proof per version |
| `INSTALL-GUIDE.md` | Modify | 001, 002, 003, 005, 006 | Server, access, backup, image and upgrade |
| `runtime/lib/host-backup.ts` | Create | 003 | Backup and restore |
| `runtime/lib/serve.ts`, `runtime/lib/serve-seams.ts` | Create | 004 | The process that runs the jobs |
| `runtime/lib/channel.ts`, `runtime/lib/chain.ts` | Modify | 004 | Locks that a killed container leaves behind |
| `.skilled/bin/bots.cjs` | Modify | 003, 004, 005 | `bots host backup`, `restore` and `serve`, and where the terminal app lies |
| `docker/`, `.github/workflows/bots-image.yml` | Create, Modify | 005, 007 | The image and its check, later with the browser |
| `scripts/upgrade-drill.cjs` | Create | 006 | The drill |
| `runtime/factory/capture.ts`, `runtime/factory/capture-lock-linux.ts` | Modify, Create | 007 | Pictures on Linux |

Paths without a leading folder are under `.skilled/skills/system-skilled-bots/`.
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-container-disk-warning/ | The host check refuses a container's temporary disk | Complete |
| 2 | 002-private-access-guide/ | Tailscale and Mosh in the server guide | Complete |
| 3 | 003-backup-and-restore/ | An encrypted backup and a restore that repeats nothing | Complete |
| 4 | 004-jobs-without-systemd/ | One process runs schedules and listeners where systemd is missing | Complete |
| 5 | 005-docker-image/ | An image to build yourself, with all five AI tools | Complete |
| 6 | 006-upgrade-and-rollback-test/ | A drill from the last release to now and back | Complete |
| 7 | 007-linux-pictures/ | The factory's design check on Linux | Complete |
| 8 | 008-ovh-server-test/ | The last proof on a rented server, a Contabo Cloud VPS 8 | Complete |
| 9 | 009-loop-build-and-landing/ | The loop that builds, reviews and lands phases 001 to 007 | Complete |
| 10 | 010-bladebro-linux-test/ | A measured answer on Bladebro and Chromium for bots on Linux | Complete |
| 11 | 011-bladebro-auto-update/ | Bladebro stays on the newest release that passed its checks | Complete |
| 12 | 012-browser-for-bots/ | A closed browser that a bot steers by command and by eye | Complete |
| 13 | 013-unlock-from-the-mac/ | The Mac unlocks the encrypted bots data after a restart | Complete |
| 14 | 014-disk-use/ | Smaller copies, a daily clean-up and no run on a full disk | Complete |
| 15 | 015-nightly-backup/ | A nightly encrypted backup that the Mac fetches | Draft |
| 16 | 016-engine-package/ | The bots use the loop engine through one front door | Complete |
| 17 | 017-bots-without-skilled/ | Each feature works or refuses early where Skilled is not there | Complete |
| 18 | 018-public-export/ | One script builds the public tree, proven in an empty container | Complete |
| 19 | 019-public-launch/ | The repository on GitHub, its first release and the way back | Draft |
| 20 | 020-cloud-agent-work/ | Ordinary agent work on the server, started and fetched from the Mac | In Progress |
| 21 | 021-same-extensions/ | A job copy gets the packages, hooks, plugins and extensions of the Mac checkout | Complete |
| 22 | 022-bots-tool-updates/ | The scheduled bots get the newest AI tools each day | In Progress |
| 23 | 023-vibe-plan-login/ | A Vibe bot on Linux runs on the Vibe plan | In Progress |
| 24 | 024-server-disk-care/ | Any bots server gets a cache limit, a disk check and a warning | Complete |
| 25 | 025-pi-bolt-for-bots/ | Pi-Bolt replaces plain Pi in the containers | In Progress |
| 26 | 026-code-scan-alerts/ | The open code scan alerts of the public repository are fixed or closed with a reason | In Progress |

### Phase Transition Rules

- Phases 001 to 007 are built at the same time in copies of the repository and land one at a time. Phase 009 holds that loop. Each phase MUST pass `validate.sh` before it closes
- What needs another phase waits for its landing: the image run of 005 for 001 and 004, the run of 006 with two images for 005 and the picture run in the image for 005
- The operator approved the build of all open work on 2026-12-26. A push, a release and a paid run still need their own yes
- The operator rents the server only after 001 to 007 are complete (decided 2026-12-25). It is a Contabo Cloud VPS 8 since 2026-12-27, because OVH is sold out in Europe. Until then Ubuntu runs in a virtual machine or on a GitHub runner
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-container-disk-warning | 002-private-access-guide | The host check refuses `overlay` | The host check cases pass |
| 002-private-access-guide | 003-backup-and-restore | None. The two do not touch | The guide links pass |
| 003-backup-and-restore | 004-jobs-without-systemd | A round trip between two Linux hosts repeats nothing | The backup cases and the container trial pass |
| 004-jobs-without-systemd | 005-docker-image | All job kinds run in a plain container | One hour with the stub executor |
| 005-docker-image | 006-upgrade-and-rollback-test | Data outlives the container | The recreate step of the image job |
| 006-upgrade-and-rollback-test | 007-linux-pictures | The drill passes both ways | The drill job is green |
| 007-linux-pictures | 008-ovh-server-test | Phases 001 to 007 are all complete, only then is the server rented | The recursive validation passes |
| 009-loop-build-and-landing | 008-ovh-server-test | Every landing, trial and whole suite of the loop is verified | `loop.cjs status` prints `"stop":"done"` |
| 009-loop-build-and-landing | 010-bladebro-linux-test | None. The test touches no file of the loop | `git status` shows no change of the test outside its folder |
| 010-bladebro-linux-test | 011-bladebro-auto-update | None. The updater changes the Bladebro skill and no file of the bots | `git show --stat` of its commit names only that skill |
| 011-bladebro-auto-update | 012-browser-for-bots | The updater is proven, so the mode `mcp-agent-browser` can share it | `011-bladebro-auto-update/scratch/review.md` ends with `COUNTS p0=0 p1=0` |
| 012-browser-for-bots | 013-unlock-from-the-mac | None. The lock needs the image of 005 and no browser | `git status` shows no change of 013 outside its files |
| 013-unlock-from-the-mac | 008-ovh-server-test | Every trial that needs no server passed, so the server test uses the encrypted folder | `013-unlock-from-the-mac/scratch/unlock-trial.txt` |
| 013-unlock-from-the-mac | 014-disk-use | None. The two share no file but the guide | `git show --stat` of its commit |
| 014-disk-use | 008-ovh-server-test | The disk phase is on `main`, so the server test runs with it | `014-disk-use/scratch/disk-trial.txt` |
| 008-ovh-server-test | 015-nightly-backup | The server test passed and the operator said yes to the build | `008-ovh-server-test/scratch/server-report.md` |
| 015-nightly-backup | 016-engine-package | None. The two share no file. The operator said yes to the build | The log of `016-engine-package/goal.md` |
| 016-engine-package | 017-bots-without-skilled | One command lists each engine file the bots need | `016-engine-package/scratch/cut-copy.txt` |
| 017-bots-without-skilled | 018-public-export | Each feature works or refuses by name before the run | `017-bots-without-skilled/scratch/without-skilled.txt` |
| 018-public-export | 019-public-launch | The exported tree works from nothing in an empty container | `018-public-export/scratch/fresh-start.txt` |
| 019-public-launch | 020-cloud-agent-work | None. The two share only guides. The build waits for its own yes | The log of `020-cloud-agent-work/goal.md` |
| 020-cloud-agent-work | 021-same-extensions | A real job works on the server and its commits come back | `020-cloud-agent-work/scratch/live-job.txt` |
| 021-same-extensions | 022-bots-tool-updates | None. The two share only the image and the guides | The log of `022-bots-tool-updates/goal.md` |
| 022-bots-tool-updates | 023-vibe-plan-login | The bots container on the server runs the new image | `022-bots-tool-updates/scratch/server.txt` |
| 023-vibe-plan-login | 024-server-disk-care | None. The two share only the guides | The log of `024-server-disk-care/goal.md` |
| 024-server-disk-care | 025-pi-bolt-for-bots | None. The two share only the guides | The log of `025-pi-bolt-for-bots/goal.md` |
| 025-pi-bolt-for-bots | 026-code-scan-alerts | None. The two share no file | `026-code-scan-alerts/implementation-summary.md` |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- Which container settings let the sandbox of every AI tool start? Phase 005 opens with a trial. A first try showed that plain Docker and HolyCode's call filter are both too tight for `bubblewrap`, and that it works with no call filter and an open `/proc`. Switching the filter off is not allowed, so a narrow one must be found.
- Which server to rent? Answered on 2026-12-27: the Contabo Cloud VPS 8 with 8 cores, 24 GB of memory and 300 GB of SSD, `008-ovh-server-test/scratch/server-report.md`.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Earlier hosting work**: See `../005-bots-refinement-research/022-cloud-hosting-build/spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

- Bots on a Linux server keep every safety rule they have today: approvals, sandboxes, hidden secrets and no open port.
- Phases 001 to 008 together meet the purpose above, and each can be built and undone alone.
<!-- /ANCHOR:requirements -->
