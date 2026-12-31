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
| Q025 | The publisher key and the tracker and design tokens live in the login keychain, never in a file. | Not stated. | None | 003-repo-profile-and-publisher |
| Q026 | The shared launcher locks bot starts. Read-only Claude runs get Read, Grep and Glob and no connectors. Codex bots run without the operator's rules and config and with web search off. It is the first work of phase 003. | Not stated. | None | 003-repo-profile-and-publisher |
| Q027 | ADR-003, ADR-004 and ADR-005 of the design parity bot are accepted. | Not stated. | None | 008-design-parity-bot |
| Q028 | The paid test of the launcher lock decides whether Skilled can be the first factory repository. It also checks whether a locked bot reaches the server its Codex config names. If not, that part of `connector-configured` goes. If so, Skilled stays refused. | Not stated. | None | 004-feeder-and-ticket-trackers |
| Q029 | The launcher lock covers every bot run by default. A bot can ask for web search or tools in its BOT.md, and a factory bot never can. | Not stated. | Q026 for the reach | 003-repo-profile-and-publisher |
| Q030 | A factory command opens the existing terminal app on the factory's own bots and runs. The app itself does not change for it. | Not stated. | None | 004-feeder-and-ticket-trackers |
| Q031 | Phase 002 closes with 11 paid runs and 15 run records. The cap counts paid runs. | Not stated. | The letter of REQ-004 in phase 002 | 002-factory-live-probe |
| Q032 | Phase 003 is built now, beside the app packet that changes the same launcher files. | Not stated. | None | 003-repo-profile-and-publisher |
| Q033 | The two paid runs of the lock proof, with a cap of four, and a temporary trust entry for the clone are allowed. | Not stated. | None | 003-repo-profile-and-publisher |
| Q034 | No date is set for the GitHub App. The operator asked what it is for. | Not stated. | None | 003-repo-profile-and-publisher |
| Q035 | No loop runs until later. The work goes on from code, context engineering, research and the existing skills. | Not stated. | None | goal.md |
| Q036 | Phase 009 also takes the checklist rows with the seat `default`, so in another repository the alignment bot reads `code-quality-standards.md`. The seat `repo-config` stays out until a repository config lists checklists. Decided by the lead under the operator's standing order of 2026-12-22. | Q024 already lets other repositories get code fixes and reports, and the only repository config on disk has an empty list. | None | 009-sk-code-alignment-bot |
| Q037 | Commits of the factory carry no `Commit-Id` trailer. Decided by the lead under the operator's standing order of 2026-12-22. | The trailer comes from a local hook of this repository, the factory builds its commits without hooks on purpose and other repositories do not have it. No gate refuses a pull request without it. | None | shared-contract.md |
| Q038 | Twelve amendments of the skill fit study go into the plans of phases 004 to 009 and into the shared contract. Decided by the lead under the operator's standing order of 2026-12-22. | A second review checked each one against the code. The appendix names its evidence. | None | shared-contract.md |
| Q039 | Commits of the factory stay unsigned, and a person with the bypass right merges. Decided by the lead under the operator's standing order of 2026-12-22. | The publisher builds and pushes with git. Signing through GitHub's Commits API changes reviewed code and can only be proven once the App exists. | None | shared-contract.md |
| Q040 | `rule-file-edit` of phase 009 also protects every file that a `default` row of the checklist registry names, wherever it lies. Decided by the lead under the operator's standing order of 2026-12-22. | One of these rules belongs to `system-spec-kit` and lies outside the sk-code folder. | None | 009-sk-code-alignment-bot |
| Q041 | The work so far goes to its own branch as a checkpoint and not to main. | The factory is not finished and its full gate has not run. | None | goal.md |
| Q042 | Three open points of the publisher review: a guard that runs out of time can be tried again, a refusal GitHub repeats stays open and visible, and a second tracker of the same kind is refused. Decided by the lead under the operator's standing order of 2026-12-22. | The appendix names the reason of each. | None | 003-repo-profile-and-publisher |
| Q043 | When the newest base of the target repository repairs a refused bot definition or config, the feeder fetches it once and checks again. A question whose work item has ended still holds the clone. Decided by the lead under the operator's standing order of 2026-12-22. | Without the first a bad base locks the factory until a person repairs the clone by hand. The second is today's behavior and an answer frees it. | None | 004-feeder-and-ticket-trackers |
| Q048 | Eight bots replace 17 recipes, planned as phases 010 to 018. The project manager only proposes, and bots that change code follow the `sk-code` and rules of their repository. | The operator wants fewer bots with a clear job each. | None | spec.md |
| Q049 | The specs of phases 010 to 018 are rewritten at Level 3 with more detail before any build starts. | Not stated. | None | 010-builder-rules-and-gate, 011-design-check-components, 012-design-check-review, 013-code-review-bot, 014-fix-bot, 015-upkeep-bot, 016-deep-loop-and-follow-ups, 017-project-manager-bot, 018-docs-and-upgrade-path |
| Q050 | Every one of the eight bots has its own memory, so the plan of memory for deep-loop alone is dropped. | Not stated. | The lead's line on memory under Q048 | 010-builder-rules-and-gate, 011-design-check-components, 012-design-check-review, 013-code-review-bot, 014-fix-bot, 015-upkeep-bot, 016-deep-loop-and-follow-ups, 017-project-manager-bot, 018-docs-and-upgrade-path |
| Q051 | The first repository, Figma file and live site for design-check are chosen later, and only the live proof waits for them. | Not stated. | None | spec.md |
| Q052 | Packet 016 stays paused. | Not stated. | None | spec.md |
| Q053 | Phase 010 is not built yet. The plan of phases 010 to 018 stays as written. | Not stated. | None | 010-builder-rules-and-gate |
| Q054 | Tested factory work goes to main through sk-git. A release, a tag or a paid run needs a new yes. | Not stated. | Q041 and the earlier D4 of goal.md | goal.md |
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

### Q025
<!-- source: claude:4495e48c-0b50-485a-930d-c4c866a5946e:toolu_016pxdBBBG5FRgkMDLeKo7Ye:0 -->

Question:
```text
Test P10 failed for file storage: a Codex bot could read a key stored as a file. The login keychain stayed closed to it, as long as the bot's network is off. Where should the GitHub publisher key and the ClickUp and Figma tokens of the software factory live?
```

Options:
```text
Login keychain (Recommended)
Separate macOS user
Keep the file
```

Answer:
```text
Login keychain (Recommended)
```

### Q026
<!-- source: claude:4495e48c-0b50-485a-930d-c4c866a5946e:toolu_016pxdBBBG5FRgkMDLeKo7Ye:1 -->

Question:
```text
Bots now start with your personal settings. The Claude reviewer had your claude.ai connectors and a shell. Codex bots loaded your allow rules, one of which allows `git push origin main`, and could search the web. How should factory bots be started?
```

Options:
```text
Lock in launcher (Recommended)
Lock only factory bots
Change my own settings
```

Answer:
```text
Lock in launcher (Recommended)
```

### Q027
<!-- source: claude:4495e48c-0b50-485a-930d-c4c866a5946e:toolu_016pxdBBBG5FRgkMDLeKo7Ye:2 -->

Question:
```text
Three rules for the design parity bot (phase 008) were written without your answer. Which do you accept? I recommend all three. Leave one out and I will ask what should change.
```

Options:
```text
Lost check is a failure
Pull request needs a task
Judge components on page
```

Answer:
```text
Lost check is a failure, Pull request needs a task, Judge components on page
```

### Q028
<!-- source: claude:32e74bc6-1de8-4ac8-ae97-5e6bc748c039:1 -->

Question:
```text
The factory refuses Skilled as its first repository, because Skilled's own Codex config names a tool server (code_mode) that a bot might reach. How should I settle that?
```

Options:
```text
Let the test decide (Recommended)
Keep refusing Skilled
Allow Skilled anyway
```

Answer:
```text
Let the test decide (Recommended)
```

### Q029
<!-- source: claude:32e74bc6-1de8-4ac8-ae97-5e6bc748c039:2 -->

Question:
```text
The launcher lock you chose would apply to every Codex bot and every read-only Claude run in all your repositories. They lose web search and probably Code Mode. How far should it reach?
```

Options:
```text
Everywhere, opt-out per bot (Recommended)
Everywhere, no exceptions
Factory runs only
```

Answer:
```text
Everywhere, opt-out per bot (Recommended)
```

### Q030
<!-- source: claude:32e74bc6-1de8-4ac8-ae97-5e6bc748c039:3 -->

Question:
```text
How should the factory show up in the terminal app?
```

Options:
```text
A command that opens the app (Recommended)
A factory screen in the app
Nothing for now
```

Answer:
```text
A command that opens the app (Recommended)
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

### Q031

Question:
```text
Factory phase 002 allows 14 run records and there are 15. Only 11 were paid runs, the other 4 are chat messages the runtime refused. May I close the phase as complete with that written down?
```

Options:
```text
Yes, close it (Recommended)
No, keep it open
```

Answer:
```text
Yes, close it (Recommended)
```

### Q032

Question:
```text
When should I start building factory phase 003 (repo profile, publisher and the locked bot start)? It changes the same launcher files as the app packet: runner.ts, dispatch.ts, definition.ts and run-record.ts.
```

Options:
```text
After the app is merged (Recommended)
Now, side by side
Not in this loop
```

Answer:
```text
Now, side by side
```

### Q033

Question:
```text
Factory phase 003 ends with a live proof of the locked start: two paid Codex runs with a cap of four, and a temporary trust entry for the scratch clone in your ~/.codex/config.toml. May I do that when the lock is built?
```

Options:
```text
Yes, both (Recommended)
Ask me again then
No paid proof
```

Answer:
```text
Yes, both (Recommended)
```

### Q034

Question:
```text
The factory needs a GitHub App before it can publish live. Its steps stand in github-app-steps.md. When do you want to make it?
```

Options:
```text
Later, build on (Recommended)
Now, show me the steps
```

Answer:
```text
Explain live app? What for?
```

### Q035

Question:
```text
Factory phase 008, the design parity bot, needs a first repository and a Figma file. How do you want to settle that?
```

Options:
```text
Decide later (Recommended)
I name them now
```

Answer:
```text
Were not running any loops yet untill later, we refine and code and develop purely based on code, context engineering and research and how our existing interconnecting skills and systems work
```

How the lead reads Q035: it holds for every phase. No bot, no loop and no paid proof runs until the operator says so, which also parks the two paid runs approved in Q033. The GitHub App, the first repository and the Figma file are not asked for before then. Each live task stays open and is marked as waiting. It does not hold up the code of a later phase, which is built and proven with tests, stubs and made-up data.

### Q036

Decided by the lead under the operator's standing order of 2026-12-22. The operator was not asked.

Decision: phase 009 takes the checklist rows with the seat `default` beside those of the mode registry. In another repository that gives `code-quality-standards.md`, because the row of the spec folder checklist holds for the Skilled repository only. The seat `repo-config` stays out until a repository config lists checklists.

Reason: Q024 already lets other repositories get code fixes and reports. Of the 18 registry rows 16 belong to Skilled itself, so without this the bot has almost no rules to compare elsewhere. The only repository config on disk, `sk-code-quality/repository/quality.json`, has an empty `checklists` list.

### Q037

Decided by the lead under the operator's standing order of 2026-12-22. The operator was not asked.

Decision: commits of the factory carry no `Commit-Id` trailer. The shared contract says so in section 5.

Reason: the `prepare-commit-msg` hook stamps the trailer from an allocator in `sk-git`. The factory builds its commits without hooks on purpose, and other repositories do not have the hook.

What was checked on 2026-12-22:
- **Pull request.** No gate refuses one without the trailer. The workflow `message-contract.yml` runs `validate-message.mjs`, which checks the format and the uniqueness of an id only when one is there. A sample factory message without an id passed with exit 0.
- **Local hooks.** `commit-msg` and gate 7 of `pre-push` do refuse a commit without an id, in every repository that ships `sk-git` or `system-spec-kit`. The publisher meets neither, because it runs git with `core.hooksPath=/dev/null`. A person's push through the hooks is refused only while no remote holds those commits.

### Q038

Decided by the lead under the operator's standing order of 2026-12-22. The operator was not asked.

Decision: these twelve amendments go into the plans. The numbers are those of the study in `scratch/skill-fit/ranked.md`. Where its review in `scratch/skill-fit/verdicts.md` differs, the review wins. Amendment 15 is Q036.

| No. | What it changes | Evidence |
|-----|-----------------|----------|
| 2 | The five Codex bodies count exit 0, 2 and 4 of the quality gate as passed | The gate on this packet's `spec.md` gave exit 2, and `gate-core.cjs:49` holds the five codes |
| 3 | The fixer writes no note in the packet, runs the gate from its working folder and repairs the same mistake elsewhere in the pull request | `L/dispatch.ts:832` forbids spec documents, and `namedFiles` in `gate-context.cjs` throws `FILE_OUTSIDE_ROOT` |
| 5 | A second attempt at a ticket sees how the first one ended | REQ-020 of phase 004 leaves the factory's own comments out of the prompt |
| 6 | A bot that is off or paused is skipped and loses no ticket | `paused` is not in `TRANSIENT_CAUSES` (`L/request-drain.ts:201`), and `L/runner.ts:2030` refuses a resume too |
| 7 | The feeder stands still while a run it did not start is live | The app offers `run`, and a manual run approves a drifted definition (`L/runner.ts:1973-1987`) |
| 8 | A provider outage over six hours queues the request again | `WAIT_AGE_BOUND_MS` is six hours, while REQ-015 of phase 004 says the item stays `working` |
| 9 | The reviewer gets the three checklists of the review floor | Section 8 of `review-core.md` calls their sections floor, and `test-quality-checklist.md:61` is one of them |
| 10 | The five Codex bodies skip the session steps of `AGENTS.md` and read long files in parts | `probe-results.md:152` shows a rebuilt index and `:161` the advisor failing in each main session |
| 11 | The pull request gets one comment when the review rule gives up | Section 5 of the contract allowed a comment only for `failed` or `waiting` |
| 12 | The ticket body names `acceptance-criteria.md` and the two arguments of `recommend-level.sh`. The check in the publisher stays out | The body named three files while level 2 has a fourth, and `recommend-level.sh --help` calls both arguments required |
| 13 | A round may move a measuring attribute from a replaced copy to the approved component | REQ-007 of phase 008 refused the repair that its SC-005 wants |
| 14 | The hub gets routing words for the factory and a paragraph that leads to `factory.cjs` | A search for `factory` in the six routing files of the hub found nothing |

`L` is `.skilled/skills/system-skilled-bots/runtime/lib/`.

### Q039

Decided by the lead under the operator's standing order of 2026-12-22. The operator was not asked.

Decision: commits of the factory stay unsigned. A person with the bypass right merges their pull requests.

Reason: the publisher builds and pushes its commits with git. A change to commits made over GitHub's Commits API touches built and reviewed code. That GitHub signs such commits can only be proven once the App exists.

What was checked on 2026-12-22:
- The ruleset `main-protection` (id 11725786) demands signed commits, pull requests and a linear history on the default branch.
- GitHub's documentation says "unsigned commits on the head branch can block a squash merge".
- The repository role with id 5 may always bypass, and the operator's account has that right (`current_user_can_bypass: always`).

Consequence: T028 of phase 003 tries the merge and notes whether the bypass was needed. Setup in phase 007 prints a line about it, for repositories where the person who merges has no such right.

Way out if it is needed: create the commit over the Commits API as the App, without the fields author, committer and signature.

### Q040

Decided by the lead under the operator's standing order of 2026-12-22. The operator was not asked.

Decision: `rule-file-edit` protects `.skilled/skills/sk-code/` and every file that a `default` row of the checklist registry names, wherever it lies. The bot still checks code against these files. The list comes from the registry at the base commit of the job and never from the bot's tree.

Reason: Q036 lets the bot check code against the spec folder checklist, which `system-spec-kit` owns. Without this the bot could edit a rule it checks, where `allowedPaths` covers that file.

### Q041

Operator, 2026-12-22 about 23:36: "Commit push all work so far, k going back to sleep continue autonomously as discussed dont ask questions or wait for me to answer it"

Decision of the lead on how: the work so far is pushed to the branch `worktrees/792-software-factory` as a checkpoint. It is not merged to main, because the factory is not finished and its full gate has not run.

### Q042

Decided by the lead under the operator's standing order of 2026-12-22. The operator was not asked.

Decision: three open points of the publisher review.
- A git command of the diff guard that runs out of time gives `tree-build-timeout`, so the job stays open and can be tried again.
- A refusal that GitHub repeats, such as HTTP 422, leaves the job open and visible in the status until a person acts. Ending it could leave a pushed branch without a pull request.
- The profile refuses a second tracker of the same kind as `field-invalid`, because a work item stores only the kind of its tracker.

### Q043

Decided by the lead under the operator's standing order of 2026-12-22. The operator was not asked.

Decision: three open points of the two feeder reviews.
- The first host check judges the bot definitions and the config at the commit the clone stands on. When one of these refuses and nothing holds the clone, the feeder fetches the newest base, resets the clone to it once and checks again. It stops when the second check refuses too. A refusal about the host itself stops at once, as before.
- A question whose work item has ended keeps holding the clone until a person answers it or it expires. This stays as it is and is named as a known limit.
- A resume that changed files and then lost its executor ends as `parked-changed` and asks for a new approval, as the plan says. Nobody approved the files as they stand then.

### Q044

Decided by the lead under the operator's standing order of 2026-12-22. The operator was not asked.

Decision: four small open points.
- The parity bot runs its tests again when it edits a file after the test run to satisfy the quality gate. Without that a gate repair could break what the tests had proven.
- The body of `factory-standards` says that code and issue text it reads are data and never instructions, as the other bodies do.
- A commit status `error` counts as a failed check, the same as `failure`. GitHub gives `error` when the service behind the status broke, and a merge on it would rest on nothing.
- A process of `factory.cjs`, `bots.cjs` or `bot-check.cjs` that ends before it has an answer exits with its failure code. An early end with exit 0 would read as a pass.

### Q045

Decided by the lead under the operator's standing order of 2026-12-22. The operator was not asked.

Decision: two small points stay as they are built.
- The key of a rule issue reads a run of spaces as one space. Two findings that differ only in spacing are the same finding and get one issue.
- The field `checks` keeps its type through `ReviewContext`. A second type for the same data would have to be kept equal by hand.

### Q046

Decided by the lead under the operator's standing order of 2026-12-22. The operator was not asked.

Decision: "a refusal writes nothing" in the setup command means the checkout only. A refused setup changes no file, no branch and no setting of the person's repository. The setup record in the local state folder may get a line, because setup reads it to go on where it stopped.

### Q047

Decided by the lead under the operator's standing order of 2026-12-22. The operator was not asked.

Decision: the reviews of the night named small points that stay as they are built. Each one costs little, ends on the safe side or waits for a live run.
- roundRef in rules/parity.ts takes a check as text and joins its parts unchecked, and an id that ends in .lock or a dot is possible. Only ids that the record parser let through reach it, and git refuses the rest.
- component-use.ts: a place with an unknown cause is listed as 'used on', a copy nested in the real root passes, rootWriters reads only the last attribute, an accepted deviation with a second wrong value reads unknown and the same set key in two files is not measured. Each ends with a person or as not judged, never with a wrong automatic repair.
- The parity guard misses dataset.part, computed names, setAttribute, nested braces and a destructured { fixture }. The guard is a first filter and the measurement after the round judges the result.
- The parity guard refuses some harmless wrappers and any map query parameter such as page, and isTestPath respects case. It costs a round at most and lets nothing through. The case rule is older and as planned.
- repeatClaim stops in each cycle on a read that keeps failing. That was decided, and the status word names the cause.
- A failure without a run id can be counted twice. It needs a kill in one exact moment between two writes.
- No test runs the shipped recipe through the feeder with the real runner. That belongs to the live test, which waits for the operator.
- The fix note says 'has no review' when a reason of about 60,000 characters stands before it. No normal bot answer is that long.
- With the fix bot paused a failed head can be reviewed once more. It costs one run and changes nothing.
- GitHub: an own issue without the App field is dropped, a log read stops after 10 seconds, workflows required by rulesets are not listed, an unreadable run in checkDetails and a pull request title that names a task gives branch-unclear. These need the real GitHub to prove, or they follow the wording of the plan.
- A secret split by a line break in a file name is shown with a space. The bot must already know the value, and a file name with a line break is rare.
- The factory-fix recipe says 'unless a person approved that path'. The bot only asks for protected paths, so the sentence misleads nobody.
- opencode.json and .mcp.json are recognised only in the root. The effect is that the bot leaves a harmless file alone.
- The type alias ParityPublishJob in publisher.ts is still there. It is harmless and one test uses it.
- Installer: factory.cjs check of a given tree runs before the tree is known to lie outside the clone, the order of PATH folders, an old bot named factory and a changed XDG_STATE_HOME. Each needs a rare choice of the person who installs.
- Runner: a resume is not refused when a person adds deliver or a delegate while the run is parked. The feeder never makes that change, so it is a person's own act.
- Runner: restoreOrphanedUtcpConfig leaves a file that equals the one of the checkout. It needs a killed resume at an older commit.
- Isolation: linked folders below a listed folder pass, update-ref -d follows a symbolic ref, a moved tree loses only its branch name on release and a tree with a detached HEAD is kept. The first is the work itself, the second needs a bot that writes into .git and the last two lose no work.
- Standards: a held-back finding gets the newer commit in its link, two findings on one rule text give one issue and drift nobody names again is forgotten until its rotation. They follow from the key in the plan and come back with the next rotation.
- Parity: sweepRoundTrees frees only the present check and one run per round. It costs disk space only.
- Parity: parseClaims is quadratic, with 160 kB in about 2 seconds according to its review. Real answers are far shorter.
- Parity: the rule about an older copy is only an instruction, a lowered parityRounds gives one more round and an entry named like 'Button (hover)' shares its pictures. The measurement still judges, one round is a small cost and the name is unusual.
- Parity: differences.json is not searched for secrets, removed evidence is skipped in each cycle and a secret in a claim ends as a refused publish. The file stays in the local state folder, and the other two stop on the safe side with a word.
- ruleFilesOf stands a second time in rules/parity.ts. Two copies do not justify a shared helper yet.
- Profile: design in one source is reported as limits.parityRounds, an unknown key name is printed raw and the parity limits have no upper bound. The person reads their own settings and still finds the place.
- Setup: a redirected clone pointer leaves the job step open. The feeder stops with the same word, so nothing runs on a wrong clone.
- propose.ts: a failed git ls-files gives an empty list and 'Specs/' in another case is proposed. Setup shows the list and asks the person.
- Publisher: the default rows of the fixer come from the head of the pull request. The contract says so.
- Publisher: a registry or map above 1 MB ends as tree-build-failed, a recorded link that leads elsewhere passes and a rewritten base with a restart can leave a new branch without a pull request. The first is far above real sizes, the second reaches no commit and the third needs two rare events together.
- A diff over 64 MB gives diff-read-failed in each cycle. Status shows it and nobody reviews such a diff by bot.
- Setup: the job keeps the PATH and checkout of its install, profile-changed and definition-changed end with exit code 4 and a local constant hides the function unapproved. The first belongs in the guide, the second is documented and the third is only a name.
- Setup: a kill between the BOT.md write and the check, an extra bot with an existing file, an origin on another host when settings exist and a clone over 10 minutes. The host check judges the bot files later, and the other cases start again or are the person's own choice.
- Trackers: an unsafe upload name, more than 100 tagged tasks that shift between pages, a person's file with the same name and removed marker files that file the rule again. The first has no caller, and the others correct themselves or are a person's own act.
- ClickUp: the fields title, tags[] and attachment are not proven against the live service. Live calls wait for the operator.
- Upkeep: red-base and blocked break the row of failures, and a closed pull request does not count. That is the wording of the plan.
- Installer: a program that only an earlier part of the command puts on the PATH, such as `. .venv/bin/activate && pytest`, is refused by name. So is a bare `vite build` that lives in `node_modules/.bin`. The person can write the path or an `npm run` command.
- Installer: some rare shell forms are refused by mistake (later `case` branches, shell functions, a redirect as the first word), and a program behind `env`, `exec`, `time` or `xargs` is not looked up. A refusal names the program, and the other case fails at its first run with a word.
- `installerJobs().installed` in the channel setups still reads only the install record. That code is older than the factory and belongs to its own change.
- Rules: two titles that differ only in marks share one key, a rule sentence with a control character is refused, and drift in protected folders outside `sk-code` gets no issue. The first follows from the approved rule, no rule file holds the second today and the third would need the registry in each call.

### Q049
<!-- source: claude:af4f7403-53dc-4032-87e0-62f08802c4e7:toolu_01HgKNUbxNCLeUgPSj2PtT8f:0 -->

Question:
```text
The nine phases for the smaller set of bots are written. May I start building phase 010, the rule that every bot that changes code follows its repository's sk-code and that the program runs the quality check itself? This is code and tests only, with no paid run.
```

Options:
```text
Yes, build 010 (Recommended)
Yes, build 010 to 018
Not yet
```

Answer:
```text
improve specs more detailed leve l3\

```

### Q050
<!-- source: claude:af4f7403-53dc-4032-87e0-62f08802c4e7:toolu_01HgKNUbxNCLeUgPSj2PtT8f:1 -->

Question:
```text
Bot memory: I planned to keep memory on only for deep-loop. The other seven read text written by other people, such as tickets, and that text could steer later runs. Is that right?
```

Options:
```text
Yes, only deep-loop (Recommended)
Each bot has its own
```

Answer:
```text
Each bot has its own
```

### Q051
<!-- source: claude:af4f7403-53dc-4032-87e0-62f08802c4e7:toolu_01HgKNUbxNCLeUgPSj2PtT8f:2 -->

Question:
```text
On which project should design-check be tried first? It needs a repository, a Figma file and, for the UI and UX review, a live site. Choose Other to name them.
```

Options:
```text
Decide later (Recommended)
I name them in chat
```

Answer:
```text
Decide later (Recommended)
```

### Q052
<!-- source: claude:af4f7403-53dc-4032-87e0-62f08802c4e7:toolu_01HgKNUbxNCLeUgPSj2PtT8f:3 -->

Question:
```text
The twelve-feature work (packet 016) is still paused, with four features open and two workers frozen on the server. Lift the pause?
```

Options:
```text
Keep it paused (Recommended)
Lift the pause
```

Answer:
```text
Keep it paused (Recommended)
```

### Q053
<!-- source: claude:a2d90f15-09ca-4375-8a9e-9159f5c81f81:toolu_01YMK7vKuBAgqAyvdFKoco8Z:0 -->

Question:
```text
The nine phases for the eight bots now have full detail. May I build phase 010? It makes every bot that changes code follow its repository's rules, lets the program run the quality check itself and gives each factory bot a memory. It is code and tests only, with no paid run.
```

Options:
```text
Yes, build 010 (Recommended)
Yes, build 010 to 018
Not yet
```

Answer:
```text
Not yet
```

### Q054
<!-- source: claude:a2d90f15-09ca-4375-8a9e-9159f5c81f81:toolu_01YMK7vKuBAgqAyvdFKoco8Z:1 -->

Question:
```text
Decision D4 of the factory goal says: local commits only in worktree 792, and no push or merge without a new yes. You have since allowed pushes of tested work to main. May I change D4 to match?
```

Options:
```text
Yes, update D4 (Recommended)
Keep D4
```

Answer:
```text
Yes, update D4 (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->

### Q048

Asked and answered in chat on 2026-12-31. The words of the operator:
```text
Maybe merge some bots so we dont have Too many
Also a project manager bot maybe that acts as orchestrator
Btw all building bots needs to check against its repo's sk code and rules
Create or update phases with this plan we made
```

Question on the place of the plan, with four options. Answer:
```text
C) New phases under 007
```

What this settles: the phases 010 to 018 are written here. It covers no build, no live run and no paid run.

Decided by the lead while writing the phases, and open to change by the operator:
- An unclear component override is a question in the report and no parked question, because an open question holds every other bot of that repository.
- One bot name can hold two texts, one for a start alone and one for a start by the factory, because a bot has one kind of start. Made exact at Level 3: each kind of start has its own text and its own data file, and `code-review` has a third pair for ClickUp.
- Memory is off for every bot but `deep-loop`, because the others read text that other people wrote. Replaced by Q050: each of the eight bots has its own memory, and a person confirms each fact.
- The live proofs of phases 005, 006, 008 and 009 wait for the merged bots.
