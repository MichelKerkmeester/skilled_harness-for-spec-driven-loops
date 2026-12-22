---
title: "Implementation Summary: Phase 18: channel-list-alignment"
description: "Every listener writes its health record, every runtime help and command list derives from the channel registry or states its rule, every docs, architecture, catalog, playbook and test list agrees with the shipped network channels, and a guard test fails when a listed site drops a channel."
trigger_phrases:
  - "channel list alignment implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/018-channel-list-alignment"
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files:
      - ".skilled/bin/bots.cjs"
      - ".skilled/skills/system-skilled-bots/runtime/tests/channel-list-alignment.vitest.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/listener-health-channels.vitest.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/fixtures/golden/cli-plain-output.txt"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-021-018"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 018-channel-list-alignment |
| **Completed** | 2026-12-17 |
| **Status** | Complete |
| **Level** | 2 |
| **Base commit** | `a647a0a7b4a290a4244b8421e3c0e5b0d3ff6066` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Every network listener now writes its health record through `createListenerHealthWriter`: the whatsapp, webpush and sms webhook listeners write ok after binding and failed after a bind fault; ntfy writes ok at start and around reply streams and failed on stream faults; iMessage writes ok on a poll, failed on a locked or retried poll, and halted with the refusal reason on a gate or database refusal; matrix writes ok, failed and credential-rejected; email keeps its ok/failed writes and leaves a halted record when no client is bound. The listen verb writes an ok record after a passing probe and a halted record with its reason on a refused probe.

`bots.cjs` builds the `channel link` and `channel listen` help lists from `channelLists()` through a wrapping helper, so a new `CHANNEL_NAMES` entry reaches both lists and the usage stays inside the 100-column width. The `/bots:schedule` doc and the three `/bots:run` assets state the registry rule instead of a four-name hand list. The CLI golden output was regenerated with `BOTS_GOLDEN_UPDATE=1`.

Operator docs, the channel reference, the install and user guides, the architecture doc and map, the lib README, the listener-backoff comment, the feature catalog, the playbooks, the skill graph metadata and the root README now either name every channel, derive the capability-scoped set from `CAPABILITY_MATRIX` / `CHANNEL_DESCRIPTORS` / the transport source, or point at `skilled-bot-execution/references/messaging-channels.md`. INSTALL-GUIDE has the full setup step table and removal lines; USER-GUIDE has the walkthroughs, ingress and port lists, start-gate callers and first-run prompt rule.

The playbook `queue-unknown-not-retried.md` reads `CHANNEL_NAMES` at runtime and expects `desktop` plus every network channel. The shared transport tests derive their chat and attachment sets from the registry and capability matrix, with discord, teams and matrix covered where their capabilities hold; the installer test loops over `CONFIGURED_CHANNELS`; the answer test loops over every transport that answers a proposal.

Two new Vitest suites close the phase: `tests/listener-health-channels.vitest.ts` covers each configured channel's health writes, probe health and no-secret record; `tests/channel-list-alignment.vitest.ts` guards every help, command, operator, reference and architecture site, with named exclusions and a mutation case that proves drift fails.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The baseline ran on the five named runtime files before the first edit. The failing health and guard tests came before the code and docs they cover; every listener, help line, command asset and doc site was then updated against the registry, and the golden output was regenerated with `BOTS_GOLDEN_UPDATE=1` as the test file directs. No network, real vendor CLI, real credential or real host was used: every transport case runs over injected fakes and loopback binds. The worker brief bars git state changes, so all edits stay in the worktree for the conductor to commit.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Reason |
|---|---|
| Exclusion reasons live beside the guard table | `imessage` is excluded from first-run prompts because no prompt is asked for it; the guard fails if another channel appears in that list. |
| No refuted audit item changed | `THIRD-PARTY-NOTICES.md`, `channel-approval.ts`, `channel-setup.ts` and `channel-conformance.vitest.ts` are untouched. |
| Named test files only | The dispatched worker brief bars the whole vitest suite; the acceptance files, `command-assets.vitest.ts`, `cli-golden-output.vitest.ts` and `npm run typecheck` were run instead. |
| Doctor presentation unchanged | `doctor-bots-presentation.txt` already has a halted line and lies outside the phase's allowed write paths. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `npx vitest run --no-coverage tests/listener-health-channels.vitest.ts tests/channel-list-alignment.vitest.ts tests/answer.vitest.ts tests/channel-transports.vitest.ts tests/installer.vitest.ts tests/cli-golden-output.vitest.ts tests/command-assets.vitest.ts` | 7 files, 392 passed, exit 0 |
| `tests/listener-health-channels.vitest.ts` alone | 16 passed, exit 0; `-t "no secret"` 1 passed |
| `tests/channel-list-alignment.vitest.ts` alone | 8 passed, exit 0; `-t help` 1, `-t command` 1, `-t operator` 1, `-t reference` 3, `-t "guard fails"` 2, all exit 0 |
| `tests/channel-transports.vitest.ts` alone | 141 passed, exit 0 |
| `tests/installer.vitest.ts` alone | 136 passed, exit 0 |
| `tests/answer.vitest.ts` and `tests/command-assets.vitest.ts` together | 90 passed, exit 0 |
| `BOTS_GOLDEN_UPDATE=1 npx vitest run --no-coverage tests/cli-golden-output.vitest.ts` | 1 passed; diff only channel-list help lines plus the one rewrapped continuation line named in `goal.md`; plain golden run passed without the update variable |
| `npm run typecheck` | exit 0 |
| `rg -c '^\| [CN][0-9]+ ' goal.md` | 53; no row open; refuted files unchanged |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh ... --strict` | RESULT: PASSED |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

- The builder did not run the whole runtime suite or `channel-conformance.vitest.ts`. The whole bots suite passed on 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, typecheck exit 0, that file among them. No transport behaviour changed beyond listener health writes.
<!-- /ANCHOR:limitations -->
