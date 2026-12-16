---
title: "Feature Specification: Natural executor mentions in the Pi dispatch gate"
description: "The Pi dispatch gate authorizes a direct CLI dispatch only when the request carries the exact cli-* skill token, so natural requests such as use cli claude code opus medium or Use Claude Code. are denied. This packet lets natural executor names authorize while keeping every refusal rule and blocking paths and hook talk from authorizing."
trigger_phrases:
  - "natural executor mentions"
  - "pi dispatch gate natural names"
  - "use claude code dispatch denied"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Natural executor mentions in the Pi dispatch gate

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
| **Branch** | `worktrees/751-cli-dispatch-natural-mentions` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Under Pi, `shouldDenyPiDispatch` allows a direct dispatch only when the operator's request contains the exact skill token, such as `cli-claude-code`. A natural request such as `use cli claude code opus medium` or `Use Claude Code.` is denied, so the operator has to learn the internal skill spelling to get a dispatch they plainly asked for.

### Purpose
A request that names the executor the way a person would, such as `Claude Code`, `use codex` or `Mistral Vibe`, authorizes the matching dispatch. A path, a quoted name, a negated name or talk about the hooks still does not.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
`npx tsx scratch/probe.ts` against the unchanged gate, with each row's expected verdict after this change (abridged to the rows that differ, plus the summary line):

```text
{"command":"claude -p \"task\"","userText":"use cli claude code opus medium","denied":true,"expected":false,"ok":false}
{"command":"claude -p \"task\"","userText":"Use Claude Code.","denied":true,"expected":false,"ok":false}
{"command":"claude -p \"task\"","userText":"use claude for this","denied":true,"expected":false,"ok":false}
{"command":"claude -p \"task\"","userText":"not opencode, use Claude Code","denied":true,"expected":false,"ok":false}
{"command":"codex exec \"task\" </dev/null","userText":"have codex review the diff","denied":true,"expected":false,"ok":false}
{"command":"codex exec \"task\" </dev/null","userText":"not Claude Code, use codex","denied":true,"expected":false,"ok":false}
{"command":"opencode run -m p/m \"task\" </dev/null","userText":"delegate it to opencode","denied":true,"expected":false,"ok":false}
{"command":"pi --offline -p \"task\" </dev/null","userText":"via pi please","denied":true,"expected":false,"ok":false}
{"command":"vibe -p \"task\" --output-dir out </dev/null","userText":"use Mistral Vibe","denied":true,"expected":false,"ok":false}
mismatches=9/22
```

The suite baseline is `vitest run` over `dispatch-preflight-lint.test.ts` and `dispatch-audit.test.mjs`: `Test Files  2 passed (2)`, `Tests  384 passed (384)`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a natural-name resolver next to the executor registry in `dispatch-audit.mjs`, so `Claude Code`, `cli claude code`, `Mistral Vibe` and the other spellings resolve to one skill.
- Let the Pi gate authorize on those names. A multi-word name works wherever a canonical name works today. A single bare word (`claude`, `codex`, `opencode`, `pi`, `vibe`) works only right after an intent verb such as `use`, `ask`, `have`, `delegate it to` or `via`.
- Refuse a natural name that sits inside a path or is followed by a hook-talk noun such as `hooks`, `adapter` or `extension`.
- Make the reset form (`not <other>, use <name>`) and the next-sentence retraction resolve multi-word names on both sides.
- Reword the Pi denial text and update the READMEs, the feature catalog and the two playbook scenarios that quote it.

### Out of Scope
- Changing how canonical `cli-*` tokens authorize. They keep today's behavior exactly, so no existing test changes meaning.
- The `/deep:* --executor=cli-X` rule, command classification and audit records. None of them reads operator prose.
- Other runtimes. Only Pi runs this gate.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs` | Modify | Export the natural-name table and `executorMentionSkill` |
| `.skilled/hooks/cli-dispatch/lib/dispatch-audit.test.mjs` | Modify | Resolver coverage |
| `.skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.ts` | Modify | Natural-mention scan, intent-verb and hook-noun guards, reset and retraction resolution, denial text |
| `.skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.test.ts` | Modify | Authorization matrix for all five executors |
| `.skilled/hooks/cli-dispatch/README.md`, `.skilled/hooks/cli-dispatch/pi/README.md` | Modify | Authorization description |
| `.skilled/skills/system-cli-orchestration/feature-catalog/cli-dispatch-authorization/cli-dispatch-authorization.md` | Modify | Behavior contract |
| `.skilled/skills/system-cli-orchestration/manual-testing-playbook/plugins-and-hooks/cli-dispatch-preflight-authorization.md`, `cli-dispatch-preflight-authorization-conversation.md` | Modify | Scenario wording and the expected denial string |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A multi-word natural name authorizes its own executor | The probe rows `use cli claude code opus medium`, `Use Claude Code.` and `use Mistral Vibe` print `"denied":false` |
| REQ-002 | A bare single-word name authorizes only after an intent verb | `use claude for this`, `have codex review the diff`, `delegate it to opencode` and `via pi please` print `"denied":false`, while `the pi extension is broken` and `that design has a nice vibe` print `"denied":true` |
| REQ-003 | Paths and hook talk never authorize through a natural name | `fix .skilled/hooks/cli-dispatch/pi/README.md`, `update the Claude Code hooks` and `look at the opencode adapter` print `"denied":true` |
| REQ-004 | Every existing refusal still holds | Quoted (`use "Claude Code"`), negated (`do not use Claude Code`) and mismatched (`Use Codex.` for `claude -p`) rows print `"denied":true`, and all 384 baseline tests still pass |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-005 | The reset form resolves multi-word names on both sides | `not opencode, use Claude Code` and `not Claude Code, use codex` print `"denied":false`, and `not Claude, use claude code` prints `"denied":true` |
| REQ-006 | The denial text and every doc that quotes it agree | `rg -n "Name the matching executor" .skilled/hooks/cli-dispatch .skilled/skills/system-cli-orchestration` prints nothing |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npx tsx scratch/probe.ts` prints `mismatches=0/22` and exits 0.
- **SC-002**: The two dispatch suites pass with more than 384 tests, and every one of the 384 baseline tests still passes.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `executorSkill` in `dispatch-audit.mjs` stays the one spelling-to-skill lookup | A second table could map one name to two skills | The natural-name table resolves through the same skill names and lives in the same file |
| Risk | A bare word such as `pi` or `claude` appears in ordinary repo talk and authorizes a dispatch the operator never asked for | High | Bare words need an intent verb before them, and paths and hook-talk nouns refuse. The probe and tests carry negative rows for each |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None. The operator chose the intent-verb rule for bare names on 2026-12-16 and asked for broad verb coverage.
<!-- /ANCHOR:questions -->

---
