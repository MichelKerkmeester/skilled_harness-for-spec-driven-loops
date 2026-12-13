---
title: "Goal: Phase 10: email-channel"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "email channel goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/010-email-channel"
    last_updated_at: "2026-12-13T07:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built and verified the email channel against a local fake mail client"
    next_safe_action: "Coordinator reviews and merges into the integration branch, then runs the whole suite there"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-010"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 10: email-channel

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The operator can answer a prompt by replying to an email, and a forged email cannot.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Trust only the topmost Authentication-Results from the operator's authserv-id with aligned `dkim=pass`, plus a per-prompt token. |
| D2 | Email answers only; it never starts a run or chats. |
| D3 | No mail library is added without the operator's approval; the client sits behind an interface. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/channel-email.vitest.ts` exits 0 in `.skilled/skills/system-skilled-bots/runtime`, with the genuine, forged, token and idle cases.
- [x] `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t email` exits 0.
- [ ] `npx vitest run --no-coverage` and `npm run typecheck` both exit 0 in `.skilled/skills/system-skilled-bots/runtime`.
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
| Baseline | Done | baseline on `BASE` = `4507185e285` (integration head with channel children 001 to 008, 015 web push, 016 Teams and listener health): 11 targeted test files 426 passed, exit 0. The builder brief forbids the whole suite in a build worktree |
| Measured behavior | Done | measured: re-run 2026-12-13 on `BASE`, no drift. The searches of `channel.ts`, `delivery.ts` and `bots.cjs` and the `lib` listing each exit 1 |
| Build | Done | `channel-email.ts` behind an injected mail client, `email` at tier c in the one list, the trust rule, the per-prompt reference, the strict bare answer, the IDLE listener with health records, setup steps, the CLI listen row, the step sheet, the reference section and the install guide rows |
| Final gates | Done | Batch A, the 11 baseline files: 435 passed (+9), exit 0. `channel-email.vitest.ts`: 12 passed, exit 0. Batch B, 15 files that import the changed modules: 624 passed, exit 0. `npm run typecheck` exit 0 |
| Review fixes | Done | `review/review.md` P1 F-001 and F-002, the Microsoft 365 shape, F-003 and the P2s F-004 to F-012. Baseline on `8b7e386f4f5`, 7 files: 234 passed. After: the same 7 files 237 passed (+3), exit 0; `channel-email.vitest.ts` 15 passed; the 4 other files that reach `pairChat` 180 passed, exit 0; `npm run typecheck` exit 0 |
| Re-check fixes | Done | `review/review.md` re-check: F-013 drops the DMARC path, F-014 keys references by a generated reference key, F-015 warns on `none`, and `X-Autoreply` and `Precedence: auto_reply` read as automatic. Baseline on `536c1807446`, the 12 re-check files: 454 passed. After: see `implementation-summary.md` Verification |
| Second re-check fixes | Done | F-016: the CLI email setup case stores the reference key in the file store, because the CLI walk names no store and had filed the generated key in the login keychain. F-017: the `none` warning moved into the probe that setup and the listener run. 13 files 488 passed, exit 0 |

### Deviations and findings

| Item | Note |
|------|------|
| Whole suite | The third completion criterion names the whole suite. The builder brief keeps it for the coordinator's merge gate, so it waits for that merge |
| `installer.ts` | Named in the spec's file list but unchanged. `listen:email` follows from the one channel list, and IMAP is an outbound connection, so no listen port is taken and `SERVICE_PORTS` is untouched |
| Mail client | No mail library is approved (OA-3), so the client is an interface with a test fake only. The probe, setup and a send say `email-client-missing` on a real host instead of pretending |
| Reference placement | The spec says the body holds the token. A reply may carry it in the subject or anywhere in the body, because a mail client may drop the quoted body but keeps the subject. Only the answer line is strict |
| Linking | An unlinked address is never written to, so linking by a mailed six-digit code sends only the confirmation of the link it made, after the mail passed the trust rule |
| Microsoft 365 | Its topmost header carries no authserv-id. The parser reads that shape, and setup pins it by storing `none`: the topmost-only rule is unchanged, and a pinned host refuses any topmost header that names a server. Setup warns that `none` suits only a cloud-only Exchange Online mailbox with no inbound connectors or hybrid routing |
| Docs past the spec list | `assets/channels/email.md` and its README row, `INSTALL-GUIDE.md`, `runtime/lib/README.md` and the feature catalog's listener sentence changed so setup prints a sheet and the guides list the eighteenth setup step |
<!-- /ANCHOR:log -->
