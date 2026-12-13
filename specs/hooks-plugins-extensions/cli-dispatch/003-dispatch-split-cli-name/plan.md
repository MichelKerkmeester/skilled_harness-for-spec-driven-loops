---
title: "Implementation Plan: Let stdin-redirect-required catch a missing redirect when a line continuation splits the CLI name or opencode run"
description: "Add `joinLineContinuations` to `dispatch-rule-checks.mjs` and read the joined text in the `stdin-redirect-required` gate, dsh exemption and pipe count, so a split CLI name or a split `opencode run` is gated as the shell reads it. A regression test proves the check fails without the helper."
trigger_phrases:
  - "dispatch split cli name plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Let stdin-redirect-required catch a missing redirect when a line continuation splits the CLI name or opencode run

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JavaScript, Node ESM |
| **Framework** | None |
| **Storage** | None |
| **Testing** | `node --test`, vitest |

### Overview
One helper joins the command at the top of the `stdin-redirect-required` entry in `dispatch-rule-checks.mjs`, so the applicability gate, the dsh exemption and the pipe count read what the shell will read. The per-dispatch texts stay on the raw command, which the resolver joins only after it strips heredoc bodies. The change stays inside that one check. A regression test with ten assertions proves the check fails without the helper.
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
- [x] `node --test .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` prints 67 pass, 0 fail
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Single normalize-then-test step.

### Key Components
- **`joinLineContinuations` (`dispatch-rule-checks.mjs`)**: deletes an unquoted backslash-newline when the backslash run is odd, tracking quotes the way `shellSegments` does. Without it the entry tests a command the shell never runs.
- **The `stdin-redirect-required` entry**: computes `const joined = joinLineContinuations(cmd);`, which the applicability gate, the dsh exemption and the pipe count read, so the check reports a split dispatch the same way it reports one written on a single line. The per-dispatch texts and the fallback read the raw command.

### Data Flow
Raw command, then `joinLineContinuations`, then the applicability gate, the dsh exemption and the pipe count. The dispatch texts the check reports on come from the raw command through the resolver, which joins continuations only after it strips heredoc bodies.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reproduces the miss with a probe on the old code and captures the 66-pass baseline. Implementation adds `joinLineContinuations` and the joined read to `dispatch-rule-checks.mjs`, then the regression test to `dispatch-rule-checks.test.mjs`. Verification runs both suites and reruns the rule suite with the code change stashed. The ordered work is in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

`node --test .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` must print 67 pass and 0 fail, and `.skilled/node_modules/.bin/vitest run --dir .skilled/hooks/cli-dispatch/lib dispatch-audit.test.mjs` must print 133 passed. With the `dispatch-rule-checks.mjs` change stashed, the rule suite must print 66 pass and 1 fail.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a dispatch that used to pass the stdin rule is now flagged, or a joined command hides a dispatch from it. Revert the one commit.
<!-- /ANCHOR:rollback -->

---
