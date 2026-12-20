---
title: "Implementation Plan: Approve all from one bot for a few hours"
description: "Store one bypass grant per bot beside the kind grants, let the runner honour it for option-free questions outside the four ungated kinds and after the injection skip, add the bypass scope to bots answer and the grants list, then give the screen a card row with a length choice, a BYPASS mark and its revoke."
trigger_phrases:
  - "bot wide bypass plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Approve all from one bot for a few hours

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime under `.skilled/skills/system-skilled-bots/runtime/lib`, the CommonJS CLI `.skilled/bin/bots.cjs`, the Rust `bots-ui` crate |
| **Framework** | Node with tsx, ratatui with crossterm |
| **Storage** | One JSON file per grant in the identity's `grants/` folder, plus the grant history |
| **Testing** | The runtime vitest (`npm test` in `runtime/`), the crate gate `014/scratch/verify/crate-gate.sh` |

### Overview
The bypass is one more grant file, `<bot>.bypass.json`, in the folder that already holds kind grants, so list, revoke, history and the lock come for free. The runner asks it only after a kind grant did not answer, and only for an option-free question with no ungated kind anywhere in its words or declarations, and never after a high injection hit. The CLI and the screen reuse the standing grant answer path with a new scope.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented: `spec.md` holds REQ-001 to REQ-008
- [x] Success criteria measurable: SC-001 and SC-002 each name a check
- [x] Dependencies identified: the grant store, the runner check, the answer path and the screen's grants read

### Definition of Done
- [ ] All acceptance criteria met
- [ ] The runtime vitest and the crate gate pass with at least their baseline counts
- [ ] USER-GUIDE.md describes the bypass
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
The existing grant store and approval ladder, extended by one record shape.

### Key Components
- **Grant store** (`runtime/lib/state-root.ts`): `writeBypassGrant`, `readLiveBypass`, and `<bot>.bypass` accepted by the id parser, the list and the revoke.
- **Runner** (`runtime/lib/runner.ts`): after the kind grant check, a bypass check with its own eligibility.
- **Answer** (`runtime/lib/answer.ts`): the `bypass` scope beside `always`.
- **CLI** (`.skilled/bin/bots.cjs`): `--scope bypass`, usage text, list rows.
- **Screen** (`bots-tui`): a card row with a length choice, a BYPASS mark from the grants read, revoke from the grants list.

### Data Flow
Answer with scope bypass → bypass file written → runner reads it on the next question → screen reads it through `grants list --json` and marks the bot.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| Kind grant tests in `state-root.vitest.ts`, `approval-ladder.vitest.ts` | Pin kind grant behaviour | keep unchanged and green | Runtime vitest |
| `cli-golden-output` plain usage text | Pins the usage | update for the new scope | Runtime vitest |
| Screen goldens | Pin every drawn cell | update through `BOTS_GOLDEN_WRITE=1` | Crate gate |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`: baseline, store, runner, answer and CLI, screen, guide, verification.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Bypass write, live read, list, revoke | vitest |
| Integration | Runner answers `other` and `write`, parks `send`, skips after an injection hit | vitest |
| CLI | `--scope bypass` accepted and refused cases | vitest |
| Snapshot | Card row, BYPASS mark | crate goldens |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Astra 6.3 via cli-codex | External | Green | Build falls back to this session |
| 016 drawing changes on the same branch | Internal | In progress | Screen goldens re-record after 016 lands |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a vitest or crate gate failure that three fixes do not clear, or a bypass found answering an ungated kind.
- **Procedure**: each layer lands as its own commit; `git revert <sha>` undoes it, and `bots grants revoke <bot>.bypass` removes any live bypass.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Runtime ──► CLI ──► Screen ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup (T001) | Worktree 786 | Every change |
| Implementation (T002-T007) | Setup | Verification |
| Verification (T008-T009) | Every implementation task | Merge |
<!-- /ANCHOR:phase-deps -->
