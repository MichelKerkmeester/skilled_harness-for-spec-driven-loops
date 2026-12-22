---
title: "Implementation Plan: Phase 18: channel-list-alignment"
description: "Closes every confirmed and critic-found channel-list gap, P1 first: listener health writes, help text from the registry, command docs by rule, then the docs, catalog, playbook and tests, guarded by one test that fails when a listed site misses a channel."
trigger_phrases:
  - "channel list alignment plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 18: channel-list-alignment

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 or later (ESM), the CommonJS CLI `.skilled/bin/bots.cjs`, and Markdown, YAML and text command assets |
| **Framework** | The bots runtime channel layer: `CHANNEL_NAMES`, `NETWORK_CHANNEL_NAMES`, `CONFIGURED_CHANNELS`, `CHANNEL_DESCRIPTORS` and `CAPABILITY_MATRIX` in `lib/channel.ts`, and `channelLists()` in the CLI |
| **Storage** | The listener health file each listener writes through `createListenerHealthWriter` |
| **Testing** | vitest in `.skilled/skills/system-skilled-bots/runtime/tests/`, the golden CLI output test, plus `npm run typecheck` |

### Overview
The registry already exists; the drift is in the places that copy it. Runtime and help lists are rebuilt from the registry. A doc that must name channels either names every one or points at `skilled-bot-execution/references/messaging-channels.md`, the one reference that lists them all. A capability-scoped list (edit, buttons, start gate) names the set the code derives from `CAPABILITY_MATRIX` or the descriptors. A guard test then reads every list site named in section 3 and fails on a missing channel, so the next channel phase must update them. The inventory comes from `scratch/channel-audit.json`, a copy of the audit.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Phases 010, 011, 012, 013 and 017 are merged. Evidence: all five read Complete.
- [x] `CHANNEL_NAMES` is re-measured and the baseline pass count is recorded in `goal.md`. Evidence: goal log rows T001 and T002: 350 passed, 13 names.

### Definition of Done
- [x] Every acceptance row is Met. Evidence: every row in `acceptance-criteria.md` reads Met.
- [x] `npx vitest run --no-coverage` exits 0 in `.skilled/skills/system-skilled-bots/runtime` and `npm run typecheck` exits 0. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files, `npm run typecheck` exit 0.
- [x] Every audit gap group in section 3 is closed or recorded in `goal.md` with a reason. Evidence: goal log: C1 to C43 and N1 to N10 read closed.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Derive from one registry, point docs at one reference, guard the rest with a test.

### Key Components
- **Registry**: `CHANNEL_NAMES` and what derives from it in `lib/channel.ts`; `channelLists()` in the CLI reads the same list from source
- **Guard test**: `tests/channel-list-alignment.vitest.ts`, a table of list sites, each with a locator, the channel set it must hold (all network channels, or a capability filter) and its exclusions with reasons
- **Health test**: `tests/listener-health-channels.vitest.ts`, one case per `CONFIGURED_CHANNELS` entry

### Data Flow
`CHANNEL_NAMES` to `NETWORK_CHANNEL_NAMES` and `CONFIGURED_CHANNELS` to the listeners and installer; the CLI reads the same list for its refusals and help; the guard test reads the list and each named site and compares.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

Gap groups from `scratch/channel-audit.json`, P1 first. `C<n>` is the n-th item of the audit's `confirmed` array and `N<n>` the n-th of its `criticNew` array, both counted from 1. Several audit items cite paths that do not exist (`.skilled/.skilled/commands/...`, `skills/system-skilled-bots/.skilled/...`); the real files are the ones below. Line numbers are from the audit at `f09cda52a7b` and drift; re-locate each by its text. Every group also covers `email` and `matrix` once phases 010 and 013 merge.

| Group | Sev | Surface (file:line) | Audit items | Action | Verification |
| --- | --- | --- | --- | --- | --- |
| G01 | P1 | Listener health writers: `channel-whatsapp.ts:882`, `channel.ts:1232`, ntfy stream, webpush and sms bind, iMessage poll and refusal; listen verb in `bots.cjs` after the probe | C22, C34 | update: ok after bind or poll, failed on a fault, halted on a refusal; an ok record after the probe passes | `npx vitest run --no-coverage tests/listener-health-channels.vitest.ts` |
| G02 | P1 | `bots.cjs:142` `channel link` help and `:169-171` `channel listen` help | C1, C36 | update: build from `channelLists().network` and `.listen` | `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts -t help` |
| G03 | P1 | `.skilled/commands/bots/schedule.md:17`, `USER-GUIDE.md:1096` | C23, C35, N4 | update: the registry rule | `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts -t guard` |
| G04 | P1 | `.skilled/commands/bots/assets/bots-run-auto.yaml:43`, `bots-run-confirm.yaml:45`, `bots-run-presentation.txt:25` | C25, C42, N5 | update: the registry rule | same guard |
| G05 | P1 | `manual-testing-playbook/channels/queue-unknown-not-retried.md:114` | C20 | update: read the list at runtime, expect `desktop` plus every network channel | `rg -n 'CHANNEL_NAMES' manual-testing-playbook/channels/queue-unknown-not-retried.md` |
| G06 | P2 | `.skilled/commands/README.txt:142` | N6 | update | same guard |
| G07 | P2 | `SKILL.md:35`, `README.md:45`, `skilled-bot-execution/SKILL.md:10` and `:23`, repository `README.md:300`, `feature-catalog/conversations/bot-conversations.md` | C3, C40 | update: generic phrase plus a pointer to the reference; bot-conversations names the channels whose tier grants chat | same guard |
| G08 | P2 | `INSTALL-GUIDE.md:49`, `:63` ingress row, `:388-390` step table, `:697` removal lines | C2, C7, C26, C37, N8 | update: rows from `channelSteps` and `removalLines()`, ingress row from `SERVICE_PORTS` | same guard |
| G09 | P2 | `USER-GUIDE.md:453`, `:468`, `:1091`/`:2016`, `:1547`, `:1587`, `:1769`, `:1864`, `:2962` | C4, C5, C6, C27, C28, C33, N9 | update: delivery set, refusal sample, ports, per-transport walkthrough pointers, start-gate callers, ingress, listen list, first-run prompts | same guard |
| G10 | P2 | `skilled-bot-execution/references/messaging-channels.md:29`, `:51`, `:55`, `:106-109`, `:542`, `:543` | C8, C9, C10, C29, C30, N1, N2 | update: overview without a count, edit set, attachment set, seen windows from descriptors, unknown and channel-offline rows | same guard |
| G11 | P2 | `ARCHITECTURE.md:205`, `:244`, `:302`, `:320`, `:674-686` | C11, C14, C15, C17, C38, C39, N3 | update: secrets importers, module tables from imports, start-gate callers, edit set, one transport row per module, ingress edges | same guard |
| G12 | P2 | `assets/architecture-map.html:623` | C16 | update: Teams and web push (and SMS) ingress edges and counts | `rg -n -i 'teams' assets/architecture-map.html` |
| G13 | P2 | `runtime/lib/README.md:117` and `:120`, `runtime/lib/listener-backoff.ts:6` | C18, C19 | update: no names in the comment; the README module list per network channel | same guard |
| G14 | P2 | `feature-catalog/operator-loop/messaging-channels.md:38`, `:40`; `operator-loop/run-delivery.md:26`; `scheduling/launchd-installer.md:34`; `feature-catalog/feature-catalog.md:412` | C12, C13, C24, C41, N7 | update: button and edit sets from the matrix, delivery set, listener set | same guard |
| G15 | P2 | `runtime/tests/answer.vitest.ts:1263`, `channel-transports.vitest.ts:4191`, `installer.vitest.ts:1881` | C21, C31, C43 | update: loops from the registry, capability filters and `CONFIGURED_CHANNELS` | `npx vitest run --no-coverage tests/answer.vitest.ts tests/channel-transports.vitest.ts tests/installer.vitest.ts` |
| G16 | P2 | `graph-metadata.json:160-172` (the skill's) | C32 | update: one phrase per network channel, or only the generic link phrase | `rg -n 'link my' graph-metadata.json` |
| G17 | P2 | `manual-testing-playbook/conversations/channel-non-approver.md:47`, `channel-link-and-reply.md:47` | N10 | update: the provider-account SKIP rule names every chat channel | same guard |
| G18 | P1 | `runtime/tests/fixtures/golden/cli-plain-output.txt` | C1 fix note | regenerate | `BOTS_GOLDEN_UPDATE=1 npx vitest run --no-coverage tests/cli-golden-output.vitest.ts` |

The guard's exclusions, each named in the test with its reason: `terminal` (not a network channel; only the listen help names it), `imessage` in systemd install lists (refused under systemd), `imessage` in first-run prompts (no prompt is asked for it), `ntfy` and `webpush` in start-gate and chat lists (no inbound chat), and every capability-scoped site, which compares against its `CAPABILITY_MATRIX` or descriptor filter rather than the full list.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline, re-measures `CHANNEL_NAMES` with email and matrix merged, and re-locates each gap group. Implementation closes G01 to G05 and G18 first with their tests, then G06 to G17, then writes the guard test. Verification runs the health, guard, golden and whole-suite checks and proves the guard fails on a mutated site.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
| --- | --- | --- |
| Unit | Each listener's health record after a fake start, a fault and a refusal | vitest with fake transports |
| Unit | The help lists and every doc list site against `CHANNEL_NAMES`, with exclusions | vitest reading the files |
| Integration | The golden CLI output and the whole runtime suite | vitest, `npm run typecheck` |
| Manual | The playbook scenario `queue-unknown-not-retried.md` Turn 6 | the playbook runner |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
| --- | --- | --- | --- |
| Phases 010, 011, 012 and 013 | Internal | Yellow until merged | Email and matrix lists, the ladder's lists and phase 012's help lines would be missed or conflict |
| Phase 017 | Internal | Green: `sms` is in `CHANNEL_NAMES` at the measured commit | None |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A listener stops on a health write, the golden diff shows a non-list change, or the suite fails.
- **Procedure**: Revert the phase merge commit; no state migration is involved, and a stale health file is overwritten on the next listener start.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phases 010, 011, 012, 013 and 017 merged | Implementation |
| Implementation | Baseline recorded and every gap group re-located | Verification |
| Verification | Implementation | The merge of this phase |
<!-- /ANCHOR:phase-deps -->

---
