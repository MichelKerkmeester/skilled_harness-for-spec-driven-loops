---
title: "State layout"
description: "Keeps everything a run must not write under a user-level state root outside every checkout, and run evidence in the Skilled tree's gitignored state folder."
trigger_phrases:
  - "state layout"
  - "bots state root"
  - "user-level state root"
  - "bot run folder"
version: 1.0.8.0
---

# State layout

## 1. OVERVIEW

Keeps everything a run must not write under a user-level state root outside every checkout, and run evidence in the Skilled tree's gitignored state folder.

A bot run may write its checkout, so a stop switch or a needs-you item kept in that checkout would be one the run could clear. The layout puts every control file where no run can reach it, and every caller takes its paths from one module so no path is joined by hand.

---

## 2. HOW IT WORKS

The user-level state root is `${XDG_STATE_HOME:-$HOME/.local/state}/system-skilled-bots`, or the absolute `stateRoot` the repository config names. An installed job pins the root it was installed under in `SKILLED_BOTS_STATE_ROOT`, and that absolute path outranks the config, so a run that edits `bots/config.json` cannot point the next fire's switches, holds and leases somewhere empty. Under the root each repository identity gets its own folders for requests, leases, switches, needs-you items, run records, install records, definition approvals under `approvals/`, dispatch receipts, per-schedule fire records under `slots/`, delivery entries under `deliveries/`, routine state under `routines/`, memory under `memory/`, the vault under `secrets/`, skill proposals under `proposals/`, conversations under `conversations/`, agent logs under `agent-logs/`, channel config under `channels/`, standing grants under `grants/`, spend windows under `spend-windows/`, cron cursors under `cursors/`, watch states under `watches/`, ticket state under `tickets/` and the drain backoff. Requests, leases, switches, needs-you items, run records, install records, dispatch receipts, the vault and conversations are made with the identity, and the rest appear on their first write. The status index, the registered-roots file, the result ledger's authority root and the shared memory file at `memory/shared.md` sit at the top of the state root and span every identity. Folders are created owner-only, the same rule the environment-secret guard applies to its own state. Dispatch receipts live here too, one folder per run, because a receipt records the command line and for some executor kinds that line is the whole prompt.

The routine state file at `<identity>/routines/<bot>.json` records `untilMetAt`, the fatigue stop and its notice, when the operator last enabled the bot and the last run's `lastRunId`, `lastRunAt` and `lastRunOutcome`, written after every run. A refusal with no failure class never becomes the last run.

The watch state file at `<identity>/watches/<rule id>.json` records the rule id, its state, the instants of the last change and the last reading with its observation time. It is written whole through the same atomic writer as every other state file, at mode 0600. A missing or damaged file reads as armed and is rewritten on the next good check.

The ticket state file at `<identity>/tickets/<bot id>.json` records the notes folder, the ClickUp list id, the notes seen and pending with their digests, every proposal with its status and the normal forms of the refused titles. It is written whole on every change at mode 0600, and only by the tickets verb and the run that collects for that bot. Every write holds the lock file `<identity>/tickets/<bot id>.lock` beside it, so two writers never interleave. A damaged file is refused and never overwritten. A bot without the tickets commands has no file and no read.

Only run evidence a child may read without harm (ledgers, logs and transcripts) lives in the Skilled tree, under the gitignored `.state` folder beside the skill. It sits next to the code that produced it and never reaches `git status`. The request queue uses sibling folders under one directory (inbox, tmp, claimed, done, quarantine and seen), so every state change is a rename on one filesystem.

A path segment taken from a bot id or an item id is checked before use, and an unsafe segment is refused instead of joined. A generation stamp per identity is advanced whenever state changes that the status index must notice.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Shared | Resolves both roots, the pinned one first, and names every state path, the request folders, the approval files and the generation stamp |
| `.skilled/skills/system-skilled-bots/backend/lib/watch.ts` | Shared | Writes one watch state file through the shared atomic writer |
| `.skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts` | Shared | Writes one ticket state file per bot and judges the proposals against the pending notes |
| `.skilled/skills/system-skilled-bots/backend/lib/repo-config.ts` | Shared | Supplies the optional `stateRoot` override |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/state-root.vitest.ts` | Vitest | The user-level root resolution, the per-identity layout and run folders |
| `.skilled/skills/system-skilled-bots/backend/tests/watch.vitest.ts` | Vitest | The watch state file, its owner-only mode and the armed read of a damaged file |
| `.skilled/skills/system-skilled-bots/backend/tests/ticket-proposals.vitest.ts` | Vitest | The ticket state file, the scan, the collect refusals and the ClickUp confirm through a fake fetch |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-tickets.vitest.ts` | Vitest | The child write refusal as its own process and one whole run of a tickets bot |

---

## 4. SOURCE METADATA

- Group: Foundations
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `foundations/state-layout.md`

Related references:
- [repository-config-and-identity.md](repository-config-and-identity.md) - the identity and override this layout is keyed by
- [../../skilled-bot-scheduling/feature-catalog/operator-loop/stop-switches.md](../../skilled-bot-scheduling/feature-catalog/operator-loop/stop-switches.md) - switch files that rely on this layout to stay out of a run's reach
