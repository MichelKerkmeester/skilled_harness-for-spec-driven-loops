---
title: "Feature Specification: Phase 5: host-deploy-routine"
description: "After a pull, approval hashes and skill pins silently refuse the bots it touched, and a bot enabled on both the laptop and the VM fires twice. This phase adds a redeploy command that reinstalls exactly the drifted bots and a host role that keeps a standby host from firing."
trigger_phrases:
  - "host deploy routine"
  - "phase 5 host deploy routine"
  - "bots host redeploy"
  - "one active host per bot"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 5: host-deploy-routine

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 5 of 15 |
| **Predecessor** | 004-linux-host-move |
| **Successor** | 006-github-app-tokens |
| **Handoff Criteria** | One command reinstalls exactly the drifted bots after a pull, and a standby host never fires a schedule |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 5** of the cloud hosting build, which moves system-skilled-bots onto one always-on Linux VM and gives it the push-and-PR output of the hosted coding agents. It plans recommendation rank 5 of the cloud hosting research (wave 1, effort S, risk Medium).

**Scope Boundary**: A host file under the state root, the `bots host` verb and the deploy routine docs. No state sync between hosts and no ownership in git.

**Dependencies**:
- 004-linux-host-move

**Deliverables**:
- `bots host status`, `bots host role active|standby` and `bots host redeploy [--dry-run] [--json]`
- A host file under the state root that a standby host reads before any scheduled fire or drain
- The deploy routine in the install and user guides
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
An unattended run runs only the bytes an operator approved, and installs pin each named skill, so every `git pull` or `/doctor:update` on the host leaves the bots it touched refused with `definition-drifted` or `skill-changed` until someone reinstalls each one by hand. Leases are reclaimed by local pid and identity is shared across clones, so a bot enabled on both the laptop and the VM fires twice, and nothing records which machine should run schedules.

### Purpose
After a pull, one command reinstalls exactly the bots whose approved bytes or pinned skills changed, and only the active host fires schedules.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node .skilled/bin/bots.cjs redeploy; echo $?
bots: unknown verb: redeploy
usage: bots [<verb>] [id] [--repo <path>] [--skilled-tree <path>]
2
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `bots host redeploy [--dry-run] [--json]`, which lists every installed bot whose definition approval or skill pins no longer match the checkout with its reason, and reinstalls those bots, re-approving and re-pinning, unless `--dry-run`.
- Add a host file under the state root with the host's name and role, set by `bots host role active|standby`, and print it with `bots host status`.
- On a standby host, a scheduled fire and a drain record `host-not-active` and start no executor, while a manual `bots run` still runs.
- Document the deploy routine: pull or `/doctor:update`, then `bots host redeploy --dry-run`, then `bots host redeploy`, and the rule that the laptop is `standby` for every bot the VM runs.

### Out of Scope
- Host ownership or roles in `bots/config.json` or git - eliminated, because a run with checkout write access could edit them.
- Syncing the state root - eliminated; leases stay host-local.
- Renaming or changing any existing verb's output.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/bin/bots.cjs | Modify | The `host` verb in `VERB_SPECS` and usage |
| .skilled/skills/system-skilled-bots/runtime/lib/host-deploy.ts | Create | Drift listing and the reinstall loop |
| .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts | Modify | The host file path and mode |
| .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts | Modify | The standby refusal for fires and drains |
| .skilled/skills/system-skilled-bots/runtime/tests/host-deploy.vitest.ts | Create | Drift, reinstall and standby cases |
| .skilled/skills/system-skilled-bots/runtime/tests/command-assets.vitest.ts | Modify | The verb drift test knows `host` |
| .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md | Modify | The deploy routine |
| .skilled/skills/system-skilled-bots/USER-GUIDE.md | Modify | One active host per bot |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | In a fixture world where one installed bot's BOT.md changed after install and another's named skill changed, `bots host redeploy --dry-run --json` lists exactly those two with reasons `definition-drifted` and `skill-changed`. |
| REQ-002 | `bots host redeploy` reinstalls the listed bots so their next scheduled fire is not refused, and leaves every unchanged bot's install record byte for byte the same. |
| REQ-003 | With the host role `standby`, a scheduled fire and a drain record `host-not-active` and start no executor, while a manual `bots run` still runs. |
| REQ-004 | The host file lives under the state root, never in the checkout. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | `bots host status` prints the host name and role, and `--json` prints both keys. |
| REQ-006 | The verb drift test and usage know `host`, and no existing verb's output changes. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: After a simulated pull that changes one bot, one `bots host redeploy` makes that bot's next fire run and touches no other bot.
- **SC-002**: A standby host starts no executor for any scheduled fire.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The operator runs the routine after each pull | A skipped routine still refuses drifted bots, as today | The runbook puts `redeploy --dry-run` right after the pull, and `bots status` shows drifted bots |
| Risk | Redeploy re-approves bytes the operator did not read | Med | `--dry-run` lists each bot and reason first; redeploy is an operator act, like `install`, and never runs from a bot run (refused in a child as a writing verb) |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The dry run over 50 fixture bots finishes in under 2 s.

### Security
- **NFR-S01**: A bot run cannot call `bots host` writes: the verb is in the child-refused set.

### Reliability
- **NFR-R01**: A reinstall failure for one bot is reported and the others still reinstall.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: No installed bots: `redeploy --dry-run` lists nothing and exits 0.
- Maximum input: Every bot drifted: each is listed and reinstalled in one run.
- Failure path: No host file: the host counts as `active` with its hostname, so today's behaviour holds.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 10/25 | About 500 LOC over 8 files |
| Risk | 11/25 | Re-approval is an authorisation act; standby gates scheduled fires |
| Research | 5/20 | Reads approval and skill pin code |
| **Total** | **26/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None blocking. The default role with no host file is `active`, so a laptop keeps its behaviour until the operator sets it to `standby`.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
