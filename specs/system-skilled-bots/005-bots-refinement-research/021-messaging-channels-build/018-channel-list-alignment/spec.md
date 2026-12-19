---
title: "Feature Specification: Phase 18: channel-list-alignment"
description: "Seventeen channel phases merged one by one, and hand-written channel lists in code, help text, command assets, docs, the feature catalog, the playbook and tests still name only the channels that existed when each list was written. This phase fixes every gap the channel-list audit confirmed, derives lists from the channel registry where it can, and adds a guard test so a new channel cannot drift again."
trigger_phrases:
  - "channel list alignment"
  - "channel list drift guard"
  - "listener health every channel"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 18: channel-list-alignment

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Implemented |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 18 of 18 |
| **Predecessor** | 017-sms-channel |
| **Successor** | None |
| **Handoff Criteria** | Every listener writes its health record, every help and command list names every network channel or derives it from the registry, every confirmed and critic-found audit gap is closed, and a guard test fails when a listed site misses a channel in `CHANNEL_NAMES` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 18** of the messaging channels build, which turns the messaging channels research into working code: a send queue that survives sleep and long messages, a per-channel verb policy, and new channels.

**Source**: a read-only channel-list audit run after the channel phases merged, not a research recommendation. It found 43 confirmed gaps, refuted 6, and a completeness critic added 10 more, each with file, line, missing channels, severity and a suggested fix. The audit is copied to `scratch/channel-audit.json`, and that copy is the inventory this phase works from.

**Scope Boundary**: Channel lists only: the places that name a set of channels by hand. No transport behaviour changes beyond the listener health writes the audit found missing. The 6 refuted items stay as they are.

**Dependencies**:
- 010-email-channel and 013-matrix-adapter: they add `email` and `matrix` to `CHANNEL_NAMES`, so every list this phase fixes must name them too
- 011-degradation-ladder: it adds capability and format lists that this phase aligns
- 012-reconcile-dead-letter: it touches the same help text and channel reference
- 017-sms-channel: `sms` is already in `CHANNEL_NAMES` at the measured commit and is covered like every other channel

**Deliverables**:
- A health record from every network listener, written through `createListenerHealthWriter`
- Help text and command assets that name every network channel or state the rule that derives the set
- One guard test over the help and doc lists, with its deliberate exclusions named
- Every audit gap closed, P1 first, with the golden CLI output regenerated
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`CHANNEL_NAMES` is the one list a new channel is added to, but many other places name channels by hand and were never updated when a later phase added a channel. The worst of them change what an operator sees or gets: some listeners never write the health record that status and doctor read, `bots channel link --help` and the `/bots:schedule` and `/bots:run` command assets name four to six of the ten network channels, and a playbook scenario expects a delivery list that no longer matches.

### Purpose
Every list that names channels either derives from the registry or names every channel it should, and a test fails the day a new channel is added without updating one.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -o "export const CHANNEL_NAMES = .*" .skilled/skills/system-skilled-bots/runtime/lib/channel.ts
export const CHANNEL_NAMES = ['terminal', 'telegram', 'slack', 'signal', 'whatsapp', 'ntfy', 'discord', 'teams', 'webpush', 'imessage', 'sms'] as const;
$ rg -l "createListenerHealthWriter\(" .skilled/skills/system-skilled-bots/runtime/lib | sort
.skilled/skills/system-skilled-bots/runtime/lib/channel-discord.ts
.skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts
.skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts
.skilled/skills/system-skilled-bots/runtime/lib/channel-teams.ts
.skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts
.skilled/skills/system-skilled-bots/runtime/lib/channel.ts
$ rg -n -o "the channel is telegram.*" .skilled/bin/bots.cjs
142:the channel is telegram, slack, signal, whatsapp, discord or',
$ rg -n -o "The channel is telegram[^,]*, [^,]*, [^,]*" .skilled/commands/bots/schedule.md
17:The channel is telegram, slack, signal or whatsapp
$ rg -c "telegram, slack, signal or whatsapp" .skilled/commands/bots/assets
.skilled/commands/bots/assets/bots-run-auto.yaml:1
.skilled/commands/bots/assets/bots-run-confirm.yaml:1
.skilled/commands/bots/assets/bots-run-presentation.txt:1
```

Measured from the repository root on `f631d41a1c1`, 2026-12-13. `CHANNEL_NAMES` holds 11 names, so 10 network channels. Only 5 transport modules (discord, signal, slack, teams, telegram) and `channel.ts` call `createListenerHealthWriter(`, so the whatsapp, ntfy, webpush, imessage and sms listeners write no health record. The `channel link` help names 6 network channels, and the schedule doc and the three run assets name 4.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Write the listener health record from every network listener, including email and matrix once they merge.
- Derive the `channel link` and `channel listen` help lists from `channelLists()` in `.skilled/bin/bots.cjs`, and regenerate the golden CLI output.
- Replace the hand lists in the `/bots:schedule` doc and the three `/bots:run` assets with the registry rule.
- Close every other confirmed and critic-found audit gap: docs, the channel reference, the architecture doc and map, the feature catalog, the playbook, the skill graph metadata and the tests with hand-written channel loops.
- Add one guard test that fails when a listed help or doc site misses a channel in `CHANNEL_NAMES`.

### Out of Scope
- The 6 refuted audit items (`THIRD-PARTY-NOTICES.md:254`, `channel-conformance.vitest.ts:420` and `:471`, `channel-approval.ts:67`, `channel.ts:483`, `channel-setup.ts:1274`) - the audit showed each is correct or deliberate
- New per-channel playbook scenarios such as a Discord or Teams chat-history file - a coverage note in the audit, not a list gap
- The Rust screen crate, doctor workflow, runtime prompt mirrors and recipes - the audit found no channel list there

### Files to Change

| File Path | Change Type | Description |
| --- | --- | --- |
| `runtime/lib/channel-whatsapp.ts`, `channel-ntfy.ts`, `channel-webpush.ts`, `channel-imessage.ts`, `channel-sms.ts` | Modify | Write the listener health record (ok, failed, halted) |
| `runtime/lib/channel-email.ts`, `channel-matrix.ts` | Modify | The same health record, if the email and matrix phases did not already write it |
| `.skilled/bin/bots.cjs` | Modify | Help lists from `channelLists()`; an ok health record after a listener's probe passes |
| `.skilled/commands/bots/schedule.md`, `.skilled/commands/bots/assets/bots-run-auto.yaml`, `bots-run-confirm.yaml`, `bots-run-presentation.txt`, `.skilled/commands/README.txt` | Modify | The accepted channel set by rule |
| `SKILL.md`, `README.md`, `skilled-bot-execution/SKILL.md`, `INSTALL-GUIDE.md`, `USER-GUIDE.md`, `ARCHITECTURE.md`, `assets/architecture-map.html`, `graph-metadata.json` (the skill's) and the repository `README.md` | Modify | Operator and architecture lists |
| `skilled-bot-execution/references/messaging-channels.md` | Modify | The one reference that names every channel, plus its capability rows |
| `feature-catalog/feature-catalog.md`, `feature-catalog/operator-loop/messaging-channels.md`, `operator-loop/run-delivery.md`, `scheduling/launchd-installer.md`, `conversations/bot-conversations.md` | Modify | Catalog lists |
| `manual-testing-playbook/channels/queue-unknown-not-retried.md`, `conversations/channel-non-approver.md`, `conversations/channel-link-and-reply.md` | Modify | Playbook lists and expected output |
| `runtime/lib/README.md`, `runtime/lib/listener-backoff.ts` | Modify | Module list, and a header comment that states the shared backoff rule every reconnecting listener follows |
| `runtime/tests/answer.vitest.ts`, `channel-transports.vitest.ts`, `installer.vitest.ts` | Modify | Channel loops derived from the registry |
| `runtime/tests/channel-list-alignment.vitest.ts`, `runtime/tests/listener-health-channels.vitest.ts` | Create | The guard test and the every-listener health test |
| `runtime/tests/fixtures/golden/cli-plain-output.txt` | Modify | Regenerated with `BOTS_GOLDEN_UPDATE=1` |

Paths without a leading `.skilled/` are under `.skilled/skills/system-skilled-bots/`. The per-gap inventory with audit lines is in `plan.md`.
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
| --- | --- |
| REQ-001 | Every network listener in `CONFIGURED_CHANNELS` writes its health record: ok after it binds or polls, failed on a fault, halted on a refusal it cannot recover from. The iMessage refusal and a listener probe's `refused` result leave a halted record whose reason survives the exit. |
| REQ-002 | `bots --help` builds the `channel link` and `channel listen` channel lists from `channelLists()`, so they name every network channel and, for listen, the terminal. |
| REQ-003 | The `/bots:schedule` doc and the three `/bots:run` assets state the accepted channel set as the registry rule (every `CHANNEL_NAMES` entry but terminal; `listen:imessage` installs only under launchd) and say the refusal names the accepted ones, instead of a hand list. |
| REQ-004 | One guard test reads `CHANNEL_NAMES` and every help and doc list site this plan names, and fails when a site names channels but misses one that is not in its exclusion list. Each exclusion carries its reason in the test. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
| --- | --- |
| REQ-005 | The playbook scenario `queue-unknown-not-retried.md` reads the delivery list at runtime, and its expected count is `desktop` plus every network channel. |
| REQ-006 | Operator docs and the command catalog (SKILL, both READMEs, the execution SKILL, INSTALL-GUIDE, USER-GUIDE, `commands/README.txt`, the skill's `graph-metadata.json`) hold no partial channel list: each site names every channel it should or points at `messaging-channels.md`. |
| REQ-007 | The channel reference, `ARCHITECTURE.md`, `architecture-map.html`, the lib README, the `listener-backoff.ts` comment and the feature catalog name each capability-scoped set as the code has it: edit, buttons, attachments, seen windows from `CHANNEL_DESCRIPTORS`, the unknown and channel-offline rows, the start-gate callers, the secrets importers, the module and transport tables and the ingress edges. |
| REQ-008 | The test loops in `answer.vitest.ts`, `channel-transports.vitest.ts` and `installer.vitest.ts` derive their channel set from `CHANNEL_NAMES`, `CONFIGURED_CHANNELS`, the descriptors or `CAPABILITY_MATRIX`, so discord, teams, email and matrix are covered where their capabilities hold. |
| REQ-009 | The golden CLI output is regenerated with `BOTS_GOLDEN_UPDATE=1`, and its diff against the build's start commit changes only channel-list lines. |
| REQ-010 | Every confirmed and critic-found audit item is closed or recorded in `goal.md` with a reason, and no refuted item is changed. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Every listener writes health: `npx vitest run --no-coverage tests/listener-health-channels.vitest.ts` exits 0 with one case per `CONFIGURED_CHANNELS` entry.
- **SC-002**: A list cannot drift: `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts` exits 0, and the same test fails when one channel name is removed from a listed site.
- **SC-003**: The runtime suite and type check pass with the regenerated golden: `npx vitest run --no-coverage` and `npm run typecheck` both exit 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
| --- | --- | --- | --- |
| Dependency | Phases 010, 011, 012, 013 and 017 merged first | Email and matrix lists would be missed, and the help and reference would conflict with phase 012's edits | The loop starts this build after `merge-010`, `merge-011`, `merge-012`, `merge-013` and `merge-017`; T002 re-measures `CHANNEL_NAMES` first. |
| Risk | A guard that matches channel names in prose flags a sentence that names one channel on purpose | Medium | The guard checks only the sites this plan names, each with its own exclusion list and reason, never a free scan of every doc. |
| Risk | Help derived at load time reads `channel.ts` on every `--help` | Low | `channelLists()` already reads it once per process; the golden test pins the output. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: `bots --help` stays under 200 ms on the host; it reads `channel.ts` once.

### Security
- **NFR-S01**: No change touches a secret, a token check or a verb policy; a health record holds no message text.

### Reliability
- **NFR-R01**: A health write that fails never stops a listener, as `createListenerHealthWriter` already guarantees.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a capability-scoped list whose filter matches no channel prints no list line rather than an empty name.
- Maximum input: with email and matrix added, `CHANNEL_NAMES` holds 13 names; the help lines wrap inside the 100-column help width.
- Failure path: `listen:imessage` on systemd is still refused, and the guard names that exclusion and its reason.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
| --- | --- | --- |
| Scope | 15/25 | About 600 LOC over about 40 files, most of them doc lines |
| Risk | 6/25 | Listener health writes and help output change; no policy or secret path changes |
| Research | 5/20 | The audit already located every gap; email and matrix need a re-check after merge |
| **Total** | **26/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The audit's unverified note on `listenRejectionFix` at `bots.cjs` (whether Teams or Discord need a second secret in the fix text) is not a list gap and stays out of scope.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
