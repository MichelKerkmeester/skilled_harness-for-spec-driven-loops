---
title: "Implementation Plan: Add GPT-6.3 Astra and GPT-6.2 Sol to cli-codex, cli-opencode and cli-pi through the openai provider"
description: "Add gpt-6.3-astra and gpt-6.2-sol to three CLI skill rosters, the cli-pi fan-out allowlist and the Pi fast-mode targets, proven by the deep-loop and extension suites."
trigger_phrases:
  - "gpt 6 3 astra roster plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Add GPT-6.3 Astra and GPT-6.2 Sol to cli-codex, cli-opencode and cli-pi through the openai provider

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown skill docs, TypeScript and CommonJS allowlists |
| **Framework** | Skilled system-cli-orchestration hub, deep-loop runtime, Pi fast-mode extension |
| **Storage** | None |
| **Testing** | vitest (deep-loop runtime and the extension), tsc, sk-doc validators, live CLI dispatches |

### Overview
Add two roster rows per skill doc and two ids to the three cli-pi allowlist literals, following packet 005. Prove the allowlist change with the suites that read it, and prove the models are real with one-turn dispatches on all three CLIs.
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
Closed roster allowlist.

### Key Components
- **Skill references**: the three `providers-and-models.md` files are the roster an operator reads.
- **Fan-out allowlist**: `PI_SUPPORTED_MODELS`, its synchronous mirror `PI_ALLOWED_MODELS` and `PI_MODEL_PROVIDERS` decide which ids a cli-pi lineage may pin and which provider prefixes them.
- **Fast-mode targets**: `DEFAULT_CONFIG.targets` in the Pi extension decides which provider and model pairs get the priority service tier.

### Data Flow
A lineage pins a bare model id. The fan-out checks it against the allowlist, prefixes its provider and passes `--model openai/gpt-6.3-astra` to `pi -p`.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Run the deep-loop typechecks and the three suites that read `PI_SUPPORTED_MODELS` (executor-config, fanout-run, combo-matrix). Run the fast-mode extension suite and typecheck. One-turn live dispatches confirm each model on each CLI.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

codex-cli 0.177.4, OpenCode 2.5.1 and the installed Pi, as found on 2026-12-17. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: OpenAI withdraws either id. Revert the commit that carries this packet. Nothing outside the repository changed.
<!-- /ANCHOR:rollback -->

---
