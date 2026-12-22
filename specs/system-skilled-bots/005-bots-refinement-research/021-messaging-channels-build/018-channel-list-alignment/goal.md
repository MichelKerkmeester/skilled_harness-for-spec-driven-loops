---
title: "Goal: Phase 18: channel-list-alignment"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "channel list alignment goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/018-channel-list-alignment"
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-018"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 18: channel-list-alignment

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Every place that names a set of channels agrees with the channel registry, and a test fails the day a new channel leaves one behind.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A list is derived from the registry (`CHANNEL_NAMES`, the descriptors, `CAPABILITY_MATRIX`, `CONFIGURED_CHANNELS`, `channelLists()`) wherever code can read it; a doc that must name channels names every one or points at `skilled-bot-execution/references/messaging-channels.md`. |
| D2 | The P1 gaps (listener health, the `channel link` help, the `/bots:schedule` and `/bots:run` docs and assets, the playbook delivery list) close first, each with a test. |
| D3 | The 6 refuted audit items are not changed. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/listener-health-channels.vitest.ts tests/channel-list-alignment.vitest.ts` exits 0 in `.skilled/skills/system-skilled-bots/runtime`, with email and matrix in `CHANNEL_NAMES`. Evidence: both files passed in the 2026-12-21 whole suite, and `CHANNEL_NAMES` holds email and matrix.
- [x] The golden CLI output is regenerated with `BOTS_GOLDEN_UPDATE=1` and its diff changes only channel-list lines. Evidence: goal log row `Golden rewrap`: every changed line names a channel, but for one rewrapped line.
- [x] `npx vitest run --no-coverage` and `npm run typecheck` both exit 0 in `.skilled/skills/system-skilled-bots/runtime`. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files, `npm run typecheck` exit 0.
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
| Phase planned | Done | Spec docs written 2026-12-13 from `scratch/channel-audit.json`; nothing built yet |
| Baseline recorded (T001) | Done | Before the first edit, `npx vitest run --no-coverage tests/answer.vitest.ts tests/channel-transports.vitest.ts tests/installer.vitest.ts tests/command-assets.vitest.ts tests/cli-golden-output.vitest.ts` in the runtime exited 0: 5 files, 350 tests passed at BASE `a647a0a7b4a290a4244b8421e3c0e5b0d3ff6066`. The whole-suite run is barred by the dispatched worker brief, so this named-file baseline is recorded. |
| Measured Behavior re-run (T002) | Done | Re-run 2026-12-17: `CHANNEL_NAMES` at `runtime/lib/channel.ts:29` is `['terminal', 'telegram', 'slack', 'signal', 'whatsapp', 'ntfy', 'discord', 'teams', 'webpush', 'imessage', 'sms', 'email', 'matrix']`, so `email` and `matrix` are present; registry drift: no drift. Audit gaps were re-located by text because the audit line numbers drifted. |
| Gap groups re-located (T003) | Done | G01-G18 table below names the current files and lines; no list added by phases 010, 011, 012 or 013 was found beyond the groups already mapped in `plan.md`. |
| Implementation (T004-T015) | Done | Tests, listener health writes, derived help, doc alignment, command assets, catalog, playbook, architecture map and the golden output are updated. |

### Gap groups at re-location (T003)

| Group | Current location |
|---|---|
| G01 | `runtime/lib/channel-whatsapp.ts:321`, `channel-ntfy.ts:482`, `channel-webpush.ts:530`, `channel-imessage.ts:652`, `channel-sms.ts:376`, `channel-email.ts:1437`, `channel-matrix.ts:742`, `.skilled/bin/bots.cjs:2873`, `:2899` |
| G02 | `.skilled/bin/bots.cjs:203-233`, `:206`, `:233` |
| G03 | `.skilled/commands/bots/schedule.md:17`, `USER-GUIDE.md:1139` |
| G04 | `.skilled/commands/bots/assets/bots-run-auto.yaml:45`, `bots-run-confirm.yaml:47`, `bots-run-presentation.txt:25` |
| G05 | `manual-testing-playbook/channels/queue-unknown-not-retried.md:85`, `:114` |
| G06 | `.skilled/commands/README.txt:142` |
| G07 | `SKILL.md:37`, `README.md:47`, `skilled-bot-execution/SKILL.md:10`, `:23`, repository `README.md:304`, `feature-catalog/conversations/bot-conversations.md:48` |
| G08 | `INSTALL-GUIDE.md:51`, `:65`, `:394-405`, `:888` |
| G09 | `USER-GUIDE.md:458`, `:473`, `:1099`, `:1635`, `:1817`, `:1842-1890`, `:1925`, `:1960`, `:2112`, `:3087` |
| G10 | `skilled-bot-execution/references/messaging-channels.md:31`, `:53`, `:57`, `:129`, `:140-143`, `:193`, `:704-705` |
| G11 | `ARCHITECTURE.md:207`, `:246-263`, `:312`, `:330`, `:692-724` |
| G12 | `assets/architecture-map.html:619`, `:623`, `:714-738`, `:754` |
| G13 | `runtime/lib/README.md:101`, `:121`, `:124`, `runtime/lib/listener-backoff.ts:5` |
| G14 | `feature-catalog/feature-catalog.md:400`, `:412`, `:416`, `:420`; `feature-catalog/operator-loop/messaging-channels.md:3`, `:16`, `:26`, `:38`, `:40`; `feature-catalog/operator-loop/run-delivery.md:26`; `feature-catalog/scheduling/launchd-installer.md:34`; `feature-catalog/conversations/bot-conversations.md:48` |
| G15 | `runtime/tests/answer.vitest.ts:1297`, `channel-transports.vitest.ts:4050`, `:4694`, `installer.vitest.ts:1996` |
| G16 | `graph-metadata.json:167-178`, `:387-398` |
| G17 | `manual-testing-playbook/conversations/channel-non-approver.md:47`, `channel-link-and-reply.md:21`, `:47` |
| G18 | `runtime/tests/fixtures/golden/cli-plain-output.txt:185-187` |

### Audit ledger (T016)

Every confirmed (`C1`-`C43`) and critic-found (`N1`-`N10`) item is closed in its gap group; the six refuted items stay untouched.

| Item | Group | State | Evidence |
|---|---|---|---|
| C1 | G02/G18 | closed | `bots.cjs` link help derives from `channelLists().network`; golden regenerated |
| C2 | G08 | closed | `INSTALL-GUIDE.md:51` points at `messaging-channels.md` and the network set |
| C3 | G07 | closed | `SKILL.md:37` uses the generic phrase plus the reference |
| C4 | G09 | closed | `USER-GUIDE.md:1960` states the registry rule with `CHANNEL_NAMES` |
| C5 | G09 | closed | `USER-GUIDE.md:3087` says every channel except `imessage` in `CONFIGURED_CHANNELS` order |
| C6 | G09 | closed | `USER-GUIDE.md:458` says desktop plus every network channel in `CHANNEL_NAMES` |
| C7 | G08 | closed | `INSTALL-GUIDE.md:394-405` has a row for every network channel |
| C8 | G10 | closed | `messaging-channels.md:31` says sections 4 to 15 walk every network channel |
| C9 | G10 | closed | `messaging-channels.md:57` names Telegram, Slack, WhatsApp, Discord and Matrix |
| C10 | G10 | closed | `messaging-channels.md:140-141` includes Teams and iMessage in the seen-window table |
| C11 | G11 | closed | `ARCHITECTURE.md:330` names the edit set from `CAPABILITY_MATRIX` |
| C12 | G14 | closed | `operator-loop/messaging-channels.md:40` names the edit set |
| C13 | G14 | closed | `operator-loop/messaging-channels.md:38` names buttons and numbered-reply sets from the matrix |
| C14 | G11 | closed | `ARCHITECTURE.md:312` names every `mayStartFromChat` caller |
| C15 | G11 | closed | `ARCHITECTURE.md:692-724` transport table has every module and ingress |
| C16 | G12 | closed | `architecture-map.html:619-623` and the panel redraw Teams, webpush and SMS ingress edges |
| C17 | G11 | closed | `ARCHITECTURE.md:246-263` module rows regenerated from imports |
| C18 | G13 | closed | `runtime/lib/README.md:124` lists all twelve network channels |
| C19 | G13 | closed | `listener-backoff.ts:5` and `README.md:121` drop the hand list |
| C20 | G05 | closed | `queue-unknown-not-retried.md:85-86` reads `CHANNEL_NAMES` at runtime |
| C21 | G15 | closed | `answer.vitest.ts:1297` derives transports from `CHANNEL_NAMES` |
| C22 | G01 | closed | listeners write ok/failed/halted through `createListenerHealthWriter`; `bots.cjs` writes probe ok |
| C23 | G03 | closed | `.skilled/commands/bots/schedule.md:17` states the registry rule |
| C24 | G14 | closed | `launchd-installer.md:34` states the registry rule |
| C25 | G04 | closed | run assets state the accepted set by rule |
| C26 | G08/G09 | closed | ingress rows and WhatsApp section name Teams, webpush and SMS |
| C27 | G09 | closed | `USER-GUIDE.md:1842-1890` has a subsection for every remaining network channel |
| C28 | G09 | closed | `USER-GUIDE.md:2112` lists every `SERVICE_PORTS` entry |
| C29 | G10 | closed | `messaging-channels.md:53-57` names Teams edit and Discord attachments |
| C30 | G10 | closed | `messaging-channels.md:140-141` has the Teams and iMessage seen rows |
| C31 | G15 | closed | `channel-transports.vitest.ts:4050` derives loops from tier and matrix; drivers added |
| C32 | G16 | closed | `graph-metadata.json` has one link phrase per network channel in both copies |
| C33 | G09 | closed | `USER-GUIDE.md:473` sample lists desktop and every network channel |
| C34 | G01 | closed | iMessage refusal and probe refusal write halted reasons; ntfy, webpush, whatsapp and sms write health |
| C35 | G03 | closed | `.skilled/commands/bots/schedule.md:17` uses the registry rule |
| C36 | G02 | closed | `bots.cjs:203-233` derives both help lists from `channelLists()` |
| C37 | G08 | closed | `INSTALL-GUIDE.md:394-405` channel step table completed from `channelSteps` |
| C38 | G11 | closed | `ARCHITECTURE.md:246-263` and `:692-724` have one row per transport |
| C39 | G11 | closed | `ARCHITECTURE.md:704-722` shows WhatsApp, Teams, webpush and SMS ingress paths |
| C40 | G07 | closed | `SKILL.md`, skill `README.md`, root `README.md` and `bot-conversations.md` align |
| C41 | G14 | closed | `feature-catalog.md:400` and `run-delivery.md:26` say desktop plus `CHANNEL_NAMES` |
| C42 | G04 | closed | `bots-run-presentation.txt:25` states the registry rule |
| C43 | G15 | closed | `installer.vitest.ts:1996` loops over `CONFIGURED_CHANNELS` |
| N1 | G10 | closed | `messaging-channels.md:704` timeout row names iMessage, webpush, email and the rest |
| N2 | G10 | closed | `messaging-channels.md:705` channel-offline row names webpush, email and the rest |
| N3 | G11 | closed | `ARCHITECTURE.md:207` secrets row names every importer |
| N4 | G03 | closed | `.skilled/commands/bots/schedule.md:17` registry rule replaces the hand list |
| N5 | G04 | closed | `bots-run-auto.yaml` and the other run assets state the registry rule |
| N6 | G06 | closed | `.skilled/commands/README.txt:142` states the network channel rule |
| N7 | G14 | closed | `launchd-installer.md:34` listener list uses the registry rule |
| N8 | G08 | closed | `INSTALL-GUIDE.md:888` removal lines cover every channel |
| N9 | G09 | closed | `USER-GUIDE.md:1635` names every inbound-text transport |
| N10 | G17 | closed | both playbook conversation skip rules name every network channel |

### Deviations and findings

| Item | Note |
|------|------|
| Audit paths | Several audit items cite paths that do not exist; `plan.md` gives the real files |
| SMS | The audit brief called sms unmerged, but `sms` is in `CHANNEL_NAMES` at `f631d41a1c1`, so it is covered like every other channel |
| Whole-suite run | The worker brief bars running the whole vitest suite, so verification ran the named acceptance files plus `command-assets.vitest.ts`, `cli-golden-output.vitest.ts` and `npm run typecheck`. The whole bots suite passed on 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, typecheck exit 0 |
| Golden rewrap | The link help entry rewrapped its last line (`reads, the channel name by default`) after the longer channel list; every other changed golden line names a channel |
<!-- /ANCHOR:log -->
