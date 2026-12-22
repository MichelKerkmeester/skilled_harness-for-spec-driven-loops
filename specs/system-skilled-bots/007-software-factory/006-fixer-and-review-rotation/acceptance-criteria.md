---
title: "Acceptance Criteria: Phase 6: fixer-and-review-rotation"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "fixer and review rotation acceptance"
  - "factory work commit acceptance"
  - "factory fixer shared attempt count"
  - "bot run at a pull request head"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/006-fixer-and-review-rotation"
    last_updated_at: "2026-12-22T06:14:22Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-fixer-and-review-rotation"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Acceptance Criteria: Phase 6: fixer-and-review-rotation

<!-- SPECKIT_LEVEL: 3 -->

<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-skilled-bots/007-software-factory/006-fixer-and-review-rotation
**Level:** 3
**Status:** Draft
**Date:** 2026-12-22
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Test files are in `.skilled/skills/system-skilled-bots/runtime/tests/`.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a full commit id, When a request is built and read back, Then it holds `workCommit`, and a short id, an upper-case id and a branch name are each refused as `request-field-invalid` with detail `workCommit` | `request-record.vitest.ts` | Unmet | - | - |
| AC-002 | REQ-001 | Given a request text stored before the key existed, When it is read, Then it is accepted, a request built without the key has the same fields as before, and a resume with the key is refused as `resume-work-commit-invalid` | `request-record.vitest.ts` | Unmet | - | - |
| AC-003 | REQ-002 | Given a queued request with the key, When it is drained, retried after a crash, deferred or recovered, Then each run starts at the same commit | `queued-run.vitest.ts` | Unmet | - | - |
| AC-004 | REQ-003 | Given a commit that is not HEAD and a `post-checkout` hook in the clone, When the tree is made, Then its HEAD is that commit, its branch matches `worktrees/NNN-bot-<id>`, its base commit is that commit and the hook did not run | `isolation.vitest.ts` | Unmet | - | - |
| AC-005 | REQ-004 | Given branches that edit `bots/<id>/BOT.md`, `bots/<id>/AGENTS.md` or `bots/config.json`, When each runs at its commit, Then definition digest, approval key, posture, command line and prompt equal those of the control run | The comparison in `isolation.vitest.ts`, and scenario L4 in `scratch/live-proof.md` | Unmet | - | - |
| AC-006 | REQ-005 | Given a branch that changes the root `AGENTS.md` or another listed instruction file, also by a rename or in another letter case, When a run is asked for, Then it is refused as `worktree-refused` with `work-commit-instructions` and the path, the stub never ran and no tree or branch is left | `isolation.vitest.ts` | Unmet | - | - |
| AC-007 | REQ-006 | Given an absent commit, an unrelated commit, shared isolation, `deliver: pull-request` or a cloud delegate, When a run is asked for, Then it is refused as `worktree-refused` with the matching `work-commit-` word and no tree is made at HEAD | `isolation.vitest.ts` and `queued-run.vitest.ts` | Unmet | - | - |
| AC-008 | REQ-007 | Given a run parked at a work commit, When it is answered, Then the resume works in the same tree with its edits and records the same commit, and a killed run's record holds the commit and names the tree as kept | `isolation.vitest.ts` | Unmet | - | - |
| AC-009 | REQ-007 | Given a run record written before the field existed, When it is read, shown or resumed, Then it behaves as before | `run-record.vitest.ts` and `isolation.vitest.ts` | Unmet | - | - |
| AC-010 | REQ-008 | Given a clean tree, a changed tree and a tree with linked folders, When a run ends or the feeder releases the tree, Then the clean one is gone with its branch, the changed one stays until its release, the linked folder is whole and a branch that moved is kept | `isolation.vitest.ts` | Unmet | - | - |
| AC-011 | REQ-009 | Given a pull request head that the clone lacks, When the feeder prepares a run, Then the commit is in the clone under a private ref, the clone is still on the base with an unchanged git config and no git argument holds a token | `factory-work-folder.vitest.ts` | Unmet | - | - |
| AC-012 | REQ-009 | Given a pull request whose head repository is a fork, When a cycle runs, Then nothing is fetched, no run starts and the item says `fork-head` | `factory-fix-rule.vitest.ts` | Unmet | - | - |
| AC-013 | REQ-010 | Given one repair for a failed check and one for findings on the same pull request, When a third cause appears, Then no request is queued and the item ends as `fix-attempts-spent` with one comment, which says that the last head has no review when it has none | `factory-fix-rule.vitest.ts` | Unmet | - | - |
| AC-014 | REQ-010 | Given a kill after the count was stored and before the request was queued, When the feeder starts again, Then one request exists and the count is still 1 | `factory-fix-rule.vitest.ts` | Unmet | - | - |
| AC-015 | REQ-011 | Given a person's push before a run, during a run or while a question is open, When the feeder or the publisher reads the head, Then nothing is pushed, the resume is not drained and the item ends as `person-pushed` | `factory-work-folder.vitest.ts`, and scenario L3 in `scratch/live-proof.md` | Unmet | - | - |
| AC-016 | REQ-012 | Given a finished fix with a linked `node_modules`, When it is published, Then the pull request's branch gains one commit whose parent is the work commit, it holds only the bot's edits and the push was not forced. A tree on another branch is `refused:git-pointer` and a replaced link `refused:link-replaced` | `factory-work-folder.vitest.ts` | Unmet | - | - |
| AC-017 | REQ-012 | Given a fix that skips, deletes or renames a test, When it is published, Then the job ends as `refused:<rule>`, nothing is pushed and no further run starts | `factory-work-folder.vitest.ts` | Unmet | - | - |
| AC-018 | REQ-012 | Given a fix that changes a protected path with no entry in the profile's `allowedPaths`, When a person approved a question naming that exact path, Then it is published. A second path that is neither protected nor covered still ends the job `refused:path-not-allowed`. Without the approval the job ends `not-approved`, and with another path or for a file under `.github/workflows/` it ends `refused:protected-path` | `factory-work-folder.vitest.ts` | Unmet | - | - |
| AC-019 | REQ-013 | Given the shipped recipes, When the recipe check runs, Then it prints `PASS: factory-fix`, and the filled definition names `isolation: worktree`, `timeoutSeconds: 3600` and no secret, grant or bypass | `node .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs --check` and `recipe-gate.vitest.ts` | Unmet | - | - |
| AC-020 | REQ-014 | Given the scenario list and the cap of 10 model runs, When the operator is asked, Then the answer and its time are stored before the first live run | `scratch/live-proof.md` | Unmet | - | - |
| AC-021 | REQ-014 | Given the scratch repository, When L1 to L4 run, Then a broken test is fixed on the same pull request, a third attempt starts no run, a planted defect is found, fixed and cleared, and the number of model runs is 10 or less | `scratch/live-proof.md` | Unmet | - | - |
| AC-022 | REQ-015 | Given two reviews that name one defect on another line, with another severity or another letter case, When their keys are compared, Then they are equal, and a blocking finding that was there before the fix ends the item as `finding-survived` | `factory-fix-rule.vitest.ts` | Unmet | - | - |
| AC-023 | REQ-016 | Given a pull request that adds a file, When the reviewer runs, Then its working folder holds that file at the reviewed head, its sandbox is read-only and its tree is gone afterwards | `factory-fix-rule.vitest.ts`, and scenario L2 in `scratch/live-proof.md` | Unmet | - | - |
| AC-024 | REQ-017 | Given a result of `flaky`, `no-change`, `blocked` or `gave-up`, or a check that ended as `startup_failure`, When the feeder handles it, Then nothing is pushed, one comment names the reason and the rule proposes no further run for the item. A job `refused:pull-request-closed` ends the item as merged or closed after a read of the pull request | `factory-fix-rule.vitest.ts` | Unmet | - | - |
| AC-025 | REQ-018 | Given a kept tree with and without a work commit, When `bots runs show` prints it, Then only the first names the commit, the golden outputs stay as they are and the terminal screen's tests pass unedited | `run-history.vitest.ts`, `cli-golden-output.vitest.ts` and `cargo test` in `runtime/bots-tui` | Unmet | - | - |
| AC-026 | REQ-019 | Given a published fix, a refused fix and a kill in the middle of a release, When the next cycles run, Then the first tree is gone at once, the second goes when its pull request closes and the third release is finished | `factory-work-folder.vitest.ts` | Unmet | - | - |
| AC-027 | REQ-020 | Given the changed behavior, When the documents of the scope table are read, Then each states it and no document still says that a bot tree always starts at HEAD | `rg -ln 'workCommit\|work-commit-\|factory-fix'` over those files prints each one | Unmet | - | - |
| AC-028 | REQ-021 | Given the two recipes and a run at a work commit, When the runtime lines and the run commands are read, Then they name `cli-claude-code` for the reviewer and `cli-codex` for the fixer, the Codex command carries `--ignore-rules`, `--ignore-user-config` and `web_search="disabled"`, a bot on another CLI is refused as `launch-unlocked` and the first log event of each live review names no connected server | The `rg` checks of T022 and T023, `isolation.vitest.ts`, the refused CLI in `factory-host-check.vitest.ts` and scenario L2 in `scratch/live-proof.md` | Unmet | - | - |
| AC-029 | REQ-022 | Given a file planted in an ignored folder of the clone that a bot tree links, When the feeder prepares a fix run, Then the file is gone before the tree is made and the drain got the runtime tree as `skilledTree` | `factory-fix-rule.vitest.ts` | Unmet | - | - |
| AC-030 | REQ-010 | Given a head made by the second fix, with no failed check and no review record of its own, When a cycle runs, Then the fix rule does not end the item, the older head's findings are not applied to it and the review rule reviews it. A P0 or P1 in that review ends the item and queues no fix | `factory-fix-rule.vitest.ts` | Unmet | - | - |
| AC-031 | REQ-013 | Given the `factory-fix` body, When the quality gate leads to an edit, Then the body orders the test, lint and build step again, and in each live fix run that changed source the last test command comes after the last source edit | The `rg` check of T022 and `scratch/live-proof.md` | Unmet | - | - |
| AC-032 | REQ-023 | Given a head whose last check never ends and a head without a check, each with a blocking finding in its review, When a cycle runs before and after the wait, Then nothing starts before it and one fix starts after it. A head whose check failed gets its fix with no review run before it | `factory-fix-rule.vitest.ts` | Unmet | - | - |
| AC-033 | REQ-013 | Given the `factory-fix` body, When it is read, Then it orders no note in the packet, runs the quality gate from the working folder with `--files`, counts its exit 0, 2 and 4 as passed, asks for the same mistake elsewhere in the pull request and skips the session steps of `AGENTS.md` | The `rg` checks of T022 | Unmet | - | - |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

Nothing is built yet, so no criterion has evidence.
<!-- /ANCHOR:closure -->
