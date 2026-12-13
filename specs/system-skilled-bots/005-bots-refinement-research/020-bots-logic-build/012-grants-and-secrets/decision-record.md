---
title: "Decision Record: Phase 12: grants-and-secrets"
description: "How a standing grant is narrowed to one target and leaves a history, how stored secrets are kept apart and matched in encoded form, how tests stay off the login keychain, and how often a stranger hears a refusal."
trigger_phrases:
  - "grant target decision"
  - "grant history file decision"
  - "same-user secrets model decision"
  - "stranger refusal cooldown decision"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/012-grants-and-secrets"
    last_updated_at: "2026-12-13T12:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Recorded the three design decisions before the code they govern"
    next_safe_action: "Review and merge the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-012"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Decision Record: Phase 12: grants-and-secrets

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
### ADR-001: A standing grant may name one target, and every grant change is logged

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-13 |
| **Deciders** | The phase builder, under the research's rank 19 order to write a design note first |

---

<!-- ANCHOR:adr-001-context -->
### Context

A standing grant covers one bot and one kind of action for at most 24 hours. A send grant therefore approves every send that bot asks about, to anyone, until it ends. Writing a new grant for the same bot and kind overwrites the file, and a revoke deletes it, so nothing records who granted what or when it ended. The question a bot parks is free text, so the runtime has no structured field that names where an action goes.

### Constraints

- Grants stay one bot, one kind and 24 hours (goal decision D1). A target may only narrow a grant.
- A doubtful grant grants nothing, and a target check that cannot read the action must ask (NFR-S02).
- The history holds ids, bots, kinds, targets, actors and times, never a secret value (NFR-S01), and a failed append never blocks the grant change (NFR-R01).
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: an optional target on the grant file, read from `answer --scope always --target <type>:<value>`, checked in the runner beside the injection-warning guard, plus an append-only `grants-history.jsonl` in the identity folder.

**How it works**:
- A target is `recipient:<email or @handle>`, `channel:#<name>` or `domain:<host>`, stored lower-cased. A malformed one is a usage refusal at exit 2, and `--target` needs `--scope always`.
- The runner reads every destination the question names: an email address (a recipient, with its domain), an `@handle` (a recipient), a `#name` (a channel) and the host of a URL (a domain). A targeted grant answers only when the question names at least one destination and the grant covers every one. A recipient grant covers the same address or handle, a channel grant the same channel, and a domain grant an address or URL on that host or a subdomain of it. A question that names no destination, or one the grant does not cover, asks the operator. So does a question that holds anything place-like the reader does not read beside the destinations it did: a bare host, a phone number, a chat platform id, a stray or full-width `@` or `#`, a handle in another script, another URL scheme, or a read destination listed beside a plain name. A URL's host is read with the WHATWG URL parser Node uses, so a backslash or an `@` in a URL reads as Node reads it. A grant with no target behaves as before.
- The grant id stays `<botId>.<kind>`, so a new grant for the same bot and kind replaces the old one whatever its target.
- Each write appends `issue`, or `replace` when a live grant already held that id, and each revoke appends `revoke`. A line carries the time, the event, the grant id, the bot, the kind, the target, the actor and, for an issue or replace, the expiry. `bots grants list --history` prints the lines, and `--json` prints them as one document. An append that fails prints one stderr line and the grant change stands.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Target read from the question text, every destination covered** | Needs no new marker grammar from bots. Fails closed on anything it cannot read | A destination written in a form the reader does not know is not seen, so the question asks | 8/10 |
| A target the bot declares in a marker, as `[ACTION: send]` declares a kind | Exact | The bot writes the marker, so a steered bot could declare the granted target and send elsewhere | 3/10 |
| One grant file per target | Several narrow grants at once | Breaks one grant per bot and kind (D1) and the revoke ids the screen reads | 4/10 |

**Why this one**: it narrows a grant without trusting the bot's own claim about where an action goes, and its failure mode is the operator being asked.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- A send grant can be held to one chat, one address or one domain.
- Every grant issue, replacement and revoke leaves a line that survives the revoke.

**What it costs**:
- A targeted grant asks more often: a question that names its destination in a form the reader does not know is not answered by it. Mitigation: the operator answers, and an untargeted grant still works as before.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A `#123` issue number reads as a channel | L | It is not covered by a recipient or domain grant, so the question asks |
| The history file grows without bound | L | One short line per operator action; trimming is left to the retention work |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `runtime/lib/state-root.ts`: the target type, its parser and its coverage check, the target on the grant file, and the history append and read
- `runtime/lib/answer.ts`: `answerItem` takes a target and writes it on the grant
- `runtime/lib/runner.ts`: the coverage check beside the injection-warning guard
- `.skilled/bin/bots.cjs`: `answer --target` and `grants list --history`

**How to roll back**: revert the phase merge commit. Targeted grant files still read as grants, because the reader ignores the extra key, and they then approve every action of their kind until they end, so revoke them first.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
### ADR-002: Bot secrets share one OS user, the keychain is preferred for new values, encoded leaks are matched, and tests stay off the login keychain

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-13 |
| **Deciders** | The phase builder, under the research's rank 20 order and the amendment that added REQ-007 |

---

<!-- ANCHOR:adr-002-context -->
### Context

Every bot child runs as the operator's OS user, so any child can read any stored value, in the 0600 file store or in the keychain. Separation between bots is detection: the known-secret map holds every stored value and the runtime checks text against it. That check matched only the literal value on delivery and prompts, and the post-run scan added lowercase hex, unpadded base64 and URL-encoded forms. Uppercase hex and base64url passed everywhere. The store also picked the keychain whenever a keychain program was reachable, and an email setup test that drove the CLI with no store named wrote four test items into the operator's login keychain. Re-setting a name with no store named moved it from the file store into the keychain.

### Constraints

- Separating bots by OS user is out of scope. The model is written down, not changed.
- Whether the Codex and Cursor sandboxes deny reads of the state root or network egress is UNKNOWN until an operator probe, with no bypass or skip-permission mode (goal decision D2).
- Encoded matching must not flag ordinary text.
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: four parts.

**Test guard**: under `VITEST` or `SKILLED_BOTS_TEST`, set in the process environment or in the one the caller passes, the store finds no keychain program unless the caller names a scratch `keychainPath`. The default store is then the file store, `--store keychain` is refused as unavailable, and a forget or a read runs no keychain program. The markers are the ones the Messages channel already refuses real I/O under, and a test pins the two lists equal. On Linux `secret-tool` has no keychain file, so a `keychainPath` there is the caller's statement that the program it reaches is a fake.

**Keychain preference**: a new name with no store named goes to the keychain when the host offers one, as before. A name already stored, set again with no store named, stays in the backend that holds it, so an existing install keeps reading its values where it put them. `--store` still moves a value.

**Encoded matching**: every stored value of at least 12 UTF-8 bytes also matches as lowercase hex, uppercase hex, base64 and base64url at each of the three byte offsets (the characters that also carry the bytes around the value are cut from both ends), and percent-encoding. The offsets catch base64 of `user:<value>` and `KEY=<value>`. Text is read with the line breaks inside wrapped encoder output taken out (a run of 16 or more encoding characters ending a line that the next line continues), so GNU base64, PEM and `xxd -p` output is one run. The post-run scan reads each file whole for the same reason and maps every stretch back to the original text. Delivery, answers, prompts and the post-run scan all use these forms through one helper. Environment and dotenv values stay literal-only, as before.

**The model section**: a "Secrets: one OS user, separation by detection" section in `skilled-bot-execution/references/run-queue-and-answer.md` states the same OS user boundary, what detection does and does not catch, the store's backend choice and the test guard, and marks the Codex and Cursor sandbox defaults UNKNOWN with the probe that settles them. It is a section of an existing leaf rather than a new page, because a new reference leaf would also change the mode's router, its leaf manifest and the compiled routing the routing CI checks.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Guard inside the store's program lookup** | One check covers set, read, forget and the CLI | A caller under a marker that wants a real keychain must name one | 9/10 |
| Every test passes `--store file` | No runtime change | The email test shows one missed flag writes real items | 2/10 |
| Encoded forms of every value, 8 bytes and up | Wider net | Hex and base64 of short values collide with ordinary tokens | 5/10 |

**Why this one**: the guard sits where every keychain call starts, so no test can reach the login keychain by forgetting an option.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- No test run writes to, reads from or deletes from the operator's login keychain.
- A stored value printed as uppercase hex or base64url is caught, and delivery catches the encoded forms the post-run scan already knew.

**What it costs**:
- A value of 8 to 11 bytes is matched in encoded form only where the post-run scan already matched it.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A shell with `SKILLED_BOTS_TEST` set stores real values in the file store | L | The file store is 0600 under a 0700 folder, and the output line names the backend |
| Encoded forms flag harmless text | L | Only whole values of 12 bytes and more, and a test pins a short value passing |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- `runtime/lib/secrets.ts`: the marker guard in `hostKeychainProgram` and the per-name backend preference in `setSecret`
- `runtime/lib/secret-matcher.ts`: `encodedSecretForms`
- `runtime/lib/dispatch.ts` and `runtime/lib/runner.ts`: the literal check and the post-run scan add those forms for stored values
- `skilled-bot-execution/references/run-queue-and-answer.md`: the model section, and `approval-ladder.md` names the grant target and history

**How to roll back**: revert the phase merge commit. Values stored under the guard sit in the file store and keep reading.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->

---

<!-- ANCHOR:adr-003 -->
### ADR-003: A stranger hears at most one refusal per actor every ten minutes

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-13 |
| **Deciders** | The phase builder, under the research's rank 27 |

---

<!-- ANCHOR:adr-003-context -->
### Context

A press from an actor the roster does not name is counted in `approvals.json` and answered with the not-approver reply every time. A message from such an actor, one that would start a run, is answered with the run refusal every time and is not counted at all, in every chat adapter. A stranger who presses or types repeatedly in a linked chat gets one reply per message, so the bot talks as much as the stranger does, and the operator never sees the messages in `bots channel list`.

### Constraints

- Every refused message is still counted, because `bots channel list` reads the count.
- The answer path never fails because the count could not be written.
<!-- /ANCHOR:adr-003-context -->

---

<!-- ANCHOR:adr-003-decision -->
### Decision

**We chose**: one helper, `notApproverReply`, that both refusals go through: the press refusal in the chat answer path and the run refusal each chat adapter sends. It counts the refusal, the count row gains `lastReplyAt`, and the refusal replies only when no reply went to that actor in the last ten minutes. The count and the reply decision happen in one locked write of the index. A row written before this change has no `lastReplyAt` and replies once. When the index cannot be written the reply goes out as before, so a broken file degrades to the old behaviour rather than to silence.
<!-- /ANCHOR:adr-003-decision -->

---

<!-- ANCHOR:adr-003-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Per actor, ten minutes** | One reply per stranger per burst, every press counted | A stranger in two chats hears one reply between them | 8/10 |
| Per chat | Each chat hears once | Many strangers in one group are silenced by the first | 5/10 |
| Never reply to a stranger | Silent | A person who could be added to the roster never learns why nothing happened | 4/10 |
<!-- /ANCHOR:adr-003-alternatives -->

---

<!-- ANCHOR:adr-003-consequences -->
### Consequences

**What improves**: a stranger cannot make a bot chatty, and the count still reaches `bots channel list`.

**What it costs**: a second refusal inside the cooldown is silent, so that stranger learns nothing new for ten minutes.
<!-- /ANCHOR:adr-003-consequences -->

---

<!-- ANCHOR:adr-003-impl -->
### Implementation

**What changes**: `runtime/lib/channel-approval.ts`: `countNotApprover` records the reply time, and `notApproverReply` counts and decides; the press refusal goes through it. Each chat adapter (`channel-discord.ts`, `channel-imessage.ts`, `channel-signal.ts`, `channel-slack.ts`, `channel-sms.ts`, `channel-teams.ts`, `channel-telegram.ts`, `channel-whatsapp.ts`) sends its run refusal through it, a one-expression change in each.

**How to roll back**: revert the phase merge commit. The extra `lastReplyAt` key is dropped by the old reader on its next write.
<!-- /ANCHOR:adr-003-impl -->
<!-- /ANCHOR:adr-003 -->
