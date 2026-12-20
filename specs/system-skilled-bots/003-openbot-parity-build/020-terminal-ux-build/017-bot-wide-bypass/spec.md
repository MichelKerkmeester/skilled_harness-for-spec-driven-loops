---
title: "Feature Specification: Approve all from one bot for a few hours"
description: "A standing grant covers one bot and one action kind, so an operator who trusts a bot for an afternoon still answers each new kind and every question the classifier files under other. This packet adds a bot-wide bypass: one answer approves every kind but the four ungated ones for up to 24 hours, shown on the screen while live and revocable like any grant."
trigger_phrases:
  - "bot wide bypass"
  - "phase 17 bot wide bypass"
  - "approve all from bot"
  - "bypass grant"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Approve all from one bot for a few hours

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-20 |
| **Branch** | `worktrees/786-bots-tui-fidelity-and-bypass` |
| **Parent Spec** | ../spec.md |
| **Phase** | 17 of 17 |
| **Predecessor** | 016-astra-mockup-fidelity |
| **Successor** | None |
| **Handoff Criteria** | Every AC row Met, the runtime vitest and the crate gate green, and USER-GUIDE.md describing the bypass |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 17** of the terminal UX build. On 2026-12-20 the operator asked for a way to stop answering one trusted bot for a while. Offered three shapes, they chose "Bot-wide bypass (Recommended)": an "Approve all from <bot> for N hours" answer, one grant covering every action kind for that bot, a length choice up to 24 hours, revocable from the grants list, built in the runtime, the CLI and the screen, with a clear BYPASS mark on screen while it is live. Asked how far it reaches, they chose "All but the four risky kinds (Recommended)": it covers every kind including `other`, while `send`, `merge`, `deploy` and `credentials` still ask each time with their nonce-bound approval.

**Scope Boundary**: The grant store, the runner's grant check, the answer path, the `bots` CLI, the screen's decision card, panel and bot page, and USER-GUIDE.md. No change to the ungated approval, the injection scan or the roster.

**Dependencies**:
- The standing grant store in `runtime/lib/state-root.ts` and the grant check in `runtime/lib/runner.ts`.
- The screen's existing `grants list --json` read and revoke write.

**Deliverables**:
- A bypass grant record per bot, honoured by the runner.
- `bots answer <item> <text> --scope bypass --expires <hours>` and bypass rows in `bots grants list`.
- A card row with a length choice, a BYPASS mark while live and revoke from the grants list on the screen.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A standing grant names one bot and one action kind (`grantIdFor` in `runtime/lib/state-root.ts`), and the kind `other` is refused outright (`grant-kind-too-wide`). An operator who trusts a bot for an afternoon still answers every new kind it asks about and every question the classifier cannot place, one at a time.

### Purpose
One answer lets a trusted bot run unasked for up to 24 hours on everything but the four ungated kinds, and the screen shows that it is in force until it ends or is revoked.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node .skilled/bin/bots.cjs answer item-x approve --scope bypass --expires 4
bots: --scope takes once, deny or always
usage: bots [<verb>] [id] [--repo <path>] [--skilled-tree <path>]
exit=2
$ node .skilled/bin/bots.cjs grants list
bots: no live grants
A grant appears here once you answer a question with --scope always --expires <hours>.
exit=0
```
The runner asks a grant only when the question has no options, its words name exactly one kind, every declared kind matches and the word may earn a grant (`runtime/lib/runner.ts` grant check). `readLiveGrant` returns null for the kind `other`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a bypass grant record per bot to the grant store, written, read, listed and revoked beside the kind grants.
- Teach the runner to let a live bypass answer an option-free question whose classified, named and declared kinds are all outside the ungated four, after the injection skip.
- Add `--scope bypass --expires <hours>` to `bots answer` from the terminal, and show bypass rows in `bots grants list`.
- Add the screen's card row with a length choice, the BYPASS mark and its revoke from the grants list.
- Describe the bypass in USER-GUIDE.md.

### Out of Scope
- Bypassing `send`, `merge`, `deploy` or `credentials` - the operator chose to keep their nonce-bound approval.
- A bypass given from a chat channel - a grant wider than any kind grant comes only from the terminal, as ungated kind grants do today.
- Answering choice questions - a bypass answers approve, which is no option of a choice question.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/lib/state-root.ts` | Modify | Bypass record write, live read, list and revoke |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modify | Bypass eligibility in the grant check |
| `.skilled/skills/system-skilled-bots/runtime/lib/answer.ts` | Modify | The bypass scope on an answer |
| `.skilled/bin/bots.cjs` | Modify | `--scope bypass`, usage text, grants list rows |
| `.skilled/skills/system-skilled-bots/runtime/tests/*.vitest.ts` | Modify | Store, runner, answer and CLI coverage |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/overlay.rs`, `src/update/overlay.rs` | Modify | Bypass card row and length choice |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs`, panel row component | Modify | BYPASS mark while live |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | The bypass scope, reach and revoke |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/lib/state-root.ts
.skilled/skills/system-skilled-bots/runtime/lib/runner.ts
.skilled/skills/system-skilled-bots/runtime/lib/answer.ts
.skilled/bin/bots.cjs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/overlay.rs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A bypass grant is stored per bot under the id `<bot>.bypass`, ends within 1 to 24 whole hours, and is read live only when it is well formed, not future-dated and not past its end, as kind grants are. A second bypass for the same bot replaces the first and the grant history records issue, replace and revoke. |
| REQ-002 | The runner lets a live bypass answer a question only when the question has no options and its classified kind, every kind its words name and every kind it declares are outside `send`, `merge`, `deploy` and `credentials`. The kind `other` is covered. A run whose given text or tool results tripped a high injection rule is asked, never answered by the bypass. |
| REQ-003 | An ungated question under a live bypass still parks with its argument-bound, single-use approval, unchanged. |
| REQ-004 | `bots answer <item> <text> --scope bypass --expires <hours>` writes the bypass and answers the item approve; it is refused from a chat surface, on an ungated item, on a choice question, for a NO answer and without valid hours, writing nothing on a refusal. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | `bots grants list` and `--json` show a live bypass as kind `bypass`, and `bots grants revoke <bot>.bypass` removes it. |
| REQ-006 | The decision card offers "Approve all from <bot> for N h" with a length choice of 1, 4, 8 or 24 hours on a decision item that is option-free and not ungated, behind the same confirm step as the grant row. |
| REQ-007 | While a bypass is live, the bot's panel row and its bot page show a BYPASS mark in the warning ink with its end time, and the grants list on the screen revokes it like any grant. |
| REQ-008 | USER-GUIDE.md describes the bypass scope, its reach, its refusals and how to revoke it. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: With a live bypass, an option-free `other` question and a `write` question are answered by the runner, and a `send` question parks with its nonce.
- **SC-002**: The runtime vitest and the crate gate pass with at least their baseline counts.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The kind grant code paths in the store and runner | A shared change could loosen kind grants | Bypass reads go through their own function; kind grant tests stay unchanged and green |
| Risk | A question naming an ungated kind in an inflected form slips past the bypass | High | Use `mentionedKinds` and `declaredKinds`, which already read inflected forms, and test `Deploy`, `deploying` and an `[ACTION: send]` token |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Security
- **NFR-S01**: A bypass never answers an ungated kind, never answers after a high injection hit and is never given from a chat surface.
- **NFR-S02**: A doubtful bypass file grants nothing: a damaged, future-dated or over-long record reads as no bypass.

### Reliability
- **NFR-R01**: A bot child cannot read or revoke the bypass, as the grants verb is already barred inside a run.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: `--scope bypass` with no `--expires` is refused `grant-expiry-required`.
- Maximum input: `--expires 25` is refused `grant-expiry-over-cap`; 24 is accepted.
- Failure path: a bypass that ends mid-run answers nothing after its end; the next question parks.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 15/25 | Store, runner, answer, CLI, screen and guide |
| Risk | 16/25 | Widens what runs unasked; guarded by the ungated four and the injection skip |
| Research | 5/20 | The grant code is mapped above |
| **Total** | **36/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. Shape and reach were answered 2026-12-20: "Bot-wide bypass (Recommended)" and "All but the four risky kinds (Recommended)".
<!-- /ANCHOR:questions -->
