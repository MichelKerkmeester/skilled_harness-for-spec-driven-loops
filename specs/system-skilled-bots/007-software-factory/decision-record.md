---
title: "Decision Record: Software factory loop bots"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "007-software-factory operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory"
    last_updated_at: "2026-12-22T05:26:43.751Z"
    last_updated_by: "decision-record-writer"
    recent_action: "Recorded operator decisions"
    next_safe_action: "Review the recorded operator decisions"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "decision-record-writer"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Decision Record: Software factory loop bots

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | The first version ships four ready-made loop bots: ticket to pull request, CI and bug fixer, review and fix rotation, and upkeep. | Not stated. | None | spec.md |
| Q002 | Each factory bot carries its own gate setting, with the plan and the pull request as the default stop points. | Not stated. | None | spec.md |
| Q003 | The first version reads tickets from both ClickUp and GitHub issues. | Not stated. | None | 004-feeder-and-ticket-trackers |
| Q004 | Only the ticket bot stops for plan approval. The CI fixer and upkeep bot go straight to a pull request, and the rotation asks only when a protected path is touched. | Not stated. | None | 005-ticket-review-upkeep-bots |
| Q005 | The publisher uses a GitHub App. | Not stated. | None | 003-repo-profile-and-publisher |
| Q006 | The plan includes a live probe with the basic bot run and the full speckit workflow, and the operator is asked again before the scratch repository is created. | Not stated. | None | 002-factory-live-probe |
| Q007 | One serial clone, no repository secrets for bot code in CI, no Codex full access as a fallback and no factory without CI (D4, D5, D6, D8). | Not stated. | None | shared-contract.md |
| Q008 | The planned limits (D7). | Not stated. | None | shared-contract.md |
| Q009 | The publisher may push branches of the bot branch pattern without asking each time, never the base branch and never with force (D11). | Not stated. | None | 003-repo-profile-and-publisher |
| Q010 | The profile is its own committed file, `bots/factory.json`. | Not stated. | None | 007-recipes-and-repository-fit |
| Q011 | Phase 006 stays one phase. | Not stated. | None | 006-fixer-and-review-rotation |
| Q012 | Phase 002 may start and create the private scratch repository. The tracker lists and the first paid run are asked again. | Not stated. | None | 002-factory-live-probe |
| Q013 | The factory work happens in a git worktree. | Not stated. | None | 002-factory-live-probe |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:af92fce5-4033-43d8-bc48-d2fec6e61c2f:toolu_01BhggGq3izdCCgPr48QBpHj:1 -->

Question:
```text
Which loop bots should the first version ship as ready-made examples? The rest can follow once these work.
```

Options:
```text
Ticket to pull request (Recommended)
CI and bug fixer (Recommended)
Review and fix rotation
Upkeep bots
```

Answer:
```text
Ticket to pull request (Recommended), CI and bug fixer (Recommended), Review and fix rotation, Upkeep bots
```

### Q002
<!-- source: claude:af92fce5-4033-43d8-bc48-d2fec6e61c2f:toolu_01BhggGq3izdCCgPr48QBpHj:2 -->

Question:
```text
Where should a factory bot stop and wait for you?
```

Options:
```text
Plan and pull request (Recommended)
Pull request only
Set per bot
```

Answer:
```text
Set per bot
```

### Q003
<!-- source: claude:90493975-8c1e-4f65-9ef2-a4ecc2d469bf:toolu_01FZBpfGR1GvnxfRrGr78BWb:0 -->

Question:
```text
The factory research is finished and I'm about to plan the build phases. Which tracker should the first ticket-to-pull-request bot read its tickets from?
```

Options:
```text
ClickUp (Recommended)
GitHub issues
Both from the start
```

Answer:
```text
Both from the start
```

### Q004
<!-- source: claude:90493975-8c1e-4f65-9ef2-a4ecc2d469bf:toolu_01FZBpfGR1GvnxfRrGr78BWb:1 -->

Question:
```text
Which software factory bots should stop and wait for you to approve a plan? You chose a setting per bot, with plan and pull request as the default. You always merge yourself.
```

Options:
```text
Ticket bot only (Recommended)
All four bots
Ticket and upkeep bots
```

Answer:
```text
Ticket bot only (Recommended)
```

### Q005
<!-- source: claude:90493975-8c1e-4f65-9ef2-a4ecc2d469bf:toolu_01FZBpfGR1GvnxfRrGr78BWb:2 -->

Question:
```text
The software factory has a publisher program that pushes bot branches and opens pull requests. Which GitHub identity should it use?
```

Options:
```text
GitHub App (Recommended)
Separate bot account
Your own account
```

Answer:
```text
GitHub App (Recommended)
```

### Q006
<!-- source: claude:90493975-8c1e-4f65-9ef2-a4ecc2d469bf:toolu_01FZBpfGR1GvnxfRrGr78BWb:3 -->

Question:
```text
The first build step is a live test of the factory design: a scratch GitHub repository, a test ticket list and a small number of real Codex and Claude runs. May the plan include that?
```

Options:
```text
Yes, with both tests (Recommended)
Yes, basic run only
No live runs yet
```

Answer:
```text
Yes, with both tests (Recommended)
```

### Q007

Question:
```text
The software factory plan rests on four safety defaults you have not confirmed: one factory clone with one run at a time, no repository secrets for bot code in CI, never giving Codex full access as a fallback, and refusing repositories that have no CI. Do you confirm them?
```

Options:
```text
Confirm all four (Recommended)
Allow repositories without CI
Plan parallel runs now
```

Answer:
```text
Confirm all four (Recommended)
```

### Q008

Question:
```text
Which limits should the software factory start with? They are settings per repository and can be raised later.
```

Options:
```text
The planned limits (Recommended)
12 runs a day
3 runs a day
```

Answer:
```text
The planned limits (Recommended)
```

### Q009

Question:
```text
May the factory's publisher push bot branches without asking you each time? It would only push branches that match the repository's bot branch pattern, never the base branch and never with force.
```

Options:
```text
Yes, that pattern only (Recommended)
Scratch repository only
Ask me every time
```

Answer:
```text
Yes, that pattern only (Recommended)
```

### Q010

Question:
```text
Where should a repository keep its factory settings from phase 007 on: in their own file bots/factory.json, or as a block inside bots/config.json?
```

Options:
```text
Own file (Recommended)
Block in config.json
```

Answer:
```text
Own file (Recommended)
```

### Q011

Question:
```text
Phase 006 of the software factory holds two things: a small change to the shared bots runtime that lets a bot work at a given commit, and the fixer bot with its review rotation. Should I split it into two phases?
```

Options:
```text
Keep one phase (Recommended)
Split it in two
```

Answer:
```text
Keep one phase (Recommended)
```

### Q012

Question:
```text
May I start phase 002, the live test? It creates the private GitHub repository MichelKerkmeester/skilled-factory-probe with a copy of the Skilled tree and changes nothing under .skilled/. I ask again before making tracker lists and before the first paid run.
```

Options:
```text
Yes, create it (Recommended)
Not yet
```

Answer:
```text
Yes, create it (Recommended)
```

### Q013

Question:
```text
Where should the software factory work happen in this repository, starting with the evidence files of the live test?
```

Options:
```text
A) Create a git worktree (Recommended)
B) Work on current branch
```

Answer:
```text
A) Create a git worktree (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
