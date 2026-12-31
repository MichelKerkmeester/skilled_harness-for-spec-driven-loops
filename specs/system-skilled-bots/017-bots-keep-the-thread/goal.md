---
title: "Goal: Bots keep the thread"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "bots keep the thread goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/017-bots-keep-the-thread"
    last_updated_at: "2026-12-30T07:40:00Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "c5c1c243-cff1-416b-b3ac-485dde27d3d6"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Bots keep the thread

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A bot finds what was said in its chat, knows what it did before a question and reads the facts of now after the answer.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | No prompt grows past the limit of 32,000 characters. When the new text does not fit, it is left out and the question and the answer stay. |
| D2 | The question, the answer and the approved action of a resumed run stay word for word. New text never counts as an approval. |
| D3 | A bot never shows one person the chat of another. Text of older messages and runs is escaped, labelled as data and checked for stored secrets. |
| D4 | No phase makes an extra model call. |
| D5 | The approval of a bot keeps covering its AGENTS.md. A change of that file still withdraws a waiting question. |
| D6 | The build starts after packet `010-pi-bolt-app-design/023-closer-to-pi-screens` has landed, in the order 001, 002 and 003. Phase 003 reverses a written choice and is named to the operator once more before it is built. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001 | `001-chat-searches-its-own-older-lines/goal.md` |
| 002 | `002-resumed-bot-knows-what-was-done/goal.md` |
| 003 | `003-resumed-bot-reads-newer-memory/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run` in `.skilled/skills/system-skilled-bots/backend` exits 0 with no failed test, on macOS and on Linux.
- [x] `rg -c '^- \[ \]' specs/system-skilled-bots/017-bots-keep-the-thread -g tasks.md` prints nothing.
- [x] `rg -il "re-sends (its|the) parked prompt" .skilled/skills/system-skilled-bots/USER-GUIDE.md .skilled/skills/system-skilled-bots/skilled-bot-execution/feature-catalog/memory` prints nothing.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/017-bots-keep-the-thread --strict --recursive` prints `RESULT: PASSED`.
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
| Specs of the three phases | Done | Each cited line was read in the code on 2026-12-30 |
| Build of phase 001 | On main since 2026-12-31 as `52641200567` | The search takes one conversation and a Pi or OpenCode bot that may write gets the command. Complete: GitHub run 52876130030 is green on macOS and Linux, and BOT-360 ran |
| Build of phase 002 | On main since 2026-12-31 as `2287c6dd23d` | The dropped block now keeps the folder and end time of this run. The lead left 1,000 characters of room for the working place line and folded one slow test into an old one. Complete: GitHub run 52876130030 is green on macOS and Linux, and BOT-361 ran |
| Build of phase 003 | On main since 2026-12-31 as `fe516c618ed` | The operator answered "Go for 1,2,4" to four numbered questions, where 4 was this phase. Complete: GitHub run 52928444616 is green on macOS and Linux, and BOT-368 ran |

### Deviations and findings

| Item | Note |
|------|------|
| Newer AGENTS.md text | Left out of phase 003. `needs-you.ts` line 1137 compares the approval key, which covers AGENTS.md, and `runner.ts` line 2430 checks it for each resumed run, so a changed file always withdraws the question |
| Night of 2026-12-30 to 31 | The operator: "We must be able to continue autonomously persisted post in session handover dont wait for me to answer questions, continue as recommended always and push things back to do need human decisions untill i wake up at 06:00". So until 06:00 each session takes the recommended path when it can be undone, asks nothing and parks what needs their own yes on their board. It ends at 06:00 |
| Lean and efficient, 2026-12-30 | The operator: "Prevent over engineering, and slow test bloat along the way", "We want efficient architectures and setups" and "Make sure this persist post in session handover and loop". So each build, repair and review brief asks for the smallest change, few fast tests and no cost for a bot that does not use the feature. The lead cuts before landing. Tests that guard an approval, a secret, a lost notice or an injection stay. Each hand-over note and each check-in job carries this rule |
| Phase 003 waited | It waited for the yes of the operator, which came on 2026-12-31. The memory pages moved to the execution mode, so the third criterion names that folder |
<!-- /ANCHOR:log -->
