---
title: "Implementation Plan: Codex connectors and code_mode approval"
description: "Two project-config keys make repo Codex runs use code mode only, and a one-function resolver fix lets the stdin rule see redirections it used to drop. A stub provider proves request contents without spending model quota."
trigger_phrases:
  - "codex connectors and mcp approval plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Codex connectors and code_mode approval

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TOML, JavaScript (ES modules), YAML, Markdown |
| **Framework** | Codex CLI 0.177.4, the cli-dispatch hook library |
| **Storage** | None |
| **Testing** | node:test and vitest |

### Overview
Two keys in `.codex/config.toml` turn off ChatGPT app connectors and pre-approve `code_mode`. `resolveSegment` in `dispatch-audit.mjs` puts back the redirections its retry strips. A local stub provider records the exact request Codex sends, which proves the config effect with no model call.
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
- [x] `node --test .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` prints `pass 59` and `fail 0`
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Config plus resolver fix.

### Key Components
- **`.codex/config.toml`**: without `apps = false` every connector schema rides along, and without the approval key `codex exec` refuses `code_mode`.
- **`resolveSegment` in `dispatch-audit.mjs`**: without the fix its redirect-stripping retry hides `</dev/null` from the stdin rule.

### Data Flow
The PreToolUse hook passes the command to `resolveDispatchCommands`, which returns each dispatch's text. The stdin rule tests that text for a stdin redirect, so the text must carry every redirection the shell applies.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup captures the request size and reproduces the hook refusal. Implementation edits the config, the resolver, the install step and the two docs. Verification reruns the stub capture, a real `code_mode` call, both test suites and the live hook. `tasks.md` owns the ordered work.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

`node --test` on `dispatch-rule-checks.test.mjs` must print 59 passes, and `npx vitest run` on `dispatch-audit.test.mjs` must print 132 passes.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

Codex CLI 0.177.4, node and python3 for the stub provider. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a Codex release rejects either key, or the hook starts passing an unredirected dispatch. Revert the commit that carries these six files.
<!-- /ANCHOR:rollback -->

---
