---
title: "Implementation Plan: Add natural-language change-setting triggers for /doctor:env"
description: "Add change-setting trigger phrases to the /doctor:env doctor route, regenerate the advisor command bridges from that manifest and cover the plain-language prompts with regression tests and documentation."
trigger_phrases:
  - "doctor env change setting routing plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Add natural-language change-setting triggers for /doctor:env

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | YAML route manifest, Node.js command-bridge generator, TypeScript/Python advisor scorer data |
| **Framework** | Skilled doctor route manifest and system-skilled-advisor command bridges |
| **Storage** | None |
| **Testing** | Existing route validator, doctor phrase reach probe, advisor CLI and Node test suites |

### Overview
Change-setting prompts miss `/doctor:env` because the route manifest only exposes inspection-oriented trigger phrases. Add scoped natural-language change phrases to `.skilled/commands/doctor/_routes.yaml`, regenerate the advisor command bridges, and pin the behavior with routing accuracy prompts and user docs. Prove the result with the route validator, the phrase reach probe, the bridge drift check, the live advisor CLI and the routing accuracy test suite.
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
- [ ] `bash .skilled/commands/doctor/scripts/route-validate.sh` and `node .skilled/commands/doctor/scripts/doctor-phrase-reach.cjs` pass
- [ ] `node .skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/derive-command-bridges.cjs --check` exits 0 and the advisor routing tests pass
- [ ] Docs updated (spec/plan/tasks and repo user docs)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Manifest-to-derived-bridge pipeline.

### Key Components
- **Doctor route manifest**: `.skilled/commands/doctor/_routes.yaml` is the single authored source for doctor command trigger phrases and runnable commands.
- **Command bridge deriver**: `.skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/derive-command-bridges.cjs` turns the route's trigger phrases into generated advisor bridge data and scorer keyword projections.
- **Doctor phrase reach probe**: `.skilled/commands/doctor/scripts/doctor-phrase-reach.cjs` checks every admitted doctor phrase reaches its declared bridge in the top two lines.
- **Advisor recommendation CLI**: `node .skilled/bin/skill-advisor.cjs advisor_recommend` exposes the scored recommendations a repo user's plain prompt reaches.

### Data Flow
A repo user types a plain-language setting request, which enters the skill-advisor explicit lane. The generated bridge keywords match the `/doctor:env` route and return `command-doctor-env` with runnable `/doctor:env list`. The AI then runs the existing `/doctor:env` workflow, which validates the value and displays the exact destination line for the operator's confirmation.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `.skilled/commands/doctor/_routes.yaml` | Authored source for `/doctor:env` trigger phrases | update | `route-validate.sh` and `doctor-phrase-reach.cjs` pass |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/derive-command-bridges.cjs` | Generates bridge data and scorer keyword rows from routes | unchanged code, rerun generation | `derive-command-bridges.cjs --check` exits 0 |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/command-bridges.generated.json` | Generated advisor bridge projection | regenerated | Prompt check returns `command-doctor-env` |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/routing-accuracy/doctor-prompts.jsonl` | Pinned doctor routing prompt corpus | update | Routing accuracy test exits 0 with no lost rows |
| `README.md`, `.skilled/skills/system-skilled-doctor/README.md`, `.skilled/commands/doctor/env.md` | Repo-facing settings docs | update | `rg` finds plain-language change-setting guidance |

Required inventories:
- Same-class producers: `rg -n 'trigger_phrases|/doctor:env' .skilled/commands/doctor/_routes.yaml`.
- Consumers of changed symbols: `rg -n 'command-doctor-env|_routes.yaml' .skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges .skilled/skills/system-skilled-advisor/runtime/lib/scorer .skilled/commands/doctor/scripts`.
- Matrix axes: prompt intent (change setting, change environment variable, change session handover threshold, inspect environment switches) × surface (top recommendation, second Also line, no match).
- Algorithm invariant: every admitted doctor phrase uses at least three words and reaches its declared bridge in the top two lines (`doctor-phrase-reach.cjs`).
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`: Setup captures the current routing baseline and confirms the existing route gates pass; Implementation adds the change-setting phrases, regenerates the advisor bridges, adds prompt coverage and updates docs; Verification reruns the route, bridge, phrase reach and routing accuracy gates plus live advisor prompts.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Route manifest validation and doctor phrase reach | `route-validate.sh`, `doctor-phrase-reach.cjs` |
| Integration | Bridge generation drift and advisor scoring prompts | `derive-command-bridges.cjs --check`, routing accuracy test command, `skill-advisor.cjs advisor_recommend` |
| Manual | Repo user prompt examples for changing and inspecting settings | Advisor CLI JSON and brief output |

The primary proof is that `node .skilled/bin/skill-advisor.cjs advisor_recommend` returns `command-doctor-env` with `/doctor:env list` for each change-setting prompt, while the existing doctor route checks and routing accuracy tests exit 0.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node.js and `.skilled` node packages (including YAML parser) | Internal | Green | Command-bridge deriver and tests cannot run |
| Existing doctor route validator and phrase reach probe | Internal | Green | New phrases cannot be admitted safely |
| Existing system-skilled-advisor routing accuracy suite | Internal | Green | Regression proof for pinned prompts is missing |

No new package or external service is required.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A new phrase steals a pinned prompt route, a doctor route gate fails, or the advisor returns the wrong command for change-setting requests.
- **Procedure**: Revert the route phrase additions, regenerate the command bridges, restore the doctor prompt set and docs, and rerun the route and routing accuracy checks. No user data or stored setting is migrated by this packet.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Closeout |
<!-- /ANCHOR:phase-deps -->
