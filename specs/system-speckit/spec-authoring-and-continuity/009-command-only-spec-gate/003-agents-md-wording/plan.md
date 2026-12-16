---
title: "Implementation Plan: Phase 3: agents-md-wording"
description: "Make the five Gate 3 passages in AGENTS.md flag-conditional with the target wording quoted in spec.md, then regenerate the doctor manifest with its generator under the source repository identity environment. Prove the pair with the generator check and the instruction check engine, including the 16354 byte delivery prefix, 27 pins and 45 release-history bodies."
trigger_phrases:
  - "agents md wording plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: agents-md-wording

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown template (`AGENTS.md`) and a generated JSON manifest produced by a Node.js script |
| **Framework** | None |
| **Storage** | `.skilled/commands/doctor/assets/agents-md-manifest.json` stores the generated `derived` key |
| **Testing** | `agents-md-manifest.cjs --check` and `agents-md-check.cjs` plus content greps |

### Overview
Two files change: five passages in `AGENTS.md` gain flag-conditional wording and the manifest `derived` key is regenerated from the edited document by `.skilled/commands/doctor/scripts/agents-md-manifest.cjs --write`. The generator keeps release-tag history on purpose, so the three older Gate 3 `ASKED FIRST` bodies stay and one previous Memory Save Rule body joins history for 45 bodies. The check engine proves all 12 rows, 27 pins and the 16354 byte delivery prefix stay inside the 16384 byte limit.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] `rg -n '^#### GATE 3:|^#### CONSOLIDATED QUESTION PROTOCOL|^#### VIOLATION RECOVERY|^#### MEMORY SAVE RULE|^## 6\. ' AGENTS.md` lists lines 73, 98, 101, 137 and 233, so the passages have not moved.
- [ ] `node .skilled/commands/doctor/scripts/agents-md-manifest.cjs --check` exits 0 and prints `PASS: 43 sections, 27 pins, derived matches AGENTS.md` and `Budget: 15490 / 16384 bytes to the last anchor, 27455 / 32768 bytes total, 44 history bodies`.
- [ ] `node .skilled/commands/doctor/scripts/agents-md-check.cjs` exits 0 with `STATUS=OK rows=12 findings=0 unknown=0`.
- [ ] `spec.md` holds the exact target wording for all five passages and the expected post-edit numbers 16354, 28538 and 45.

### Definition of Done
- [ ] Every row in `acceptance-criteria.md` is `Met`.
- [ ] `node .skilled/commands/doctor/scripts/agents-md-manifest.cjs --check` exits 0 with `PASS: 43 sections, 27 pins, derived matches AGENTS.md` and `Budget: 16354 / 16384 bytes to the last anchor, 28538 / 32768 bytes total, 45 history bodies`.
- [ ] `node .skilled/commands/doctor/scripts/agents-md-check.cjs` exits 0 with `STATUS=OK rows=12 findings=0 unknown=0`, and `--source` reports A12 template purity PASS.
- [ ] `git diff --name-only -- AGENTS.md .skilled/commands` lists only `AGENTS.md` and `.skilled/commands/doctor/assets/agents-md-manifest.json`.
- [ ] `spec.md`, `plan.md` and `tasks.md` name the same five passages and the same target numbers.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Generated twin from one authored template.

### Key Components
- **Five authored passages in `AGENTS.md`**: the Gate 3 block, Consolidated Question Protocol, Violation Recovery, Memory Save Rule and section 6. They are the only source text an operator reads as the universal template.
- **Manifest generator `agents-md-manifest.cjs`**: segments `AGENTS.md` into 43 authored sections, matches them against `manifest.sections`, recomputes `root_sha256`, section bodies and hashes, the byte budget and release-tag history, then writes the `derived` key.
- **Check engine `agents-md-check.cjs`**: reads the target tree once and reports 12 rows. Row A4 classifies section currency, A5 checks 27 pins, A6 runs the rule-copy canary for the delivery budget, A10 reports runtime copies and A12 spawns the generator check as the template-purity row.
- **Embed engine `agents-md-embed.cjs`**: composes downstream `AGENTS.md` and `CLAUDE.md` copies per target repository. This phase does not run it or change its inputs beyond the regenerated manifest.

### Data Flow
An editor changes the five passages in `AGENTS.md`. `agents-md-manifest.cjs --write` reads the file, validates it against the manifest's authored section list, recomputes `derived.sections`, `derived.budget` and `derived.history` from the file and the last six release tags, then writes only the manifest's `derived` key. `--check` repeats that composition in memory and exits 1 on any difference. `agents-md-check.cjs` reads both files, runs the canary and generator child processes, and exits 0 only when no row is FINDING or UNKNOWN.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This change edits the shared agent template that ships to every consumer, so the surfaces are listed.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `AGENTS.md` Gate 3 block (`:73` to `:85`) | States the hook owns the folder question | update with quoted bullet and act-on-hook clause | `rg` target phrases, A2 43/43, A5 pins |
| `AGENTS.md` Consolidated Question Protocol (`:98` to `:99`) | Orders a hook-raised Gate 3 question first | update with quoted line | `rg` target phrase |
| `AGENTS.md` Violation Recovery (`:101` to `:102`) | Waits on Gate 3 in every case | update with quoted line | `rg` target phrase |
| `AGENTS.md` Memory Save Rule (`:137` to `:141`) | Hard-blocks a save without a Gate 3 answer | update two bullets with quoted lines | `rg` target phrases |
| `AGENTS.md` section 6 (`:233` to `:247`) | Requires a spec folder with two exemptions | update opening paragraph at `:235` | `rg` target phrase |
| Unchanged headings and pinned tokens | Section matching, A2 43/43 and A5 pins | unchanged | `gate3-contract`, `child-exemption` and delivery anchors hold |
| `.skilled/commands/doctor/assets/agents-md-manifest.json` `derived` | Shipped copy of template bodies, hashes and budget | regenerate with `--write` | `--check` PASS line and Budget line |
| `derived.history` | Release-tag bodies kept by the generator | unchanged by hand, regenerated to 45 bodies | `--check` history comparison passes |
| `.skilled/commands/doctor/scripts/agents-md-manifest.cjs` | Segments, composes and writes `derived` | not a consumer, unchanged | Run `--write` and `--check` |
| `.skilled/commands/doctor/scripts/agents-md-check.cjs` | Twelve-row read-only classifier | not a consumer, unchanged | Run default and `--source`, expect exit 0 |
| `.skilled/commands/doctor/scripts/agents-md-embed.cjs` | Composes downstream `AGENTS.md` and `CLAUDE.md` in a target root | unchanged here, refreshed per downstream repo | No `CLAUDE.md` in checkout, A10 reports pointer missing as INFO |
| `barter/ai-speckit/overlays/root/AGENTS.md` | Barter overlay copy still has `ASKED FIRST` at `:73` | unchanged here, phase 006 re-base | Phase 006 |
| `~/.claude/CLAUDE.md` | Symlink to this checkout's `AGENTS.md`, manifest marks path report-only | never written, reflects edit through symlink | A10 reports outside-repository copy only |

Required inventories:
- Same-class producers: `rg -n '^#### GATE 3:|^#### CONSOLIDATED QUESTION PROTOCOL|^#### VIOLATION RECOVERY|^#### MEMORY SAVE RULE|^## 6\. ' AGENTS.md` lists the five passages. `rg -l 'SYSTEM_SPEC_GATE_COMMAND_ONLY' --hidden -g '!specs/**'` lists hook docs, core and tests before this phase and adds `AGENTS.md` and the manifest after it.
- Consumers of the new wording: the manifest generator reads `AGENTS.md`, the check engine reads both files, the embed engine composes downstream copies, Barter overlays copy the template and `derived.history` holds older bodies.
- Matrix axes: flag state (unset, on), invoked command (none, spec-integrated), passage (five), copy location (repo `AGENTS.md`, manifest, downstream repo, Barter overlay, `~/.claude/CLAUDE.md`). Required rows: flag off text unchanged in meaning, flag on ordinary turn silent, flag on command setup binds, each quoted phrase present, manifest regenerated, downstream ownership decision recorded.
- Algorithm invariant: the section boundaries, byte budget and pins are fixed. The quoted wording must keep `prefix_end_bytes` at or below 16384, total bytes at or below 32768 and the pinned strings present. The manifest `derived` key is generated and never hand-edited.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup records the baseline generator check, check engine output and history count. Implementation edits the five passages in `AGENTS.md`, confirms headings and pins and regenerates the manifest with `--write` under the identity environment. Verification reruns both checks, confirms history and scope, and records the exact outputs in `implementation-summary.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Generator check | `derived` key matches `AGENTS.md`, pins and budget hold | `node .skilled/commands/doctor/scripts/agents-md-manifest.cjs --check` |
| Engine check | All 12 rows, A12 purity with `--source`, exit code 0 | `node .skilled/commands/doctor/scripts/agents-md-check.cjs` and `--source` |
| Content grep | Five target phrases, three flag-name occurrences, 12 command names, no em dash, semicolon or serial comma in added lines | `rg` and `node -e` one-liners from `tasks.md` |
| History check | Three older Gate 3 `ASKED FIRST` bodies remain and total count is 45 | `node -e` over `derived.history` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `agents-md-manifest.cjs` generator and `agents-md-check.cjs` engine | Internal | Green | Without them the manifest cannot be regenerated or proven |
| Source repository identity for `--write` | Internal | Yellow | Current origin differs from `manifest.source_repository`, so `--write` exits 2 until `GITHUB_REPOSITORY` and `GITHUB_WORKSPACE` name the declared source repository as in `.skilled/commands/doctor/scripts/tests/agents-md-manifest.test.cjs:288` and `:289` |
| Release tags in this checkout | Internal | Green | 144 tags match the history pattern and the last six supply 45 bodies |
| Phase 004 command list findings | Internal | Green | The four folder-asking create commands are verified in their presentation assets, and phase 004 owns command-doc wording |
| Phase 006 Barter overlay work | Internal | Pending | The stale overlay copy stays stale until phase 006 re-bases it |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: either check exits nonzero after regeneration, the delivery prefix passes 16384 bytes, or any pin fails.
- **Procedure**: restore `AGENTS.md` from git and rerun `agents-md-manifest.cjs --write` with the identity environment to regenerate the matching manifest, or `git revert <sha>` once the phase is committed.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Nothing | Implementation, because the baseline budget, history count and line numbers anchor the edit |
| Implementation | Setup | Verification |
| Verification | Implementation | Phase 004 start and this phase's close |
<!-- /ANCHOR:phase-deps -->
