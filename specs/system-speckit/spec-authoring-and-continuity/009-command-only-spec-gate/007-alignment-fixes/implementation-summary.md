---
title: "Implementation Summary"
description: "Every surface the alignment run checked now tells the same truth about command-only mode, and the core suite no longer breaks when an operator exports the switch."
trigger_phrases:
  - "alignment fixes implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/007-alignment-fixes"
    last_updated_at: "2026-12-16T14:05:39Z"
    last_updated_by: "claude-opus"
    recent_action: "Fixed every in-scope alignment finding with Mistral Vibe and reran the gates"
    next_safe_action: "Operator: commit, then decide on C-4, C-5, P04 and P08"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-007-alignment-fixes"
      parent_session_id: null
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
| **Spec Folder** | 007-alignment-fixes |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Command-only mode is now described the way it behaves. With the switch on, the hook allows every write, even with `SYSTEM_SPEC_GATE_ENFORCE=1`, and the docs no longer claim otherwise. The switch now appears wherever the gate switches are listed, and the core suite passes whether or not you export it.

### Phase 7: alignment-fixes

The `/local-alignment` run over the switch found wording, template, test, CI and catalog drift. Each in-scope finding became one short brief that a Mistral Vibe worker applied to one file. Every diff was then read and every gate rerun here. You can now export the switch in a sandbox and still run the spec gate suites, and the catalogs, CI inputs and release note match what shipped.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modified | Doc comment states the agreed meaning |
| `.skilled/hooks/README.md`, `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md`, `.skilled/hooks/hook-flags.env.example` | Modified | Agreed enforcement sentence, alphabetical order |
| `.env.example`, `references/config/environment-variables.md`, spec-gate `README.md`, root `README.md` | Modified | The switch is listed and explained |
| `spec-mutation-gate-enforce.md`, `cli-dispatch-preflight-authorization.md` | Modified | Switch unset in every command, counts 17, 187, 132 and 296, new step 14 |
| `spec-gate-core.test.mjs` | Modified | Suite-level pin of the switch and flag file |
| `sync-runtime-mirrors.test.mjs`, `hook-stdin-deadline.test.mjs` | Modified | Unused bindings removed |
| `.github/workflows/advisory-checks.yml`, `.github/workflows/spec-kit-check.yml`, `surface-map.yaml` | Modified | Deleted inputs and rows removed |
| Bots and CLI-orchestration catalog files, spec-kit catalog root | Modified | Catalog drift fixed |
| `feature-catalog/ux-hooks/spec-mutation-gate.md` | Created | Catalog entry for the spec gate |
| `AGENTS.md`, `agents-md-manifest.json` | Modified | Memory-save line for command-only mode |
| `.skilled/changelog/skilled/v4.2.2.0.md` | Modified | Command-only mode and natural executor names entries |
| Packet 009 `spec.md`, `goal.md`, phase 001, 002 and 006 `spec.md` | Modified | Enforcement wording |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Twenty-five Vibe runs on `deepseek-flash` made the edits, eight at a time where files did not overlap. The dispatch helper from the earlier session had two shell bugs, so its first batch ran nothing and no file changed. After the fix, each run reported `finished`, and each diff was checked against its brief. Two runs needed attention. Vibe's guard refused `.env.example` and still reported `finished`, so that one line was added by hand. The surface-map edit landed but shows no diff because the file is gitignored. Nothing is committed or pushed.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Keep the gate code and reword the docs | The operator chose it: the code follows phase 001's requirement to allow every write under the switch |
| Use one agreed sentence at every site | One sentence cannot drift between surfaces |
| Pin the suite through an empty `HOOK_FLAGS_CONFIG` file | The resolver caches the flag file per process, so the pin must land before any core call |
| Reword the flag-file caveat in the hooks README too | Its "never decide denial" clause was false under the switch |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Core suite, switch unset and exported | PASS, 187 of 187 each |
| Hooks test directory, switch unset and exported | PASS, 239 of 239 each |
| OpenCode plugin, Vibe guard, dispatch-audit, dispatch-preflight-lint | PASS, 17, 9, 132 and 296 |
| Stdin-deadline and runtime-mirrors suites | PASS, 46 of 46 |
| `npm --prefix .skilled/skills/system-spec-kit/runtime run check` | PASS, exit 0 |
| `check-gate-inputs.sh` | PASS, `RESULT: PASSED` |
| Catalog validator | PASS, no `[fail]` |
| AGENTS.md manifest check and `agents-md-check.cjs` | PASS, exit 0 |
| Enforce playbook step 14 live | PASS, empty stdout, no state |
| `/local-alignment --recheck` of run `20261216T115743Z` (run `20261216T144359Z`) | 7 resolved, 0 new, 9 still open, 20 need review. The 3 failing battery rows come from the excluded playbook root index and packet `spec-gate/006-open-gaps-fixes`. The 3 dead surface-map rows are gone by design. C-1 and SB-06 read open only because the operator's reworded text replaced the run's fix text, and f4 is excluded |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **D1 is accepted by design.** Six `/create` commands write without asking for a folder under the switch. Command-only mode leaves the question to the spec-integrated commands, and these six were never among them.
2. **C-4 and C-5 are handed off.** The system-spec-kit and system-cli-orchestration skill changelog entries belong to `/create:changelog`.
3. **P04 and P08 are handed off.** Those routing probes route to nothing, which is advisor vocabulary owned by `/doctor:skill-advisor`.
4. **Four shared files stay out.** The spec-kit playbook root index, packet `spec-gate/006-open-gaps-fixes`, the sk-prompt Vibe version line and the Barter overlay example were excluded by the operator.
5. **Historical records keep the old wording.** Checked rows in phases 002 and 006 record what shipped then and were not rewritten.
<!-- /ANCHOR:limitations -->

---
