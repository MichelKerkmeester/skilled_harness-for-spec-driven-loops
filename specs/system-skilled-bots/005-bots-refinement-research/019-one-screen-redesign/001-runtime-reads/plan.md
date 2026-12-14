---
title: "Implementation Plan: Phase 1: runtime-reads"
description: "Adds two read verbs to the bots CLI and their payload types to the screen crate. The runtime reduces four existing reads into a board and a per-bot timeline."
trigger_phrases:
  - "runtime reads plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: runtime-reads

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime under `runtime/lib`, the Node CLI `.skilled/bin/bots.cjs`, Rust 2021 for the crate model |
| **Framework** | None: the CLI's own `VERB_SPECS` table and serde for the crate |
| **Storage** | The existing state root: status index, run records, conversation files, needs-you items. No new store. |
| **Testing** | vitest in `$R`, `cargo test` in `$C` |

### Overview
`lib/board.ts` folds status, activity, routines and inbox into one row per bot, and `lib/timeline.ts` joins one bot's transcript, activity rows, items and routine into ordered entries. `bots.cjs` exposes both as `list` and `show`, lifts the `--with` refusal of `--all`, and the crate learns the new payloads without drawing them yet.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] `7b5485c2759` is the base and the baseline counts are recorded
- [ ] The fixture repo the vitest suite uses is named in `goal.md`
- [ ] The snapshot depth is measured (T002)

### Definition of Done
- [ ] Every row of `acceptance-criteria.md` is Met
- [ ] `cargo test --locked --no-fail-fast` and `npx vitest run --no-coverage` report 0 failed, and clippy exits 0
- [ ] The four old reads print the same bytes as before (T011)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Read model over existing stores: two pure reducers behind two CLI verbs.

### Key Components
- **`lib/board.ts`**: Ranks each bot by its most urgent state and returns one row per bot; the six groups replace activity's seven, with `stopped` and `recurring` folded into done and scheduled.
- **`lib/timeline.ts`**: Orders one bot's entries by time and draws a question once by item id; it marks a failed source instead of failing the read.
- **`bots.cjs` `list` and `show`**: Parse, refuse bad input with exit 2, print text or one JSON document.
- **`model.rs` payloads**: Parse the new documents so 002 and 003 can draw them.

### Data Flow
status index, activity rows, routines, items and transcripts are read as today, reduced by `board.ts` or `timeline.ts`, printed by `bots.cjs`, and parsed by the crate's `cli/read.rs` into `BoardPayload` or `TimelinePayload`.

### Payload contract bump plan

`runtime/lib/contract.ts:15` holds `PAYLOAD_CONTRACT = 1`, and `bots ui --download` installs a prebuilt screen only when its contract matches. This phase adds `list` and `show` additively and leaves the number at 1, because no shipped binary calls them yet. Phase 007 moves it to 2 once the crate reads `list` and `show` only, in the same commit as the alias notices, so an older prebuilt screen is refused instead of finding verbs it does not know. The old reads (`status`, `activity`, `routines`, `inbox`, `inbox --with`) stay accepted with their bytes after the bump; removing them is outside this packet.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `lib/activity.ts` | Builds the activity rows `board.ts` reduces | unchanged | T011 byte check |
| `bots-tui/src/cli/read.rs` | Calls `inbox --json --with ...` today | unchanged in this phase | `cargo test --locked --test cli_client` |
| Installed job files and the git hook | Bake `run`, `drain`, `channel listen`, `intake listen`, `enqueue` | not a consumer | `rg -n -e list -e show $R/lib/plist-render.ts` finds no new verb |
| `/bots:status` allowlist | Runs only status, inbox, activity, routines | unchanged until 007 | `rg -n 'allowed' .skilled/commands/bots/status.md` |
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baselines, the snapshot depth and today's combined read time. Implementation adds `board.ts`, `timeline.ts`, the two verbs, the lifted refusal and the crate payloads. Verification checks the old reads byte for byte, the timing and the whole suites.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `board.ts` precedence and one row per bot; `timeline.ts` order, dedup, answered items, a failed source | vitest |
| Integration | `node $B list --json` and `show` on the fixture repo; exit 2 paths; old reads byte check | vitest spawning the CLI, `diff` |
| Unit | `model.rs` parsing with and without `answer`; argv builders | cargo test |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node 20 and the runtime's installed dependencies | Internal | Green | No runtime test can run |
| cargo toolchain | External | Green | No crate check can run |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: An old read prints different bytes, or a suite fails after the change.
- **Procedure**: Revert the phase commit with `git revert <sha>`; the verbs are additive, so nothing else depends on them yet.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 013 committed | Implementation |
| Implementation | Setup baselines | Verification |
| Verification | Implementation | 002-grouped-panel |
<!-- /ANCHOR:phase-deps -->

---
