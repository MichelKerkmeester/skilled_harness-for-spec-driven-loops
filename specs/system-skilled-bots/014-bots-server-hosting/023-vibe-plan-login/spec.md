---
title: "Feature Specification: Phase 23: vibe-plan-login"
description: "A Vibe bot on a Linux host asks for a metered API key. This phase lets it use the sign-in of the Vibe plan."
trigger_phrases:
  - "vibe plan login"
  - "phase 23 vibe plan login"
  - "vibe bot on linux"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 23: vibe-plan-login

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-29 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 23 of 24 |
| **Predecessor** | 022-bots-tool-updates |
| **Successor** | 024-server-disk-care |
| **Handoff Criteria** | A scheduled Vibe bot on the server completes on the plan, `scratch/server.txt` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 23** of the Bots server hosting specification.

**Scope Boundary**: How a Vibe run on Linux finds its sign-in. Runs on macOS stay as they are.

**Dependencies**:
- Vibe 3.2.9 in the image and the new container of phase 022 on the server

**Deliverables**:
- A Linux path in the shared runner that uses the token file of the host
- The guides, corrected on the Vibe login and on the check of metered keys
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
On Linux the shared runner looks for the macOS keychain, finds none and refuses a Vibe run without `MISTRAL_API_KEY`. That key bills the API budget, not the plan. The guides say that no plan login works on Linux, but Vibe signs in there and keeps its tokens in a file.

The operator said on 2026-12-29: "we need logins for scheduled too all cli runtimes", "We do want normal subscription non api plans" and "For vibe".

### Purpose
A scheduled Vibe bot on a Linux host runs on the Vibe plan of the operator.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Read from Vibe 3.2.9 in the `agents` container and tried there on 2026-12-29:
```text
utils/token_store.py        opens oidc_tokens.json with O_NOFOLLOW: "Token store file must not be a symlink"
utils/token_store.py        writes by atomic replace, so a hard link or a copy parts from the original
_oidc_credentials.py        puts the refresh lock beside the token file, so only runs with one VIBE_HOME share it
run folder with .vibe/      with --trust its model row, allowed_models and hook load, without --trust none does
```
The trial used an empty home and an invalid key, so it cost nothing.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- On Linux, without a chosen metered key, start Vibe with the home that holds the sign-in as `VIBE_HOME`
- Put the settings, the hooks and the context budget of the run in `.vibe/` of its own run folder
- Refuse by name when the token file is missing, before the run starts
- Correct the guides: the plan login on Linux, and the check on metered keys that cannot see a key inside the login file of OpenCode or Pi

### Out of Scope
- macOS - the keychain already serves runs with separate homes
- Runs in a remote sandbox - the token file never leaves the host, so such a run is refused, as before
- Vibe dispatches typed by hand and `quota-failover-run.cjs` - they run on the Mac

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/vibe-account-home.cjs` | Modify | Finds the token file and names the home for a run |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modify | Places the run settings in the run folder on that path |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Modify | Admits the variable that clears an inherited login choice |
| `.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs` | Modify | Removes the run settings after a single iteration and keeps an exported key from the child |
| `.skilled/skills/system-deep-loop/runtime/scripts/sandbox-conformance.cjs`, `review-archive-retention.cjs` | Modify | The same key rule for the probe, and the run settings leave an old archive |
| `.gitignore`, two assets in `.skilled/commands/deep/assets/`, `deep-review/references/protocol/loop-protocol.md` | Modify | Name the run settings beside the disposable home |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/` three files | Modify | Cases for both platforms |
| `.skilled/skills/system-skilled-bots/backend/lib/browser-run.ts` | Modify | Writes the browser entry into the run settings, never into the shared home |
| `.skilled/skills/system-skilled-bots/backend/lib/run-cost.ts` | Modify | Names a run without a key as billed to the plan |
| `.skilled/skills/system-skilled-bots/backend/lib/sandbox.ts` | Modify | Keeps the token path out of a remote sandbox |
| `.skilled/skills/system-skilled-bots/backend/tests/` | Modify | The login probe and a run on Linux |
| Guides of the bots skill and `cli-mistral-vibe/`, `system-spec-kit/runtime/ENV-REFERENCE.md`, `fallback-router.md` and three changelogs | Modify | The login on Linux and the limits |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-deep-loop/runtime/scripts/lib/vibe-account-home.cjs
.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A Vibe run on Linux with a token file and no `MISTRAL_API_KEY` starts and uses the sign-in |
| REQ-002 | No run copies, links or moves the token file, and no token reaches a log, a receipt or a run folder |
| REQ-003 | Two runs at once share one sign-in, and both still work after one of them renewed it |
| REQ-004 | The guards of the repository load in a run on this path. When they cannot, the run is refused |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | Without a token file the run is refused with a line that names the login command |
| REQ-006 | A run on macOS and a run with `metered: true` behave as before |
| REQ-007 | No guide says that a plan login cannot work on Linux, and the guide names the login files that the metered check cannot read |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: On the server a scheduled Vibe bot completes with no `MISTRAL_API_KEY` in its environment.
- **SC-002**: A second Vibe run right after it completes too, so the sign-in survived.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | A Vibe login in the `bots` container | No live proof | The operator logs in once, `docker/README.md` gives the line |
| Dependency | The weekly Vibe allowance | No live proof while it is spent | It resets on 2026-12-30 at 09:55 UTC |
| Risk | The settings of the shared home reach a run | Medium | The run settings win over the home, and a case proves the model and the allowed list |
| Risk | A bot with a shell can read the token file | Medium, as with every other tool login | The same limit as for Codex and Claude Code, the guide names it |
| Risk | A later Vibe drops project settings or `--trust` | High | The version check allows 3.2 only, and the run refuses when its hooks did not load |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: Finding the sign-in reads file facts only and starts no process

### Security
- **NFR-S01**: The runner checks that the token file exists and never reads its content

### Reliability
- **NFR-R01**: A run that is killed never leaves the sign-in unusable
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a home without a token file is refused with the login command
- Both present: a chosen metered key wins and the run keeps its disposable home
- Failure path: a renewal that fails ends that run with the message of Vibe and leaves the file as it was
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 9/25 | Two shared scripts, one bots file, tests and guides |
| Risk | 15/25 | A shared runner and a sign-in that a wrong copy revokes |
| Research | 8/20 | How Vibe stores, renews and locks its tokens |
| **Total** | **32/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


