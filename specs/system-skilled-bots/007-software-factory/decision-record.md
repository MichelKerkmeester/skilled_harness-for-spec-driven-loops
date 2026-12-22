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
| Q014 | Three GitHub test issues now, and the operator makes the ClickUp list now. | Not stated. | None | 002-factory-live-probe |
| Q015 | The nine paid probe runs may start, with a stop at 14. | Not stated. | None | 002-factory-live-probe |
| Q016 | The `figma` server is turned off in the operator's Codex config for the probe. | Not stated. | None | 002-factory-live-probe |
| Q017 | The design parity bot joins this packet as phase 008. | Not stated. | None | spec.md |
| Q018 | A parity fix arrives as a separate pull request into the person's branch. | Not stated. | None | 008-design-parity-bot |
| Q019 | The live check runs the branch's code on this Mac first. A deployed preview is not in the first version. | Not stated. | None | 008-design-parity-bot |
| Q020 | Pictures and the report go on the ClickUp task, with attachment links that open without an account accepted. | Not stated. | None | 008-design-parity-bot |
| Q021 | The first version also checks contrast, visible focus and overflow at one narrower and one wider width, as report only. | Not stated. | None | 008-design-parity-bot |
| Q022 | The sk-code alignment bot is phase 009 of this packet. | Not stated. | None | 009-sk-code-alignment-bot |
| Q023 | An outdated sk-code rule is changed only after the operator approved it. Code fixes go straight to a pull request. | Not stated. | None | 009-sk-code-alignment-bot |
| Q024 | The alignment bot proposes sk-code changes in Skilled only. In other repositories it fixes code and reports outdated rules. | Not stated. | None | 009-sk-code-alignment-bot |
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

### Q014
<!-- source: claude:167dff53-7c46-4c5c-86fb-c83c3229a637:toolu_019N6qKQLt4PtimBtHycR2nn:0 -->

Question:
```text
Software factory live test, tracker lists (ASK-2): may I create three test issues in the private repository MichelKerkmeester/skilled-factory-probe, and will you create a ClickUp list named "Factory probe" with the statuses ready, working, waiting, review, failed and done and the same three tickets? The ClickUp list is only needed in phase 004. No token is needed now.
```

Options:
```text
Issues now, ClickUp later (Recommended)
Yes to both now
No test tickets
```

Answer:
```text
Yes to both now
```

### Q015
<!-- source: claude:167dff53-7c46-4c5c-86fb-c83c3229a637:toolu_019N6qKQLt4PtimBtHycR2nn:1 -->

Question:
```text
Software factory live test, first paid run (ASK-3): the free sandbox checks passed. Tests and validation run, and commits, network and writes to the job file are refused. May I start the paid runs? Nine bot runs are planned on your Codex and Claude logins, and I stop at 14. Four are short Codex runs on gpt-6-luna and one is a Claude run on claude-opus-4-8, up to 15 minutes each. Four are full speckit Codex runs, up to 60 minutes each. That is at most 315 minutes. The money cost is unknown. I also put two harmless test values in the bots vault, one of them in your login keychain, and remove both at the end. If macOS shows a keychain dialog, choose Deny. You start each run yourself from a plain terminal with a command I give you.
```

Options:
```text
Yes, start them (Recommended)
Only the five short runs
Not yet
```

Answer:
```text
Yes, start them (Recommended)
```

### Q016
<!-- source: claude:167dff53-7c46-4c5c-86fb-c83c3229a637:toolu_019N6qKQLt4PtimBtHycR2nn:2 -->

Question:
```text
Your own Codex config has one enabled connector server, figma, which is not logged in. The factory refuses to run while a bot can reach a connector, so that check will fail. May I set enabled = false for figma in ~/.codex/config.toml before the runs?
```

Options:
```text
Yes, turn it off (Recommended)
Leave it on
```

Answer:
```text
Yes, turn it off (Recommended)
```

### Q017

Question:
```text
Which spec folder should this session's work use, including the new Figma to code parity bot you just asked for? The software factory packet specs/system-skilled-bots/007-software-factory now lives in the worktree, so the hook no longer finds it on main.
```

Options:
```text
A) specs/system-skilled-bots/007-software-factory (Recommended)
B) specs/system-skilled-bots/008-design-parity-bot
C) specs/system-skilled-bots/007-software-factory/008-design-parity-bot
D) Skip
```

Answer:
```text
A) specs/system-skilled-bots/007-software-factory (Recommended)
```

### Request for phase 008

Messages of 2026-12-22, word for word:
```text
btw I also want to create these bots / loop

A bot focused purely on checking UI/UX and mainly Figma design / company to Code parity, thats really great at checking live with designs both whole pages, screens and also figma components to code component and make sure its alligned>

It should always in handover to human give a before vs after side by side comparison, his findings and hwat he changed and how it looked
```
```text
it will be triggered on command or when a marked clickup task is set to rdy for code review
```

### Q018
<!-- source: claude:c4ee49bc-8f6a-4edf-b0dc-ec0783892fd2:toolu_01G3VUXTFUuoxQB5cgtHdW7u:1 -->

Question:
```text
Design parity bot (phase 008): when it finds differences on a branch that belongs to a person, how should its fix arrive?
```

Options:
```text
Separate pull request (Recommended)
Push onto the branch
Report only
```

Answer:
```text
Separate pull request (Recommended)
```

### Q019
<!-- source: claude:c4ee49bc-8f6a-4edf-b0dc-ec0783892fd2:toolu_01G3VUXTFUuoxQB5cgtHdW7u:2 -->

Question:
```text
Design parity bot (phase 008): what should it open when it checks the live screens against Figma?
```

Options:
```text
Branch code on this Mac (Recommended)
Also a deployed preview
```

Answer:
```text
Branch code on this Mac (Recommended)
```

### Q020
<!-- source: claude:c4ee49bc-8f6a-4edf-b0dc-ec0783892fd2:toolu_01G3VUXTFUuoxQB5cgtHdW7u:3 -->

Question:
```text
Design parity bot (phase 008): where should the design, before and after pictures live? ClickUp attachment links open without an account unless the workspace setting 'Private Attachment Links' is on, and research found it is off by default. Unreleased designs would sit behind such links.
```

Options:
```text
ClickUp, private links on (Recommended)
ClickUp, open links accepted
ClickUp and pull request
```

Answer:
```text
ClickUp, open links accepted
```

### Q021
<!-- source: claude:c4ee49bc-8f6a-4edf-b0dc-ec0783892fd2:toolu_01G3VUXTFUuoxQB5cgtHdW7u:4 -->

Question:
```text
Design parity bot (phase 008): you asked for UI/UX checks, and the current design only compares values with Figma. Should the first version also check contrast, visible keyboard focus and overflow at one narrower and one wider screen width?
```

Options:
```text
Yes, report only (Recommended)
No, Figma parity only
Yes, and fix them
```

Answer:
```text
Yes, report only (Recommended)
```

### Request for phase 009

Message of 2026-12-22, word for word:
```text
I also want specialized bot loop thst checks repo vodebase against its sk code related modes and checks if code is alligned or that sk code mode itself needs updating so its more actively maintained and up to date, idk if this fits in existing planned bot loops
```

### Q022

Question:
```text
Where should the plan for the new sk-code alignment bot live? It checks code against the sk-code modes, and checks whether those modes are outdated.
```

Options:
```text
C) New phase 009 (Recommended)
A) Add to phase 005
B) New separate packet
D) Skip
```

Answer:
```text
C) New phase 009 (Recommended)
```

### Q023
<!-- source: claude:d5c856d6-1d72-4a51-89bc-7c47c1b9d4ed:toolu_01CUULHmUthtPCWLbwKjK6w2:1 -->

Question:
```text
When the bot finds that an sk-code rule itself is outdated, what may it do? Other bots and sessions follow these rules.
```

Options:
```text
Ask, then pull request (Recommended)
Straight to pull request
Report only
```

Answer:
```text
Ask, then pull request (Recommended)
```

### Q024
<!-- source: claude:d5c856d6-1d72-4a51-89bc-7c47c1b9d4ed:toolu_01CUULHmUthtPCWLbwKjK6w2:2 -->

Question:
```text
Which repositories should the first version of the sk-code alignment bot support? Other repositories carry a copy of sk-code, so a rule edit there can be lost at the next Skilled update.
```

Options:
```text
Skilled first, others report (Recommended)
Skilled only
Full support everywhere
```

Answer:
```text
Skilled first, others report (Recommended)
```

### Request for the component check in phase 008

Messages of 2026-12-22, word for word:
```text
For the design code review one it should also check codebase and check if devs used correct code component or that rhey made unneeded isolated instance
```
```text
As we see mistakes ui wise in existing approved components a lot
Over time
Becausw of bad component usage
```

<!-- /ANCHOR:operator-answers-verbatim -->
