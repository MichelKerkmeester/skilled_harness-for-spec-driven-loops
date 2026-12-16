---
title: "Implementation Plan: Natural executor mentions in the Pi dispatch gate"
description: "Add a natural-name table to the executor registry and teach the Pi gate's mention scan to use it, with an intent-verb rule for bare words and path and hook-noun refusals. Canonical cli-* behavior stays unchanged."
trigger_phrases:
  - "natural executor mentions plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Natural executor mentions in the Pi dispatch gate

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript (Pi extension) and ESM JavaScript (shared lib) |
| **Framework** | Pi extension API |
| **Storage** | None |
| **Testing** | vitest through `.skilled/hooks/vitest.config.ts` |

### Overview
The registry gains one exported table of natural names and one resolver. The Pi gate scans user text for those names next to its existing canonical scan, and runs each hit through the same quote, refusal, retraction and env-assignment checks. The probe in `scratch/probe.ts` and the two vitest suites prove it.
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
- [x] `vitest run --config .skilled/hooks/vitest.config.ts` over the two dispatch suites prints `2 passed` and a test count above 384, and `npx tsx scratch/probe.ts` prints `mismatches=0/22`
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Shared registry lookup.

### Key Components
- **`executorMentionSkill` and `EXECUTOR_MENTION_ALIASES` in `dispatch-audit.mjs`**: map a natural name, compared case-insensitively with runs of spaces and hyphens folded to one space, to its skill. Without them the gate has no way to tell that `Claude Code` is `cli-claude-code`.
- **Natural-mention scan in `dispatch-preflight-lint.ts`**: finds natural names in the request, applies the bare-word intent-verb rule, the path rule and the hook-noun rule, then hands each hit to `isUsableMention` with its phrase end and skill.

### Data Flow
`shouldDenyPiDispatch` strips injected content, checks `/deep:` overrides, then calls `hasExplicitModeOverride`. That function tries the canonical token first, unchanged, and then the natural names that resolve to the dispatch skill. Any usable hit allows the dispatch.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup captures the probe and the 384-test baseline. Implementation adds the registry table, then the gate scan, then the tests, then the docs, one change per dispatch to DeepSeek V4.1 Flash at max through cli-pi. Verification reruns the probe, both suites, `git diff --check` and the stale-wording grep. The ordered work is in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

`npx tsx scratch/probe.ts` from the packet folder must print `mismatches=0/22`, and the two dispatch suites must pass with every baseline test intact.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None beyond the existing vitest and tsx tooling. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a natural name authorizes a dispatch the operator did not ask for. Revert the packet's commit, which restores exact-token authorization.
<!-- /ANCHOR:rollback -->

---
