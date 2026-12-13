---
title: "Goal: Phase 14: imessage-host-mac"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "imessage host mac goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/014-imessage-host-mac"
    last_updated_at: "2026-12-13T05:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built and verified the gated iMessage transport"
    next_safe_action: "Coordinator review and merge, then the whole suite on the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-014"
      parent_session_id: null
    completion_pct: 95
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 14: imessage-host-mac

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** An operator who chooses to can answer prompts from iMessage on their own Mac, and nothing iMessage sends can start a run.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The transport starts only on `darwin` with `termsReviewed: true` set by the operator; never on the Linux VM. |
| D2 | Tier e: answer only after a link, never start or chat. |
| D3 | Tests never touch the real Messages database. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/channel-imessage.vitest.ts` exits 0 in `.skilled/skills/system-skilled-bots/runtime`, with the gate, no start and injection cases.
- [x] `rg -n "Library/Messages" .skilled/skills/system-skilled-bots/runtime/tests` prints nothing.
- [ ] `npx vitest run --no-coverage` and `npm run typecheck` both exit 0 in `.skilled/skills/system-skilled-bots/runtime`. The type check exits 0 here; the whole suite waits for the coordinator's merge gate, see the log.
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
| Phase planned | Done | Spec docs written 2026-12-12 |
| Baseline | Done | baseline on `BASE` = `c236a8f2da6` (the integration head holding 001 to 005 and 008): the 14 files that touch or import the changed modules, 639 tests. The first run overlapped the first edit and showed 3 failures that name `imessage`; a clean copy of `BASE` reran those two files at 40 passed, exit 0, so all 639 pass on `BASE` |
| Measured behavior | Done | measured: re-run 2026-12-13 on `BASE`, no drift. Every `imessage` or `chat.db` search exits 1, and `better-sqlite3` is at package.json line 15 |
| Build | Done | The gated transport, the poller, the answer path, the osascript sender, setup with platform and terms steps, the launchd-only job |
| Final gates | Done | The 15 targeted files on the final state: 665 passed (639 plus 26 new), exit 0. `npm run typecheck` exit 0. The comment hygiene and secrets greps over the code diff print nothing |
| Snapshot tests | Done | Three snapshot cases added; iMessage, conformance and link files: 127 passed; `npm run typecheck` exit 0 |
| Catch-up cost | Done | Poll over 10,000 strangers' rows: 2,373 ms to 14 ms; the test passes alone in 1.3 s. iMessage plus conformance: 109 passed; `npm run typecheck` exit 0 |
| Second re-check fixes | Done | N6 to N8 closed. `channel-imessage.vitest.ts`: 29 passed. 13 named and touched files: 592 passed; `npm run typecheck` exit 0 |
| Re-check fixes | Done | N1 to N5 closed. `channel-imessage.vitest.ts`: 27 passed. The five named files: 159 passed; the 13 `isolatedEnv` files: 589 passed; `npm run typecheck` exit 0 |
| Review fixes | Done | R1 to R11 closed. The 15 targeted files: 669 passed, exit 0. `npm run typecheck` exit 0. `channel-imessage.vitest.ts`: 23 passed |

### Deviations and findings

| Item | Note |
|------|------|
| Whole suite | The tasks name `npx vitest run --no-coverage`. The builder brief forbids the whole suite in a build worktree, because parallel full runs filled the disk, and the coordinator runs it once at merge. This build ran the 15 files that touch or import the changed modules before and after. The third completion criterion waits for that merge gate |
| Privacy | No command in this build opened, read or listed the account's Messages folder, ran osascript or launched an app. Every test uses a fixture database in a temp folder and a recording sender |
| plist-render.ts | Named in the spec and left unchanged: the iMessage launchd job has the same shape as every listener, and the refusal under systemd lives in the installer preflight, which knows the backend |
| Live check | Operator action OA-5. Four facts stay INFERRED until it runs: the AppleScript send form, the archived text layout, chat style 43 for a group, and the one-time macOS prompt to control Messages |
<!-- /ANCHOR:log -->
