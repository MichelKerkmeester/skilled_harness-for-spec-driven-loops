---
title: "Implementation Summary"
description: "Built the hop-0 operator instruction carry: prepare captures the first user turn at hop 0 through the shared session readers, the note carries it across every hop and claim prints it verbatim inside a per-render random fence under a history preamble, bounded to 2000 characters."
trigger_phrases:
  - "carry operator instruction implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/001-carry-operator-instruction"
    last_updated_at: "2026-12-17T12:50:08Z"
    last_updated_by: "generate-context"
    recent_action: "Built, verified, merged and pushed (48b783b0096, docs c07c334b4b4, merge 4fc71447ec2)"
    next_safe_action: "None; phase complete"
    packet_purpose: "Purpose: Every hop claim prints the operator's own hop-0 instruction verbatim, framed as history from the first session rather than a standing instruction, bounded by a character budget."
    blockers: []
    key_files:
      - ".skilled/hooks/session-handover/lib/relaunch-core.cjs"
      - ".skilled/hooks/session-handover/bin/session-handover.cjs"
      - ".skilled/hooks/session-handover/handoff-protocol.md"
      - ".skilled/commands/speckit/handoff.md"
    session_dedup:
      fingerprint: "sha256:d98e427f825f6b8c700537f5d0556ecac0f75abe981b3cdd56098044799ff7c1"
      session_id: "implement-001-carry-operator-instruction"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "804dc005-f014-40d1-9c3f-76948b4f591e"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-17T12:50:08Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 001-carry-operator-instruction |
| **Status** | Complete |
| **Completed** | 2026-12-17 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Every claim now prints the operator's own first message from the session that opened the loop. The first `prepare` reads that message from the runtime's transcript through the shared session readers, cuts it to one character budget and stores it. Every hop after that copies the stored text unchanged, and `claim` prints it verbatim under a one-line preamble that marks it as history from hop 0 rather than a standing instruction, between two fences drawn from one token minted for that render alone.

### Phase 1: carry-operator-instruction

At hop 0 the operator's instruction is the session's first user turn, so that is what `prepare` reads: `readSession` from `.skilled/hooks/shared/session-readers/index.mjs`, the first projected `user` entry, its text blocks only. The injected context a reader reports separately is never read, and no hop above 0 reads a transcript at all, because there the first message is the claim seed.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/hooks/session-handover/lib/relaunch-core.cjs` | Modified | Resolved, bounded, stored and read the instruction; carried it off the claimed note; stored it in the pending record |
| `.skilled/hooks/session-handover/bin/session-handover.cjs` | Modified | Captured at the hop-0 `prepare`, wrote the note field, rendered the block at `claim`; the entry point now awaits |
| `.skilled/hooks/session-handover/tests/relaunch-core.test.cjs` | Modified | Six cases: record field, note round trip, budget, capture, reader refusal, carry at a later hop |
| `.skilled/hooks/session-handover/tests/session-handover-cli.test.cjs` | Modified | Five cases: hop-2 carry, absent field, over budget, two renders, hostile fence and preamble text |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

`prepare` calls `core.resolveOperatorInstruction` before it writes the record. At hops 0 that function asks the shared readers for the session's projected entries with the locator the runtime uses: a transcript for Claude and Codex, a session folder for Vibe, and for Pi and OpenCode the folder the session ran in, resolved by the same placement the history lookup uses. It keeps the first `user` entry, joins its text blocks, drops leading and trailing transport whitespace and cuts the result to `OPERATOR_INSTRUCTION_MAX_CHARS`, which is 2000. The value is passed into `core.preparePending`, which writes it as the record's `operatorInstruction`, and `core.recordOperatorInstruction` writes the same text onto the note the hand-over names.

Every hop above 0 copies that text off the note the session claimed, found by the session id the note records as `claimed_by`. It never re-reads a transcript at those hops.

`claim` reads the note it has just claimed and prints the block when the field is present: a blank line, the preamble line, the opening fence, the text unchanged, the closing fence. The token inside both fences is 16 random bytes from `crypto.randomBytes`, so two renders never share one, and a text that happens to contain the token is re-fenced with a fresh one rather than printed unfenced.

### The carrier: what survives a relaunch

Three candidates were examined before choosing, and only one survives the trip.

1. The relaunch record does not. `consume` unlinks it under the record lock before the wrapper relaunches, so by the time the next session starts there is no record to read.
2. The next hop's `SKILLED_LOOP_*` environment does not carry it either. The wrapper re-exports a fixed set of scalars for the launch, so passing the text through would mean editing the wrapper, and it would still have to be re-read at claim time, which happens hours later and often outside the loop.
3. The claimed note does. It is the one artifact the next session reads, `claim` already parses its frontmatter, and `prepare` already writes note fields (`goal_packet`, `goal_ended`). So the field is `operator_instruction`, JSON encoded to keep its own line breaks inside the one `key: value` line the frontmatter format allows, and a value that no longer decodes reads as absent.

That is the smallest carrier that survives, and it is the one built. The record keeps its `operatorInstruction` field as the prepare result the sending side reports and logs.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Carry the text on the note's frontmatter, not on the relaunch record | `consume` removes the record before the relaunch, while the note is what the next session claims and what `claim` already parses |
| Keep an `operatorInstruction` field on the record too | The prepare result is what the sending side reports and logs, and it is where a hop-0 capture is proven to have happened |
| One budget, `OPERATOR_INSTRUCTION_MAX_CHARS` = 2000, applied at capture and at every read | A stored value and a printed value can never disagree about the limit if both go through the same cut |
| JSON encode the frontmatter value | The note's frontmatter is one `key: value` line per field, so an operator prompt with line breaks needs an encoding to stay one line, and an undecodable value fails to absent rather than to garbage |
| Render inside a fence minted per render, and re-mint if the text contains the token | The stored text was captured before any token existed, so it cannot close a block drawn after it |
| Take the claimed note's instruction when a hop-0 first turn is a claim seed | A loop started from a printed claim command counts no hops, yet its first message is the seed; a live capture on a manually claimed session showed the seed would otherwise be stored as the instruction |
| Capture only at hops 0, and never touch a reader's injected channel | After hop 1 a session's first message is the claim seed, and injected context is hook text rather than the operator |
| Fail open on every path | A hand-over must never fail for want of the instruction, so a refused reader, a missing note or an unwritable note stores nothing and prepare continues as it did before |
| Borrow the design only from Hapimatic | Hapimatic is AGPL-3.0, so no code is copied |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline handover suite, before any edit | `node --test .skilled/hooks/session-handover/tests/*.test.cjs` printed 1054 cases, 1054 pass, 0 fail, run from an operator shell. A run from inside a child worker reported 34 adapter failures, which come from that environment and not from the code |
| Handover suite after the change | Same command printed 1067 cases, 1067 pass, 0 fail: 13 new cases and no regression |
| The new cases fail without the change | With both source files reverted the suite reports 46 failures, and every one of them is a new case except the absence case, which asserts that nothing is printed and so passes either way |
| Strict spec validation | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <packet> --strict` printed `RESULT: PASSED` |
| Syntax | `node --check` on both changed sources exited 0 |
| Manual claim render | A note carrying a two-paragraph instruction printed the note body, the preamble, the opening fence, the text unchanged, the closing fence, then the closing `complete` step; the block is quoted in `spec.md` Measured Behavior |
| Cost of the capture | Measured through `readSession` on a written log: 2 MiB takes 44 ms, 17 MiB takes 451 ms, 40 MiB takes 1101 ms. It runs once, on the hop-0 prepare only, so a loop start pays it once. The one existing case that hands prepare a 17 MiB log now measures its spawn against a 20-second guard instead of the shared 5-second one, which is a hang guard rather than a speed requirement, and the same case asserts the operator turn is captured from a log that size |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The carry rides the loop's notes.** A hop whose session never claimed a note has no copy to read, and the outside-the-loop `keep` path writes no field, so those claims print no block. Workaround: the loop is the path that hops, and its notes always carry the field once the hop-0 prepare wrote it.
2. **A long instruction is cut with no marker.** The text stops at 2000 characters, so an operator prompt over that ends mid-sentence at the closing fence. Workaround: none needed for the intended prompts; raise the constant if a longer one must survive whole.
3. **The capture trusts each reader's own separation.** Claude and Pi report injected context beside the conversation, Codex and OpenCode drop their own injected user turns, and Vibe has no such channel, so a Vibe session whose first user entry is host text would store that text.
4. **Pi and OpenCode need a checkout the history lookup can place.** Their readers are keyed by the folder the session ran in, so a folder with no checkout above it captures nothing and the hop carries no instruction.
5. **The hop-0 prepare reads the whole transcript once.** A log of 17 MiB costs about 450 ms and a log of 40 MiB about 1.1 s, because the shared reader projects every entry. It is paid once per loop rather than once per hop, and no hop above 0 reads a transcript at all.
<!-- /ANCHOR:limitations -->
