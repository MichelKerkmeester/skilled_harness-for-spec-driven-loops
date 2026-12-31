---
title: "Feature Specification: Quiet hours and repeat window for delivery"
description: "Holds a bot's completed-run notice to its declared targets during one quiet window and collapses the same news from two runs inside one repeat window. Questions, approvals, failed runs and replies to a person always pass. Both windows are optional keys in the existing delivery settings."
trigger_phrases:
  - "quiet hours"
  - "repeat window"
  - "phase 3 quiet hours"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/003-quiet-hours"
    last_updated_at: "2026-12-30T09:35:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "spec-003-quiet-hours"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Quiet hours and repeat window for delivery

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 13 |
| **Predecessor** | 002-watches |
| **Successor** | 004-old-secrets-notice |
| **Handoff Criteria** | The two optional delivery keys, the hold and repeat behavior, the reply pass, tests on macOS and Linux, the user guide, the feature catalog, the manual testing playbook scenario with the next free BOT number and the changelog file of the next version are done and validate. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the Rupert upgrades for Skilled Bots specification.

**Scope Boundary**: One quiet window and one repeat window as optional keys in the existing `delivery` object of `BOT.md`. The windows cover only notices to the declared targets. A run whose request carries a reply target is never held and never counted as a repeat. No new verb, no new channel, no periodic job, no schedule change and no database.

**Dependencies**:
- `parseDelivery` reads the `delivery` object and refuses unknown keys in `.skilled/skills/system-skilled-bots/backend/lib/definition.ts:499-522`.
- `deliverRecord` sends queued delivery entries after the terminal record exists in `.skilled/skills/system-skilled-bots/backend/lib/delivery.ts:534-745`.
- The delivery claim folder sits under the identity state root in `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts:567`.

**Deliverables**:
- Two optional keys in the `delivery` settings of `BOT.md`.
- A quiet-hour hold that keeps a completed-run notice queued and releases it with the first delivery pass after the window. No new periodic job.
- A repeat window that sends the same news from two completed runs once.
- A reply to a person that passes both windows.
- Tests on macOS and Linux, user guide text, feature catalog updates, one manual testing playbook scenario with the next free BOT number and the changelog file of the next version.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A bot with delivery targets tells them about every completed run. The only duplicate guard is the notice key of one run and one channel, so two runs that carry the same news each send a notice. Nothing holds a completed-run notice back at night or while the operator sleeps.

### Purpose
A completed-run notice waits until a quiet window ends and the same news from two runs inside a repeat window goes out once. The notice carries no text of the answer, so two completed runs with different answers count as the same news (`backend/lib/delivery.ts:272`). A question, an approval, a failed run and a reply to a person still pass at once. A held notice goes out with the first delivery pass after the window and no new periodic job is added.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "quietHours|repeatWindow" .skilled/skills/system-skilled-bots/backend/lib .skilled/skills/system-skilled-bots/app/src
exit 1
$ rg -n "key !== 'escalateAfter'|escalateAfterMs|noticeKey\(input.runId" .skilled/skills/system-skilled-bots/backend/lib/definition.ts .skilled/skills/system-skilled-bots/backend/lib/delivery.ts
.skilled/skills/system-skilled-bots/backend/lib/delivery.ts:163:  escalateAfterMs?: number | null;
.skilled/skills/system-skilled-bots/backend/lib/delivery.ts:587:  const escalateAfterMs = item !== null && typeof input.escalateAfterMs === 'number' && input.escalateAfterMs > 0 ? input.escalateAfterMs : null;
.skilled/skills/system-skilled-bots/backend/lib/delivery.ts:624:          const key = noticeKey(input.runId, entry.channel);
.skilled/skills/system-skilled-bots/backend/lib/delivery.ts:625:          if (escalateAfterMs !== null && holderQueued) {
.skilled/skills/system-skilled-bots/backend/lib/delivery.ts:726:  if (item !== null && escalateAfterMs !== null && waiting.length > 0) {
.skilled/skills/system-skilled-bots/backend/lib/delivery.ts:732:          afterMs: escalateAfterMs,
.skilled/skills/system-skilled-bots/backend/lib/definition.ts:82: * Where a run's outcome is announced. escalateAfterMs is present only when the
.skilled/skills/system-skilled-bots/backend/lib/definition.ts:89:  | { mode: 'targets'; targets: string[]; onFailure: string[] | null; escalateAfterMs?: number };
.skilled/skills/system-skilled-bots/backend/lib/definition.ts:505:  const unknown = Object.keys(raw).find((key) => key !== 'targets' && key !== 'onFailure' && key !== 'escalateAfter');
.skilled/skills/system-skilled-bots/backend/lib/definition.ts:520:      ...(escalate.value === null ? {} : { escalateAfterMs: escalate.value }),
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add two optional keys `quietHours` and `repeatWindow` inside the existing `delivery` object of `BOT.md`, off when absent.
- Apply both windows to completed-run notices sent to declared targets.
- Let a run whose request carries a reply target pass both windows and never count it as a repeat.
- Keep a held notice as `queued` entries in its run record and record a hold file under the identity state root.
- Release a held notice on the first delivery pass at or after the quiet window ends and never remove it from the record.
- Send the same news from two completed runs once inside the repeat window and record the second entry `not-attempted` with evidence `repeat-window`. The kept-worktree line is not part of the same-news check. The notice carries no text of the answer, so two completed runs with different answers count as the same news (`backend/lib/delivery.ts:272`).
- Read the quiet window in the host time zone by default and in an optional IANA time zone named in the same object.
- Prove the behavior with unit tests on macOS and Linux, one manual testing playbook scenario with the next free BOT number and updated user guide, feature catalog and the changelog file of the next version.

### Out of Scope
- Questions, approvals, failed runs and replies to a person - they always pass both windows.
- A new delivery channel, target or verb - the feature extends the delivery settings that exist.
- A new periodic job - a held notice goes out with the first delivery pass after the window.
- A change to a bot schedule or to the runner schedule - quiet hours only gate delivery.
- A settings screen in the terminal app - `BOT.md` remains the place to set delivery keys.
- A database service, an open port or a new package - state stays in files under the state root.
- A recipe change - recipes keep their current delivery values.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Modify | Extend the `Delivery` type and parse `quietHours` and `repeatWindow` |
| `.skilled/skills/system-skilled-bots/backend/lib/delivery.ts` | Modify | Gate sends, write and read hold markers, fingerprint the same news and release held notices |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Modify | Add hold folder and recent folder path helpers under the identity state root |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Modify | Pass the delivery settings and call the release pass before a new run delivers |
| `.skilled/bin/bots.cjs` | Modify | Call the release pass on a drain pass and on a channel listener tick |
| `.skilled/skills/system-skilled-bots/backend/tests/definition.vitest.ts` | Modify | Test parse, refusals and the off default |
| `.skilled/skills/system-skilled-bots/backend/tests/delivery.vitest.ts` | Modify | Test pass-through, reply target, hold, release, repeat, midnight, time zone and sleep |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | Document the two keys in section 3.5 |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/feature-catalog/operator-loop/run-delivery.md` | Modify | Describe the quiet and repeat gates |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/feature-catalog/definition/bot-definition-contract.md` | Modify | Describe the two delivery keys and their refusals |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/worktree-and-delivery/quiet-hours-and-repeat-window.md` | Create | Add the scenario with the next free BOT number |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md` | Modify | Link the scenario with the next free BOT number in the index |
| `.skilled/skills/system-skilled-bots/changelog/` | Create | Write the changelog file of the next version with the release note for the two delivery keys |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `parseDelivery` accepts optional `quietHours` and `repeatWindow` keys inside `delivery`. Absent keys leave delivery as today. An invalid value is refused with `delivery.quietHours-invalid`, `delivery.timeZone-invalid` or `delivery.repeatWindow-invalid`. |
| REQ-002 | A run whose request carries a reply target (a chat that asked) passes both windows. It is never held and never counted as a repeat. The windows cover only notices to the declared targets. |
| REQ-003 | A parked question, an approval and a failed run pass both windows unchanged. The gate reads the run record to decide. |
| REQ-004 | A completed-run notice to the declared targets that is due inside the quiet window is held. Its delivery entries stay `queued`, no claim file is made and a hold file under the identity state root records the run id, bot id and window settings. |
| REQ-005 | The first delivery pass at or after the quiet window end sends a held notice through the normal `deliverRecord` path. A pass that still falls inside a quiet window holds it again. A held notice is never removed or marked dropped. No new periodic job is added. |
| REQ-006 | Two completed-run notices of one bot to declared targets with the same news inside the repeat window send once. The same news is the same bot id, outcome word, exit reason and pull request (none or the same URL). The kept-worktree line is not part of what makes two notices the same. The notice carries no text of the answer, so two completed runs with different answers count as the same news (`backend/lib/delivery.ts:272`). The second entry is recorded `not-attempted` with evidence `repeat-window`. |
| REQ-007 | A quiet window that spans midnight (`from` later than `to`) is read correctly. An explicit IANA `timeZone` is used when set and the time zone of the host is used when absent. A `from` equal to `to` is refused. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-008 | The release pass runs on three existing triggers: before a new run delivers in `runner.ts`, on each channel listener tick and on each `bots drain` pass in `.skilled/bin/bots.cjs`. After a machine wake past the window end the first delivery pass that runs sends the held notice. No new periodic job is added. |
| REQ-009 | The user guide section 3.5, the two feature catalog files, the manual testing playbook scenario with the next free BOT number and the changelog file of the next version name `quietHours` and `repeatWindow`. The guide states plainly that a held notice goes out with the first delivery pass after the window, that an absent `timeZone` uses the host time zone, that the kept-worktree line does not make two notices the same and that the notice carries no text of the answer. Tests pass on macOS and Linux. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Inside the quiet window a completed-run notice to declared targets records no send and leaves its entries `queued`, then the first pass at the window end sends it once.
- **SC-002**: A parked question, an approval and a failed run send inside the quiet window without waiting.
- **SC-003**: Two completed runs with the same news inside the repeat window produce one send and one entry with evidence `repeat-window`. Two completed runs with different answers count as the same news because the notice carries no text of the answer.
- **SC-004**: With neither key set, the existing delivery tests pass without a changed result.
- **SC-005**: A run whose request carries a reply target sends inside both windows and is never held and never counted as a repeat.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Node `Intl.DateTimeFormat` with IANA time zone data, present in the runtime Node 22 | A host without time zone data cannot resolve an explicit zone | Refuse an unknown zone at definition parse with `delivery.timeZone-invalid` and test the refusal |
| Risk | A desktop-only host with no chat listener and no new run runs no pass at the window end | A held notice waits for the next delivery pass | No new periodic job is added. Release on every existing trigger and state plainly in the guide that a held notice goes out with the first delivery pass after the window |
| Risk | A repeat window hides a notice the operator wanted | An operator reads a run as silent | Record `not-attempted` with evidence `repeat-window` in the run record and test that the record shows it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The quiet and repeat check reads only local state files and adds no subprocess before a send.
- **NFR-P02**: One delivery pass reads at most one hold file per held run and one recent file per bot.

### Security
- **NFR-S01**: A hold file holds only the run id, bot id and window settings and never notice text or a secret value.
- **NFR-S02**: Hold and recent files are owner-only with mode 0600 under the identity state root.

### Reliability
- **NFR-R01**: The quiet gate never removes a queued entry and never writes a claim for a held notice.
- **NFR-R02**: A damaged hold marker leaves the run queued. A damaged recent file does not suppress a notice.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a bot with no `quietHours` and no `repeatWindow` behaves as today.
- Maximum input: `repeatWindow: 24h` is the largest accepted value.
- Failure path: a bad window, a bad zone or a bad duration is refused at definition check with the named `delivery.*` reason.
- Midnight: `from: "22:00"` and `to: "07:00"` holds from 22:00 through 06:59 and releases at 07:00.
- Another time zone: an explicit `timeZone` decides the wall clock. When the key is absent the time zone of the host counts.
- Reply target: a run whose request carries a reply target passes both windows and is never counted as a repeat. The windows cover only notices to the declared targets.
- Same news with a kept worktree: the kept-worktree line is not part of what makes two notices the same.
- Different answers: the notice carries no text of the answer, so two completed runs with different answers count as the same news (`backend/lib/delivery.ts:272`).
- Daylight saving: the check compares the zone's current wall-clock minutes, so a jump follows the zone clock.
- Sleep past the window end: the first delivery pass after the window end sends the held notice late and no notice is dropped.
- Two held notices with the same news: the earlier one sends at the window end and the later one records `repeat-window`.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | Two parser keys, one gate, two path helpers and three call sites in one backend |
| Risk | 7/25 | Delivery timing changes for completed notices only, with off defaults |
| Research | 5/20 | Research rank 4 and the existing delivery code are read |
| **Total** | **20/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None for the operator.

Settled by the lead on 2026-12-30:
- No new periodic job. A held notice goes out with the first delivery pass after the window. The guide states this limit plainly.
- Without `timeZone` the time zone of the host counts.
- The kept-worktree line is not part of what makes two notices the same.
- A reply to a person passes both windows. A run whose request carries a reply target (a chat that asked) is never held and never counted as a repeat. The windows cover only notices to the declared targets.
- The notice carries no text of the answer, so two completed runs with different answers count as the same news (`backend/lib/delivery.ts:272`).
- `.opencode/bin` and `.opencode/skills` are symbolic links to `.skilled`. No separate file copy exists.
- No fixed playbook number and no fixed changelog file name is named because phases may land in any order. The spec uses the next free BOT number and the changelog file of the next version.
<!-- /ANCHOR:questions -->

---
