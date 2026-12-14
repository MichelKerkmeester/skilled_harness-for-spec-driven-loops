---
title: "Feature Specification: Phase 7: advisor-routing-and-recipes"
description: "Everyday bots requests route to /deep:review or sk-git because the bots command rows in the advisor are hand-written with short keyword lists, two recipes that act on untrusted input or edit code run in the shared checkout, and nothing bridges deep-loop to bots. This phase generates the bots bridges from metadata, moves the two recipes to worktree isolation and adds a scheduled deep review recipe."
trigger_phrases:
  - "advisor routing and recipes"
  - "phase 7 advisor routing and recipes"
  - "bots advisor misroute"
  - "scheduled deep review recipe"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 7: advisor-routing-and-recipes

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 7 of 14 |
| **Predecessor** | 006-skill-proposal-hygiene |
| **Successor** | 008-skill-pin-references |
| **Handoff Criteria** | The three probe prompts route to system-skilled-bots, both recipes declare worktree isolation and the new recipe passes the checker |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 7** of the bots logic build, which lands the ranked fixes of the skilled integration research. It carries research ranks 10, 21, 25, in build wave 3; effort S-M (rank 10), S (ranks 21 and 25), risk low.

**Scope Boundary**: The advisor's bots command rows, the bots command metadata, three golden prompts, two recipe isolation lines, one new recipe and one pointer in system-deep-loop.

**Dependencies**:
- Wave 3: builds after the wave 2 merges. Rank 25 needs rank 10, which this phase lands first.

**Deliverables**:
- The four `/bots:*` hand rows retired from `projection.ts`, generated from `command-metadata.json`, with wider signals
- The three probe prompts pinned as golden advisor fixtures
- `clickup-code-review` and `review-then-fix` on `isolation: worktree`
- A `scheduled-deep-review` recipe and a pointer from system-deep-loop to `/bots:create`
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
On `5bd376a5991`, "schedule a nightly bot to run the deep review" ranks `/deep:review` at 0.95 and `sk-code` at 0.8463 above `/bots:schedule` at 0.82; "make my bot post to slack when the commit lands" returns only `sk-git`; "grant the bot standing approval to send" returns bots with no command. `projection.ts` holds five hand rows owned by system-skilled-bots, though the drift guard says a standalone skill's command "needs no hand row" once its metadata declares it. `clickup-code-review` runs on untrusted ClickUp text and `review-then-fix` edits code, and both declare `isolation: shared`.

### Purpose
Bots requests reach bots, untrusted or code-editing recipes run outside the live checkout, and deep-loop can hand a review to a schedule.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ printf '%s' '{"prompt":"schedule a nightly bot to run the deep review"}' | node .skilled/bin/skill-advisor.cjs advisor_recommend --json - --format json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{for(const r of JSON.parse(s).data.recommendations.slice(0,3))console.log(r.skillId,r.command??"-",r.confidence)})'
system-deep-loop /deep:review 0.95
sk-code - 0.8463
system-skilled-bots /bots:schedule 0.82
$ printf '%s' '{"prompt":"make my bot post to slack when the commit lands"}' | node .skilled/bin/skill-advisor.cjs advisor_recommend --json - --format json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{for(const r of JSON.parse(s).data.recommendations.slice(0,3))console.log(r.skillId,r.command??"-",r.confidence)})'
sk-git - 0.8615
$ printf '%s' '{"prompt":"grant the bot standing approval to send"}' | node .skilled/bin/skill-advisor.cjs advisor_recommend --json - --format json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{for(const r of JSON.parse(s).data.recommendations.slice(0,3))console.log(r.skillId,r.command??"-",r.confidence)})'
system-skilled-bots - 0.82
$ rg -n 'isolation:' .skilled/skills/system-skilled-bots/assets/recipes/clickup-code-review/bot.txt .skilled/skills/system-skilled-bots/assets/recipes/review-then-fix/bot.txt
.skilled/skills/system-skilled-bots/assets/recipes/review-then-fix/bot.txt:7:isolation: shared
.skilled/skills/system-skilled-bots/assets/recipes/clickup-code-review/bot.txt:7:isolation: shared
$ rg -c "ownerSkill: 'system-skilled-bots'" .skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts
5
```

Measured on `5bd376a5991`, 2026-12-12, from the checkout root. The advisor output is the live scorer on this checkout; the three prompts are the research's probes.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Retire the four `/bots:*` hand rows and let the bridges come from `command-metadata.json`; keep or generate `/doctor:bots` as its metadata declares.
- Widen the bots command signals with `nightly bot`, `on every commit`, `post to slack` and `standing approval`.
- Add the three probe prompts to the golden advisor fixture with bots as the expected skill.
- Set `isolation: worktree` in `clickup-code-review` and `review-then-fix`, and update the recipe README.
- Add a `scheduled-deep-review` recipe whose run stays within the 3,600 s executor timeout, and add a pointer to `/bots:create` in system-deep-loop's deep-review docs.

### Out of Scope
- Scorer weighting changes - eliminated by the research: the evidence points at missing vocabulary
- Running a full /deep:review inside a bot child - an operator action that spends a run; the recipe ships with its ceiling stated

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$A/lib/scorer/projection.ts` | Modify | The four /bots:* hand rows retired |
| `$K/command-metadata.json` | Modify | Wider signals per command |
| `$A/scripts/fixtures/gate2-golden-prompts.jsonl` | Modify | Three bots probe prompts |
| `$A/tests/command-bridges-drift-guard.vitest.ts` | Modify | Bots rows come from metadata, none by hand |
| `$K/assets/recipes/clickup-code-review/bot.txt`, `review-then-fix/bot.txt`, `README.md` | Modify | isolation: worktree |
| `$K/assets/recipes/scheduled-deep-review/` | Create | The new recipe |
| `.skilled/skills/system-deep-loop/deep-review/SKILL.md` or its README | Modify | One pointer to /bots:create |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The three probe prompts rank system-skilled-bots first, with the matching command for the first two. Amended by ADR-001: the nightly deep review prompt ranks a bots command in the top 3, not first. | `npx vitest run tests/routing-golden-prompts.vitest.ts` in `$A` prints 0 failed with the three bots cases |
| REQ-002 | No hand-written `/bots:*` row remains in projection.ts. | `rg -c "name: '/bots:" $A/lib/scorer/projection.ts` prints nothing |
| REQ-003 | Both recipes declare `isolation: worktree` and pass the recipe gate. | `rg -c 'isolation: shared' $K/assets/recipes/clickup-code-review/bot.txt $K/assets/recipes/review-then-fix/bot.txt` prints nothing |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | The `scheduled-deep-review` recipe passes the checker and states the 3,600 s ceiling. | `npx vitest run --no-coverage tests/recipe-gate.vitest.ts` prints 0 failed |
| REQ-005 | The drift guard passes with the bots bridges generated from metadata. | `npx vitest run tests/command-bridges-drift-guard.vitest.ts` in `$A` prints 0 failed |

The build checks these against `acceptance-criteria.md`, which the loop treats as this phase's evidence bar.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The three probe prompts route to system-skilled-bots in the golden fixture run: first for two of them, and in the top 3 for the nightly deep review prompt, which `decision-record.md` ADR-001 waives.
- **SC-002**: `npx vitest run --no-coverage` in `$R` and the advisor drift guard and golden prompts report 0 failed.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The advisor's built dist for the live probe | A live probe reads stale rows | Rebuild the advisor in the worktree before the live probe; the fixture tests run from source. |
| Risk | Wider signals pull unrelated prompts to bots | Low | The whole golden fixture runs, so a regression in another skill's case fails. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Can a full /deep:review loop run inside one bot child? UNKNOWN; one manual run of a small-iteration review bot settles it and is an operator action because it spends a run.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Decision Record**: See `decision-record.md` (ADR-001, the nightly prompt)
- **Goal**: See `goal.md`
- **Source research**: `../../016-skilled-integration-research/research/research.md`, section 11, ranks 10, 21, 25
