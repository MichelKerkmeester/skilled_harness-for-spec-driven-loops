---
title: "Feature Specification: Close every open end of system-skilled-bots"
description: "The bots skill still has red CI checks, phases never marked closed, docs that name a command two ways and live checks nobody ran. This packet closes each one or records why it stays."
trigger_phrases:
  - "open ends closeout"
  - "close every open end of system skilled bots"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Close every open end of system-skilled-bots

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-21 |
| **Branch** | `worktrees/789-bots-open-ends-closeout` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Four CI jobs fail on main, so a new regression in the menus, the routing corpus, the README manifest or the skill packages would hide behind the old one. About twenty finished phases of the bots build never got their closing suite run, so their parents still read Draft. The docs name one command two ways, the terminal screen prints a raw reason code and two live checks were never run.

### Purpose
Every open end of `system-skilled-bots` is closed with evidence or carries a written reason for staying open.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ gh run list --branch main --limit 25   (runs of 82630f56658 and a970b533c0c)
82630f56658  failure  sk-doc Script Tests
82630f56658  failure  Advisory Checks
a970b533c0c  failure  Routing Registry Drift Guard

$ package_skill.py <skill> --check --strict   (over .skilled/skills/*/ and */*/)
10 skills print "Strict mode: N contract requirement(s) unmet"
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Fix the red CI checks at their cause, in the bots skill and in every other skill that fails the same checks.
- Close the phases under packets 019, 021, 022 and 024 on a whole-suite run, then the Draft parents above them.
- Close `004-continuous-improvement`.
- Run the Seatbelt probe and one Claude cloud task, and write what they printed.
- Correct the channel command name in the docs, map the raw reason code in the terminal screen and test a bot that has no conversation.

### Out of Scope
- The Codex cloud and routine live checks. The operator was not offered them, and the installed codex no longer has `codex cloud`.
- Devin in the Seatbelt probe. Its integration was removed.
- Worktree 549. Its ignored files are absent from main and the operator decides about them.
- New bot features. The software factory work is its own packet.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/gate-3-menu-parity.test.mjs` | Modify | Hold the deep menus to their own option C wording |
| `.skilled/skills/system-skilled-bots/ROUTER.md` | Modify | Add the four missing status keywords |
| `specs/system-deep-loop/loop-architecture/003-deprecate-improvement-modes/013-drift-guard-repairs/baseline/routing-baseline.json` | Modify | Repin the holdout corpus |
| The frozen README manifest under `.skilled/skills/sk-doc/` | Modify | Regenerate without the two deleted folders |
| Ten skills that fail `package_skill.py --strict` | Modify | Frontmatter versions, descriptions and heading order |
| `.skilled/skills/system-skilled-bots/*.md` | Modify | One name for the channel setup command |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/` | Modify | Plain reason wording and one missing test |
| Phase docs under `specs/system-skilled-bots/` | Modify | Closing evidence and status |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The four red CI jobs pass locally: the Gate 3 menu test, the bots router vocabulary, the routing corpus gate, the README manifest and `package_skill.py --check --strict` over every skill |
| REQ-002 | The whole bots suite and the whole deep-loop suite pass from the final state, or each failure also fails on the unedited tree and is named |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | Every phase listed in scope reads Complete with evidence that was run, or names what blocks it |
| REQ-004 | Each parent whose children all read Complete reads Complete too |
| REQ-005 | `004-continuous-improvement` reads Complete and validates |
| REQ-006 | The Seatbelt probe and the Claude cloud task each have their printed output in the packet that asked for them |
| REQ-007 | The docs use the channel command form that `bots.cjs` accepts, and the bots docs guards pass |
| REQ-008 | The terminal screen shows no raw reason code where a plain wording exists, and a bot with no conversation has a test |
| REQ-009 | Each mockup gap left alone carries a recorded reason |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Every CI job that failed on `a970b533c0c` and `82630f56658` passes when its command runs in this worktree.
- **SC-002**: A search for Draft, Implemented or In Review over the packets in scope prints only rows with a recorded blocker.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Claude cloud login on this Mac | The cloud task cannot run | Record the printed error and leave the item open |
| Dependency | claude, opencode and pi logins | A probe row stays empty | Write the error in the probe table |
| Risk | A phase is marked Complete on evidence nobody ran | High | Read each phase's open box and run the command it names |
| Risk | A load spike makes a timing test fail | Medium | Rerun that one file alone and report both results |
| Risk | Moving headings breaks a link into the page | Low | Search for the anchor before moving a section |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a bot with no conversation shows its empty state in the terminal screen.
- Maximum input: N/A, no input grows with this change.
- Failure path: an unknown reason code still prints as it is, so a new code is never hidden.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 20/25 | About 60 files, mostly docs |
| Risk | 8/25 | One live cloud task, no API change |
| Research | 10/20 | Causes traced from the CI logs |
| **Total** | **38/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- What should happen to the ignored files in worktree 549? The operator decides. It does not block this packet.
<!-- /ANCHOR:questions -->

