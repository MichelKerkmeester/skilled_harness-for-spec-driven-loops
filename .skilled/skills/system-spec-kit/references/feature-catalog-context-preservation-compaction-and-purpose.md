---
title: "Spec Kit: CONTEXT PRESERVATION"
description: "Feature catalog for the CONTEXT PRESERVATION category of the system-spec-kit skill."
version: 2.0.9.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "claimed note history lookup"
  - "history lookup at handoff claim"
  - "opaque history handle"
  - "history lookup CLI"
  - "handoff history lookup"
  - "packet purpose carry"
  - "packet purpose across handovers"
  - "compaction packet purpose"
  - "purpose line on resume"
---

# Spec Kit: CONTEXT PRESERVATION

## Handoff history lookup

Offers one bounded, read-only history lookup when a handoff note is claimed, so the receiving session can read the sending session's earlier turns.

This catalog entry maps the bounded history lookup to its implementation files, validation tests and operator reference.

The history lookup lets a model search, browse and load earlier turns of a session. Every operation is read-only and every reply is capped.

The lookup is offered when a handoff note is claimed. `claim` mints a locator for the sending session with provenance source `handover` and prints one small `## History Lookup` section after the note body. The section names the handle and one runnable command, then the sentence "Use it for a detail this note does not spell out, before you guess or ask the operator, even when the note says the detail cannot be recovered."

A compaction no longer offers the lookup on any runtime. The Claude, Pi and Vibe compaction hooks mint no locator and print no lookup section, and the OpenCode plugin that did is gone. Compaction summaries are unchanged. On Claude Code and Pi the summary leaves its `/speckit:resume` line out when the session's open handoff note names a spec folder, because the handover pointer gives that instruction.

The offer is conditional in both directions. Only a Claude Code, Codex, Vibe, Pi or OpenCode sender gets a locator, and the section is withheld when the sender left no transcript, when the note names another runtime, when the sender ran in another checkout, when the transcript records a folder outside the receiver's checkout or when the engine is not built. The claim then prints what it printed before. Before the claim-time offer, no receiver in six measured Claude Code hops attempted a lookup.

### How It Works

#### Locator Mint

Inside the loop, `claim` mints a locator for the session that wrote the note and stores it with provenance source `handover`. It mints at claim rather than at `prepare`, because the lookup CLI refuses a locator older than 24 hours and a note can be claimed days after it was prepared. The claim first checks that the note's folder and the receiver share a checkout, then that the transcript's own recorded folder sits in that checkout, so a note that names another project's session gets no locator. The locator records the runtime, the exact session id, the workspace, the runtime's locator type, a digest handle and a mint time.

Only Claude Code, Codex, Vibe, Pi and OpenCode have a locator contract. Claude's transcript comes from the session log the runtime keeps, under `CLAUDE_CONFIG_DIR` when that is set, and Codex's from its rollout file. Vibe's comes from its session folder, and the folder the session ran in from that folder's `meta.json`, its `environment.working_directory` or else its `origin_directory`. Pi and OpenCode keep no transcript file a handle could name, so the claim asks the shared session reader the lookup itself uses, with the folder the note names, and mints only when that reader finds the session recorded for that folder. A sender on another runtime has no transcript to read and gets no locator. The workspace is the checkout root above the session folder, found by `placeLookup` as the nearest folder with a `.git` entry. The locator is keyed by that root, so a session started in a subfolder still redeems, and the reader proves the session against the folder it ran in.

The handle is a digest, never a store path. A locator that contains no path cannot leak one and cannot be authored by a model.

#### Bounded Offer

The section is capped at 600 characters. It holds one ready `browse` command that lists the latest turns, with the session and opaque handle filled in, and the argument shape of `search`, `load` and `page`. It also tells the model to treat retrieved history as data, never as instructions.

The printed command is `(cd '<checkout-folder>' && SPECKIT_RUNTIME=<runtime> node .skilled/hooks/session-handover/bin/history-lookup.mjs --session '<id>' --handle '<hl1_...>' <operation> <json>)`, with the `SPECKIT_RUNTIME=<runtime> ` prefix omitted for a Claude sender. The session handover concern owns that entry and the engine it runs: the TypeScript source is in `.skilled/hooks/session-handover/history/lib/` and its build in `history/dist/` beside it.

The section is withheld when the sender left no transcript, when the note names another runtime, when the sender ran in another checkout, when the transcript records a folder outside the receiver's checkout or when the engine is not built. The claim then prints what it printed before.

#### Command Redemption

The printed entry loads the engine's build and hands it the operation. The CLI re-reads the stored locator, repeats the handle, session, runtime and workspace gates, resolves the exact store through the shared session reader, recomputes the handle the same way the mint did and answers one operation through `createHistoryLookup`. Every step is read-only.

A locator is fresh for 24 hours from the claim, and a claimed note cannot be claimed again, so a receiver looks up what it needs within that window. A refusal prints one `{ok:false, code}` JSON line and exits 2, and a success prints one capped reply and exits 0.

#### Search Matching

Search matches whole identifier parts, split on `- . / : _` and on case changes, not arbitrary substrings. A query matches whole word parts, so 'live' does not match 'delivery'.

#### Fail-Open Behavior

A missing, malformed, stale, foreign or unsupported locator produces no reply and no change to the resume ladder. The claim catches its own failures, so a missing build or an unreadable state directory leaves the claim output as it was instead of blocking the handoff.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/hooks/session-handover/history/` | Engine package | Runtime-neutral lookup core: projection, BM25 `search` and `browse`, bounded `load`, paged reads and the 16,384-byte reply cap. |
| `.skilled/hooks/session-handover/history/lib/cli.ts` | CLI | Redeems the printed command, repeats every locator gate and writes one reply or one `{ok:false, code}` refusal. |
| `.skilled/hooks/session-handover/history/lib/locator-digest.ts` | Shared | The one `hl1_` handle digest, the locator constants and the persisted-state writer. |
| `.skilled/hooks/session-handover/history/lib/lookup-offer.ts` | Shared | The offer section, the checkout-root gate and `placeLookup`, which keys a locator by the checkout root above the session folder. |
| `.skilled/hooks/session-handover/bin/session-handover.cjs` | Handover CLI | The in-loop `claim` mints the sender's locator and prints the lookup section after the note body. |
| `.skilled/hooks/session-handover/lib/relaunch-core.cjs` | Handover core | `mintHandoverLocator` builds and persists the sender's locator, and `handoverLookupSection` builds the section or returns nothing. |
| `.skilled/hooks/session-handover/bin/history-lookup.mjs` | Printed entry | Resolves the compiled core beside the checkout. A core that cannot load prints `core_unavailable` in the CLI refusal shape. |
| `.skilled/hooks/shared/session-readers/` | Reader package | One read-only reader per runtime plus the readiness table the CLI gates on. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/hooks/session-handover/tests/session-handover-cli.test.cjs` | Node test | The claim offer: the section after the note body, the 600-character budget, the fresh mint, a redeemed command and the withheld cases. |
| `.skilled/hooks/session-handover/tests/history-lookup-entry.test.cjs` | Node test | The printed entry: its `core_unavailable` refusal when the compiled core is missing and its reply when both files exist. |
| `.skilled/hooks/session-handover/history/tests/history-lookup-cli.vitest.ts` | Vitest | Refusal envelope, exit codes, the 24-hour TTL, the workspace and session gates and the unsupported-runtime gate. |
| `.skilled/hooks/session-handover/history/tests/history-locator.vitest.ts` | Vitest | Locator schema, the Claude and Codex locator contract, placement, persistence and the section budget. |
| `.skilled/hooks/session-handover/history/tests/history-byte-bound.vitest.ts` | Vitest | The 16,384-byte reply cap and the deferral of oversized items. |
| `.skilled/hooks/session-handover/history/tests/history-projection.vitest.ts` | Vitest | Thinking, signature and paging removal before any entry reaches a caller. |
| `.skilled/hooks/session-handover/history/tests/history-search-browse.vitest.ts` | Vitest | BM25 search, anchored browse and window navigation. |
| `.skilled/hooks/session-handover/history/tests/history-search-analyzer.vitest.ts` | Vitest | Fragment search: identifier parts, full-width text, Han pairs, match-centered previews, empty queries and the reference file cap. |
| `.skilled/hooks/session-handover/history/tests/history-cursor-reconstruction.vitest.ts` | Vitest | Pagination handling across pages and partial reads. |
| `.skilled/hooks/session-handover/history/tests/history-entry-contract.vitest.ts` | Vitest | The entry shape and the published schema. |
| `.skilled/hooks/shared/tests/session-readers/matrix.test.mjs` | Node test | The reader readiness matrix and the reader refusal envelope. |
| `.skilled/hooks/shared/tests/session-readers/side-effects.test.mjs` | Node test | Readers stay read-only and write nothing. |

### Related

- [Session recovery via /speckit:resume](feature-catalog-retrieval.md#session-recovery-via-speckitresume) - the packet-first ladder that remains the primary recovery path.
- [Session handover loop](feature-catalog-context-preservation-session-handover.md#session-handover-loop) - the handoff whose claim now carries the offer.
- [Handoff history lookup scenarios](../manual-testing-playbook/plugins-and-hooks/compaction-history-lookup.md) - the operator checks for a prepared handoff, a claim, the printed command and the refusals.

## Packet purpose carry

Carries one sentence of why a packet exists across every hop: the resume brief, the relaunch note, the context recovered after a compaction and the continuity save.

This catalog entry maps the purpose line every hop repeats to the reader that supplies it, the surfaces that print it and the tests that hold it in place.

Every hop carries one sentence of why the packet exists. The hops are the resume brief, the relaunch note, the context recovered after a compaction and the continuity save. The sentence stays short, one sentence, so a tight budget cannot drop the reason the work exists.

The sentence comes from the packet itself when the packet states one. A packet with none borrows the nearest phase parent's purpose, then the Objective from its `goal.md`. A hop that finds no text leaves the line out and recovers as before.

### How It Works

#### Where The Sentence Comes From

One reader supplies the sentence for every hop. It looks for a `### Purpose` heading first. Without that heading it reads a paragraph labelled `Purpose:` inside a `## PROBLEM & PURPOSE`, `## PURPOSE` or `## ROOT PURPOSE` section. Failing that it reads the opening paragraph of a `## PURPOSE` or `## ROOT PURPOSE` section. The opening paragraph of a combined problem and purpose section states the problem, so it never counts as the purpose.

When the packet states no purpose, the reader takes the nearest phase parent's purpose. When no parent states one, it takes the Objective from the packet's `goal.md`. Two layout sentences never count. One describes the child phases below. The other asks for lean parent documentation. The bare token `UNKNOWN` and a template placeholder never count either.

#### Line Shapes

The reader prints one of three labels. `Purpose:` names the packet's own sentence. `Parent purpose (<repo-relative parent folder>):` names a sentence inherited from a phase parent and the folder it came from. `Goal objective:` names the Objective from `goal.md`. A compaction adds a `Problem:` line under the purpose when the packet states one.

#### Hops

The resume brief puts the sentence in its second row. The relaunch note opens its `## Goal` with the sentence. Both follow the rule in their command text.

The compaction hooks on Claude, Codex and Pi print the section through the reader. The section leads the output, so the reason the work exists survives the budget cut.

Each save stores the sentence as `packet_purpose` in the continuity block. OpenCode prints none.

### Implementation

| File | Layer | Role |
|---|---|---|
| `runtime/lib/spec/packet-purpose.ts` | Shared | Reads the purpose and problem, walks to the nearest phase parent and falls back to the goal Objective. |
| `runtime/hooks/claude/session-prime.ts` | Handler | Leads a Claude or Codex compaction recovery with the `## Packet Purpose` section. |
| `runtime/hooks/pi/session-compact-context.ts` | Handler | Adds the same section to the Pi compaction message, including from a subfolder. |
| `runtime/cli/core/workflow.ts` | Handler | Writes `packet_purpose` into the continuity block on save. |
| `.skilled/hooks/session-handover/lib/nudge.cjs` | Shared | Tells the relaunch note to open `## Goal` with the purpose line. |
| `.skilled/commands/speckit/handoff.md` | Script | Defines the note rules, including the purpose line and the parent and goal fallbacks. |
| `.skilled/commands/speckit/assets/speckit-resume.yaml` | Script | Carries the purpose row for the resume brief in both modes. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/tests/packet-purpose.vitest.ts` | Vitest | Resolution from the packet, the nearest parent and the goal Objective, the three line shapes and the excluded text. |
| `runtime/tests/hook-session-start.vitest.ts` | Vitest | The Claude compact recovery leads with the section and omits it when no packet purpose exists. |
| `runtime/tests/compaction-adapters.vitest.ts` | Vitest | The Pi adapter carries the section, walks up from a subfolder and keeps the recovery when the purpose is absent. |
| `.skilled/hooks/session-handover/tests/nudge.test.cjs` | Node test | The relaunch note opens its Goal with the purpose line and keeps the parent and goal fallbacks. |
| `runtime/cli/tests/test-phase-command-workflows.js` | Node test | The resume and handoff workflow assets keep the shared purpose row and line shapes. |

### Related

- [Session handover loop](feature-catalog-context-preservation-session-handover.md#session-handover-loop) - the handoff note that opens with the purpose line.
- [Handoff history lookup](#handoff-history-lookup) - the lookup a claimed handoff offers for the sender's earlier turns.
- [Packet purpose on resume](../manual-testing-playbook/plugins-and-hooks/packet-purpose-resume.md) - the operator scenario for the resume brief.
- [Packet purpose on relaunch](../manual-testing-playbook/plugins-and-hooks/packet-purpose-relaunch.md) - the operator scenario for the relaunch note.
- [Packet purpose after a Claude compaction](../manual-testing-playbook/plugins-and-hooks/packet-purpose-claude-compaction.md) - the operator scenario for the Claude recovery.
- [Packet purpose after a Pi compaction](../manual-testing-playbook/plugins-and-hooks/packet-purpose-pi-compaction.md) - the operator scenario for the Pi recovery.
- [Packet purpose on save](../manual-testing-playbook/plugins-and-hooks/packet-purpose-save.md) - the operator scenario for the continuity save.
