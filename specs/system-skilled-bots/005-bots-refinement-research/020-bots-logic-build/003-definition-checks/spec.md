---
title: "Feature Specification: Phase 3: definition-checks"
description: "A misspelt runtime key passes the checker and is silently dropped, a git-hook bot in a repository with the hook trigger off is never queued, and a spec_folder that does not exist is injected as the answer to the spec folder question. This phase refuses all three at the checker."
trigger_phrases:
  - "definition checks"
  - "phase 3 definition checks"
  - "unknown runtime key refusal"
  - "git hook disabled checker"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: definition-checks

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 14 |
| **Predecessor** | 002-listener-credentials |
| **Successor** | 004-runner-signal-handler |
| **Handoff Criteria** | The three refusals are named by the definition parser or the checker and pinned by fixtures |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the bots logic build, which lands the ranked fixes of the skilled integration research. It carries research ranks 5, 7, in build wave 1; effort S for each, risk low.

**Scope Boundary**: The definition parser's runtime block and spec_folder value, the bot template comment and two new checker refusals. Collecting every refusal in one pass and the checker's --bot and --json flags are phase 009.

**Dependencies**:
- None: wave 1. Phases 009, 013 build on these refusals.

**Deliverables**:
- `unknown-key runtime.<key>` with a did-you-mean hint for a near key, and a corrected template comment
- `trigger.git-hook-disabled` for a git-hook bot whose repository leaves `gitHookTrigger` false
- `spec-folder-missing` for a spec_folder with no `spec.md`, and a parse refusal of absolute paths, `..` and control characters
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`parseRuntime` spreads the raw block (`value: { ...raw, kind: raw.kind }`), while posture forwards only `model`, `reasoningEffort` and `serviceTier`, so `reasoning_effort: high` or `modle:` passes and is dropped. The template still says "Keys past kind (model and the like) go to the executor as written". A git-hook bot is queued only when the repository's `bots/config.json` sets `gitHookTrigger`, which defaults to false, and `spec_folder` is checked only as a non-empty string though the prompt presents it as the spec folder answer. `bot-check.cjs` names neither case.

### Purpose
A bot that would silently run nothing, or run with a setting it never gets, fails the checker by name.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'value: \{ \.\.\.raw' .skilled/skills/system-skilled-bots/runtime/lib/definition.ts
275:  return { ok: true, value: { ...raw, kind: raw.kind } };
$ rg -n 'go to the executor' .skilled/skills/system-skilled-bots/assets/bot-template.txt
28:# Keys past kind (model and the like) go to the executor as written.
$ rg -c 'git-hook-disabled|spec-folder-missing|gitHookTrigger' .skilled/skills/system-skilled-bots/scripts/bot-check.cjs
(no output, exit 1)
```

Measured on `5bd376a5991`, 2026-12-12, from the checkout root. The empty count shows the checker has no rule for either silent no-op today.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Refuse runtime keys other than `kind`, `model`, `reasoningEffort` and `serviceTier` as `unknown-key runtime.<key>`, with a did-you-mean hint when one allowed key is within edit distance 2.
- Rewrite the template comment so it names the three forwarded keys and the refusal.
- Add `trigger.git-hook-disabled` to the checker for a bot with a git-hook trigger when `gitHookTrigger` is false.
- Add `spec-folder-missing` to the checker when `spec_folder` does not resolve to a folder holding `spec.md` under the checkout's `specs/`.
- Refuse at parse time a `spec_folder` that is absolute, holds a `..` segment or holds a control character.

### Out of Scope
- Reporting every refusal in one pass, and the checker's --bot and --json flags - phase 009
- Naming an absent runtime block runtime-undeclared - phase 009, which owns the author loop
- Validating the forwarded values - posture already parses them through the per-kind executor schema

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$L/definition.ts` | Modify | The runtime key allowlist with did-you-mean; the spec_folder parse refusal |
| `$K/assets/bot-template.txt` | Modify | The runtime comment names the three forwarded keys |
| `$K/scripts/bot-check.cjs` | Modify | trigger.git-hook-disabled and spec-folder-missing |
| `$R/tests/definition.vitest.ts`, `$R/tests/bot-check.vitest.ts`, `$K/scripts/fixtures/` | Modify, Create | Fixtures for each refusal |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A runtime block with `reasoning_effort` is refused as `unknown-key runtime.reasoning_effort` with the hint `reasoningEffort`. | `npx vitest run --no-coverage tests/definition.vitest.ts -t 'unknown-key'` prints 0 failed |
| REQ-002 | The checker fails a git-hook bot with `trigger.git-hook-disabled` when `gitHookTrigger` is false or absent, and passes it when true. | `npx vitest run --no-coverage tests/bot-check.vitest.ts -t 'git-hook-disabled'` prints 0 failed |
| REQ-003 | The checker fails `spec-folder-missing` for a spec_folder with no spec.md, and the parser refuses absolute paths, `..` and control characters. | `npx vitest run --no-coverage tests/bot-check.vitest.ts tests/definition.vitest.ts -t spec-folder` prints 0 failed |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | The template comment names the three forwarded keys and no longer says other keys go to the executor. | `rg -n 'go to the executor as written' $K/assets/bot-template.txt` prints nothing |
| REQ-005 | Every shipped recipe passes the checker after the change. | `npx vitest run --no-coverage tests/recipe-gate.vitest.ts` prints 0 failed |

The build checks these against `acceptance-criteria.md`, which the loop treats as this phase's evidence bar.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npx vitest run --no-coverage tests/definition.vitest.ts tests/bot-check.vitest.ts` prints 0 failed with one fixture per refusal.
- **SC-002**: `npx vitest run --no-coverage` in `$R` prints 0 failed, the recipe gate included.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The repository config reader for `gitHookTrigger` | The checker cannot see the flag | Read it through the same repo-config function the queue uses, so the two never disagree. |
| Risk | An operator bot with a stray runtime key starts failing | Low | That is the point; the refusal names the key and the near key to use. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None blocking.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Source research**: `../../016-skilled-integration-research/research/research.md`, section 11, ranks 5, 7
