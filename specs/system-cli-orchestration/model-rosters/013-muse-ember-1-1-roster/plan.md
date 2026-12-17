---
title: "Implementation Plan: Add Muse Ember 1.1 to cli-opencode, cli-pi and the deep loop at every effort level"
description: "Add opencode-go/muse-ember-1.1 to two CLI rosters, the Pi model config and picker, and the cli-pi fan-out allowlist, proven by live turns at every level and the deep-loop suites."
trigger_phrases:
  - "muse ember 1 1 roster plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Add Muse Ember 1.1 to cli-opencode, cli-pi and the deep loop at every effort level

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown skill docs, Pi JSON config, TypeScript and CommonJS allowlists |
| **Framework** | Skilled system-cli-orchestration hub, deep-loop runtime, Pi agent config |
| **Storage** | None |
| **Testing** | vitest and tsc in the deep-loop runtime, sk-doc validators, live CLI dispatches |

### Overview
Probe every candidate id live on both CLIs first, because the two catalogs disagree. Then add one roster row per skill, declare the live id in `.pi/models.json` so Pi can reach it, and add it to the four cli-pi fan-out literals. Packet 012 is the touch-set precedent.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] Deep-loop `typecheck` and `typecheck:tests` exit 0, and the three allowlist suites pass
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Closed roster allowlist, plus a model declared on a builtin Pi provider.

### Key Components
- **Skill references**: the two `providers-and-models.md` files are the roster an operator reads.
- **Pi model config**: `.pi/models.json` merges the `muse-ember-1.1` block into Pi's builtin `opencode-go` provider.
- **Fan-out allowlist**: `PI_SUPPORTED_MODELS`, its mirror `PI_ALLOWED_MODELS`, `PI_MODEL_PROVIDERS` and `PI_MODEL_SELECTORS` decide which ids a cli-pi lineage may pin and the exact selector it dispatches.

### Data Flow
A lineage pins `opencode-go/muse-ember-1.1`. The fan-out checks the allowlist, takes the exact selector and passes `--model opencode-go/muse-ember-1.1 --thinking <level>` to `pi -p`. A cli-opencode lineage passes `-m opencode-go/muse-ember-1.1#<level>` with no allowlist.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Run the deep-loop typechecks and the three suites that read `PI_SUPPORTED_MODELS`, with one new case proving the requested effort survives. One-turn live dispatches at every level confirm the model on each CLI.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

OpenCode 2.5.1 and Pi 1.10.0, as found on 2026-12-17, with the operator's opencode-go login. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: opencode-go withdraws the id. Revert the commit that carries this packet, and remove `opencode-go/muse-ember-1.1` from `enabledModels` in `~/.pi/agent/settings.json`, the one change outside the repository.
<!-- /ANCHOR:rollback -->

---
