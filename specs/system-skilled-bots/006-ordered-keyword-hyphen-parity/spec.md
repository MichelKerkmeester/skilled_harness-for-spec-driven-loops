---
title: "Feature Specification: Ordered keyword hyphen parity and stale compiled-route test pins"
description: "The bots hub router deferred a prompt that spelled a hyphenated ordered keyword with a space, and two compiled-route tests still pinned the hub set and gold corpus from before the bots hub and the deep-loop scenario landed. Six tests in .skilled/bin/tests failed on main."
trigger_phrases:
  - "ordered keyword hyphen parity"
  - "ordered keyword hyphen parity and stale compiled route"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Ordered keyword hyphen parity and stale compiled-route test pins

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-16 |
| **Branch** | `main` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The bots hub router keeps a kebab-case word whole when it matches an ordered keyword, so `~answer needs-you` matched "answer the needs-you item" but deferred "answer the needs you item". The hyphen-parity test caught it. Separately, the hub-registry test still expected seven hubs after `system-skilled-bots` became the eighth, and the admission test pinned 93 gold scenarios when the live corpus holds 94.

### Purpose
`node --test .skilled/bin/tests/*.test.cjs` passes with no failures, and a bots prompt routes the same whether it spells a hyphenated keyword word with a hyphen or a space.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node --test .skilled/bin/tests/*.test.cjs   (clean HEAD d6b07b99438)
ℹ tests 219
ℹ pass 211
ℹ fail 6

compiledRoute('system-skilled-bots', ...)
"answer the needs-you item"   route single skilled-bot-execution
"answer the needs you item"   defer
"~talk-bot please"            defer
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Match an ordered keyword's hyphenated word against the same words spelled with spaces, and the reverse, while every match still covers whole words
- Add `system-skilled-bots` to the hub-registry test's expected hub list
- Set the admission test's live gold corpus pin to 94
- Add one test that a hyphen match covers whole words only

### Out of Scope
- `doctor-overlay-contract.test.cjs` - it fails only because the clone has no installed `yaml` package and passes 10 of 10 once `yaml` resolves, so no code change is needed
- The compiler's word counting through `promptWords` - changing it would change policy hashes for every ordered keyword

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/bin/lib/compiled-routing/009-parent-hub-rollout/011-system-skilled-bots/lib/router.cjs` | Modify | Hyphen and space parity in ordered matching |
| `specs/sk-doc/z_archive/019-skill-routing-refactor/015-router-unification-program/009-parent-hub-rollout/011-system-skilled-bots/lib/router.cjs` | Modify | Authored copy kept byte-identical |
| `.skilled/bin/tests/compiled-route-hub-registry.test.cjs` | Modify | Eighth hub in the expected list |
| `.skilled/bin/tests/compiled-route-admission.test.cjs` | Modify | Corpus pin 94 |
| `.skilled/bin/tests/compiled-route-hyphen-parity.test.cjs` | Modify | Whole-word edge case |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A bots prompt routes the same with a hyphen or a space in an ordered keyword word | `compiledRoute` returns `route` for both "answer the needs-you item" and "answer the needs you item" |
| REQ-002 | A hyphen match never matches part of a word | "run the release-bot please" and "run the robot" both defer |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | The compiled-route test pins match the live registry and corpus | `node --test .skilled/bin/tests/*.test.cjs` prints `fail 0` |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node --test .skilled/bin/tests/*.test.cjs` prints `pass 218` and `fail 0`
- **SC-002**: `node .skilled/bin/compiled-route-sync.cjs --check` prints that all 63 served copies match their authored files
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The authored router copy under the router unification program | The sync check fails if the two copies drift | Copy the served file over the authored one and run the sync check |
| Risk | A looser match could route an unrelated prompt to the bots hub | Med | Matches cover whole words on both sides, and the 90 bots canary cases and the new edge test still pass |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---
