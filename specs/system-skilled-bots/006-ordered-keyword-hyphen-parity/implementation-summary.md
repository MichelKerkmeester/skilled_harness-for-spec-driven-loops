---
title: "Implementation Summary"
description: "A bots prompt now routes the same whether it spells a hyphenated keyword word with a hyphen or a space, and the compiled-route tests pass again on main."
trigger_phrases:
  - "ordered keyword hyphen parity implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/006-ordered-keyword-hyphen-parity"
    last_updated_at: "2026-12-16T20:30:00Z"
    last_updated_by: "claude-code"
    recent_action: "Fixed ordered keyword hyphen parity and the two stale test pins"
    next_safe_action: "None; the fix is pushed to main"
    blockers: []
    key_files:
      - ".skilled/bin/lib/compiled-routing/009-parent-hub-rollout/011-system-skilled-bots/lib/router.cjs"
      - ".skilled/bin/tests/compiled-route-hyphen-parity.test.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "48805883-1837-40ce-b876-1c836a398acc"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 006-ordered-keyword-hyphen-parity |
| **Completed** | 2026-12-16 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You can now answer a needs-you item by writing "needs you" as two words, and the bots hub routes it. The six failing tests in `.skilled/bin/tests` pass again.

### Ordered keyword hyphen parity and stale compiled-route test pins

The bots router keeps a kebab-case bot name as one word so it uses one slot of the gap between "run" and "bot". That rule also made "needs you" miss `~answer needs-you`. The matcher now accepts a hyphenated word spelled across several words, and several words joined by hyphens, while still matching only whole words. Two tests also caught up with main: the registry now lists eight hubs, and the gold corpus holds 94 scenarios.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/bin/lib/compiled-routing/009-parent-hub-rollout/011-system-skilled-bots/lib/router.cjs` | Modified | Hyphen and space parity in ordered matching |
| `specs/sk-doc/z_archive/019-skill-routing-refactor/015-router-unification-program/009-parent-hub-rollout/011-system-skilled-bots/lib/router.cjs` | Modified | Authored copy kept identical |
| `.skilled/bin/tests/compiled-route-hub-registry.test.cjs` | Modified | Eighth hub expected |
| `.skilled/bin/tests/compiled-route-admission.test.cjs` | Modified | Corpus pin 94 |
| `.skilled/bin/tests/compiled-route-hyphen-parity.test.cjs` | Modified | Whole-word edge test |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The whole `.skilled/bin/tests` gate ran on a clean HEAD worktree and on the fix. It then shipped to main in one commit.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Fix the router, not the parity test | The router's own comment says a hyphenated and a spaced prompt name the same thing, and a user who types "needs you" means the needs-you item |
| Leave `promptWords` alone | The compiler counts ordered keyword words with it, so changing it would move every policy hash |
| Put the edge case in the parity test, not the canary cases | A new canary case changes the compiled artifacts and forces a re-mint |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node --test .skilled/bin/tests/*.test.cjs` | PASS: 218 pass, 0 fail, against 211 pass and 6 fail on clean HEAD |
| `compiled-route-guard.cjs` | PASS: all hubs fresh or excused |
| `compiled-route-sync.cjs --check` | PASS: all 63 served copies match |
| Probe of five bots prompts | PASS: both spellings route, "robot" and "release-bot" defer |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Overlay test needs `yaml`.** `doctor-overlay-contract.test.cjs` fails in a clone with no installed packages. Run `npm install` in `.skilled` or put an installed `yaml` on `NODE_PATH`.
<!-- /ANCHOR:limitations -->

---
