---
title: "Feature Specification: Software factory loop bots"
description: "Ready-made loop bots that take work from a ticket or a failing check to a reviewed pull request with speckit, sk-code and the other Skilled skills, easy to fit to a repo and easy to extend."
trigger_phrases:
  - "software factory phase parent spec"
  - "software factory loop bots"
  - "factory bots"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory"
    last_updated_at: "2026-12-22T05:30:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Planned phase 009 and added the component use check to phase 008"
    next_safe_action: "Check the probe logs of phase 002 and record the verdicts"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "487e56ae-d729-4644-967f-46367c3ebbee"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: phase-parent-spec | v2.3 -->

<!-- SPECKIT_LEVEL: 2 -->

# Feature Specification: Software factory loop bots

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-22 |
| **Branch** | `main` |
| **Parent Spec** | None, this packet sits directly in the `system-skilled-bots` track |
| **Parent Packet** | system-skilled-bots/007-software-factory |
| **Predecessor** | 006-ordered-keyword-hyphen-parity |
| **Successor** | None |
| **Handoff Criteria** | Each child passes strict validation before the next one starts |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The bots skill can run a file-defined bot on a schedule, a queue or an event, and Skilled already has workflows for planning, building and reviewing. Nothing joins them into a loop that takes a ticket or a failing check to a reviewed pull request. An operator who wants that today writes every bot by hand and has to work out the repo settings, the stop points and the limits alone.

### Purpose
Ship ready-made loop bots that do factory-style development with the Skilled skills, fit a repo through a small set of settings and serve as the pattern for new ones.

> **Phase-parent note:** This spec.md is the only authored document at the parent level. Detailed planning, tasks and decisions live in the child phase folders listed in the Phase Documentation Map below.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Four ready-made loop bots for the first version: ticket to pull request, CI and bug fixer, review and fix rotation, and upkeep.
- A fifth bot that checks design against running code, asked for by the operator on 2026-12-22.
- A sixth bot that compares code with the sk-code rules and finds rules that went stale, asked for by the operator on 2026-12-22.
- One easy way to fit a bot to a repo and one easy way to make more bots.
- A gate setting on each bot, with the plan and the pull request as the default stop points.
- Research first, over the web and public repositories that already do this.

### Out of Scope
- Merging a pull request without a person. The operator chose the pull request as a default stop point.
- Changes to the bots terminal app. Its design review is separate and none of its suggestions is approved.

### Files to Change

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `001-research-software-factory-loop-bots/research/` | Create | 001 | The ten-iteration research run and its synthesis |
| `002-factory-live-probe/probe-results.md` | Create | 002 | One verdict for each measured fact |
| `.skilled/skills/system-skilled-bots/runtime/factory/`, `scripts/factory.cjs` | Create | 003 to 009 | Profile, publisher, feeder, trackers, rules and setup, module by module as in `shared-contract.md` section 2 |
| `.skilled/skills/system-skilled-bots/assets/recipes/factory-*/` | Create | 005, 006, 008, 009 | The six bots |
| `.skilled/skills/system-skilled-bots/runtime/lib/` | Modify | 003, 006, 007 | One export, the locked start with its `BOT.md` key, the `workCommit` request key and the host job |
| `.skilled/skills/system-skilled-bots/runtime/tests/` | Modify | 003 to 009 | One suite per module, the fakes and the recipe tests |
| `.skilled/bin/bots.cjs`, `.skilled/commands/bots/` | Modify | 007 | `bots setup factory` and private recipe folders |
| The guides, catalog, playbook and changelog of `system-skilled-bots` | Modify | 005 to 009 | What shipped, version 1.1.0.0 with phase 007 and the next ones with phases 008 and 009 |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. The build phases are added after the research concludes.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-research-software-factory-loop-bots/ | Ten Sonnet 5.6 iterations on how to build, fit and extend the factory bots | Complete |
| 2 | 002-factory-live-probe/ | Scratch repository, one factory clone and live runs that decide go or no-go, the full speckit workflow as a second arm | Complete |
| 3 | 003-repo-profile-and-publisher/ | The repo profile reader and the publisher, tested without a model | Pending |
| 4 | 004-feeder-and-ticket-trackers/ | The feeder with ClickUp and GitHub issue adapters, tested against a stub bot | Pending |
| 5 | 005-ticket-review-upkeep-bots/ | Ticket to pull request bot, reviewer bot and one upkeep bot | Pending |
| 6 | 006-fixer-and-review-rotation/ | A work folder for a pull request branch, then the CI fixer and the review and fix rotation | Pending |
| 7 | 007-recipes-and-repository-fit/ | One setup command, the profile inside the repository, a host job for the feeder and a proof in a second repository | Pending |
| 8 | 008-design-parity-bot/ | A bot that compares running pages, screens and components with their Figma design, checks that approved components are used, repairs differences and hands over design, before and after side by side | Pending |
| 9 | 009-sk-code-alignment-bot/ | A bot that compares code with the sk-code rules, fixes drift and files stale rules as issues a person approves. Needs phases 003 to 005 only | Pending |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-research-software-factory-loop-bots | 002-factory-live-probe | The synthesis holds a design per bot, the profile, the gaps and the build order | `validate.sh` on 001 prints `RESULT: PASSED` |
| 002-factory-live-probe | 003-repo-profile-and-publisher | One verdict for each of P01 to P12, P01 is `go` and P10 is `go` or names the operator's choice of where the publisher key lives | `probe-results.md` holds 12 verdict rows |
| 003-repo-profile-and-publisher | 004-feeder-and-ticket-trackers | One hand-made `open` job, published twice in the scratch repository, leaves exactly one pull request | `scratch/live-publish.md` in 003 holds both outputs and the pull request count of 1 |
| 004-feeder-and-ticket-trackers | 005-ticket-review-upkeep-bots | With a stub bot, one cycle takes a ticket to `waiting`, `answer` approves it and the next cycle writes a publish job with a result | The case `ticket to pull request` in `factory-feeder.vitest.ts` passes |
| 005-ticket-review-upkeep-bots | 006-fixer-and-review-rotation | A planted defect gives one pull request comment with the verdict `changes-requested`, and the parser returns that finding | `scratch/live-proof.md` in 005 holds the run and the comment count of 1 |
| 006-fixer-and-review-rotation | 007-recipes-and-repository-fit | The recipe `factory-fix` passes its check, and one pull request had a planted defect found, fixed and cleared by a second review | `recipe-instantiate.cjs --check` prints `PASS: factory-fix`, and `scratch/live-proof.md` in 006 holds scenario L2 |
| 007-recipes-and-repository-fit | 008-design-parity-bot | The factory opened a pull request in a second repository, and the operator named the first project and Figma file for the parity bot | `scratch/second-repository-run.md` in 007 holds the pull request, and open question 1 in 008 has an answer |
| 008-design-parity-bot | 009-sk-code-alignment-bot | None from 008. Phase 005 is complete, and 009 may be built before 008 | `validate.sh` on 005 prints `RESULT: PASSED` |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- Answered by phase 001: phases 002 to 006 cover steps 0 to 9 of its build order and phase 007 covers steps 12 to 14. Steps 10 and 11 (a commit step and a diff guard inside the bots runtime) are not planned, because the publisher already does both.
- Does a cloud agent stage belong in this packet or in a later one? Phase 001 recommends later, for the build half after an approved plan.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
