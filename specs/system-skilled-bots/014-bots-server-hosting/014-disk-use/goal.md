---
title: "Goal: Disk use on the server"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "disk use on the server goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/014-disk-use"
    last_updated_at: "2026-12-27T11:20:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed the phase on local main"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-014-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Disk use on the server

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A server that runs bots for months does not fill its disk, and no unsaved work of a bot is lost to win that space.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | No copy with work in it is removed by a machine. When a check cannot answer, the copy stays. |
| D2 | The clean-up judges only copies a bot made, and only by the rules of the reaper that exists. |
| D3 | With no new key in `bots/config.json` a copy is whole, as before. The floor for free space is 5 GB. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] The `left-out` cases of `tests/isolation.vitest.ts` pass: a changed, a new and a committed file in a left-out folder each keep the copy. Evidence: both whole suites on 7a204689952.
- [x] A case of the factory commit shows that no left-out file is deleted. Evidence: `left-out` cases of `tests/factory-commit-build.vitest.ts`.
- [x] `bash .skilled/bin/tests/worktree-reaper.test.sh` exits 0 with cases for `--only` and for a hidden change. Evidence: 190 passed, 0 failed.
- [x] In a container with a small disk a run ends as `disk-low` and makes no copy, `scratch/disk-trial.txt`. Evidence: part 1, exit 4 and 0 copies.
- [x] A lean copy of this repository takes at most 1.2 GB, `scratch/disk-trial.txt`. Evidence: 266 MB without `specs`.
- [x] `npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` prints no failed test on macOS and on Linux, both on one commit. Evidence: 7a204689952, Mac 6696 and Linux 6680 passed, 0 failed.
- [x] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/014-disk-use --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|---|---|---|
| Approval of the build | Done | The operator chose "Yes, build it (Recommended)" on 2026-12-27, for local main only |
| Trial of lean copies | Done | 3.5 GB became 1.0 GB in 7 seconds on git 2.54 |
| Build | In progress | The clean-up part is built in its own clone and under review. The lean copies are still being built. Nothing has landed |
| Clean-up, review 2 | Repaired, not reviewed | Review 2 of 2026-12-27 found no P0 and one P1, a partial run record that did not hold its copy. It and five P2 are repaired in the integration copy, with the guide text. The lead also moved the daily stamp into the folder of each repository, because several can share one state root |
| Both parts merged | In review | On 2026-12-27 the lean copies went onto the clean-up part in the integration copy without a conflict, both type checks pass and the 29 disk cases pass. The guide, the changelog v1.6.0.0 and the version stand there too. Nothing is on `main` |
| Small-disk trial | Passed but for one check | A 3 GB disk is refused `disk-low` and no copy is made. A whole copy takes 3.4 GB and 16 seconds, a lean one without `specs` 266 MB and 4 seconds. The reaper keeps a copy with a changed left-out file. After that file was removed again it still read the copy as changed, cause not looked into |
| Repairs after the last reviews | In review | Both reviews of 2026-12-27 found no P0. The open check of the trial had a real cause: git calls a link to an ignored folder untracked, so the reaper kept every finished copy. It now lets go of such a link, and the emptied copy went away in `scratch/disk-trial.txt`. A file behind a linked instruction file stays in a lean copy, an absent left-out submodule is no longer called deleted. Integration copy commit 55ea175fac7, nothing is on `main` |
| Landed | Done | Commit cbedd128d3b on local `main`, not pushed. Its code is the tested commit 7a204689952. Only doc versions, two generated route manifests and the wording of the changelog differ. The Linux suite first failed one case that made a commit without a git identity, repaired before that run |
| On the rented server | Runs | The server runs the same code since 2026-12-27, 15:33, and its image check exited 0 |

### Deviations and findings

| Item | Note |
|---|---|
| Delegates need no setting | A cloud delegate works in the clone of its vendor, so the setting for hidden changes does nothing there |
| No new field in the run record | The setting that shows hidden changes does nothing on a whole copy, so every git call on a copy can carry it. A killed run then needs no note that its copy was lean |
| The factory commit | It reads its parent into a fresh index, so left-out files would look deleted. This was not in the first design |
| Two faults the lead found in the clean-up part | A live lease of the running bot holds its own older copies, so a server with one bot never cleans up. A run without its own copy is not refused on a full disk. Both go into the repair round |
| Left as they are: links in a lean copy | Rare. A crafted tree can still create empty folders outside the copy. A link that ends in `/.` or `/` after a file keeps that file for nothing. Names that differ only in case, or that are no UTF-8, can keep the wrong file |
| Left as they are: the reaper | It keeps a finished copy when a provisioned link has a space or a quote in its path, and a finished wrapper copy with such a link. It lets go of a link at `specs/` or `.state` that leads to the main checkout, whose content stays. Runs that start at the same millisecond each day judge the same copy first |
| Left as they are: tests and guide | No case covers a clean-up without any bot copy, or that the terminal app calls the helper that clears the page. The guide names no vault form for the screen command of the image and tests Tailscale one step before its firewall lines |
| Parts of copies after a hard kill | A hard kill while git makes a copy leaves a part of it behind. `bots host trees` names it and the clean-up keeps it, because it cannot prove that it holds no work, `../008-ovh-server-test/scratch/server-report.md` |
<!-- /ANCHOR:log -->
