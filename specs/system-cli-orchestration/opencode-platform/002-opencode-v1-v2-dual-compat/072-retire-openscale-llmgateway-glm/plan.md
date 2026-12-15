---
title: "Implementation Plan: Retire OpenScale, llmgateway and GLM 5.3 routes; opencode-go keeps DeepSeek V4.1 Flash only"
description: "Removes the three retired routes from code, config and tests first, so the suites define the new roster, then rewrites the docs to match and regenerates the derived indexes and agent mirrors."
trigger_phrases:
  - "retire openscale llmgateway glm plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Retire OpenScale, llmgateway and GLM 5.3 routes; opencode-go keeps DeepSeek V4.1 Flash only

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript, Node.js CommonJS, Markdown, JSON and TOML config |
| **Framework** | Deep-loop runtime, cli-* executor skills |
| **Storage** | None |
| **Testing** | Vitest, node:test |

### Overview
The executor allowlists, the fan-out runner and the runtime configs lose every OpenScale, llmgateway and GLM 5.3 id, and unpinned cli-opencode lineages default to `opencode-go/deepseek-v4.1-flash`. Tests move first so they pin the new roster. The main session edits code, config and tests, and DeepSeek V4.1 Flash workers rewrite the doc batches under review.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] Deep-loop runtime `npx vitest run` prints zero failed tests, and the dispatch-rule, behavior-benchmark and cli-opencode node suites print `# fail 0`
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Other: closed executor rosters held in code, mirrored in config and docs.

### Key Components
- **executor-config.ts and fanout-run.cjs**: the enforced cli-pi and Vibe allowlists, the provider and selector maps and the fan-out defaults.
- **Runtime configs**: `opencode.json`, `.pi/models.json`, `.pi/settings.json` and `.vibe/config.toml` decide what each CLI can resolve.
- **Roster docs and drift tests**: the cli-opencode roster and `default-model-id.test.cjs` hold the docs to one default.

### Data Flow
A lineage config names a kind and a model. The runner checks the model against the allowlist, maps it to a provider selector and spawns the CLI, which resolves it through its own config.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

N/A — record any testing beyond the verification tasks in `tasks.md` here.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

N/A — record dependencies beyond the components named in the architecture here.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Restore the changed files with `git restore` on the listed paths before commit, or revert the commit after it. The global pi config sits outside the repo and has a pre-edit copy in the earlier session's scratchpad.
<!-- /ANCHOR:rollback -->

---
