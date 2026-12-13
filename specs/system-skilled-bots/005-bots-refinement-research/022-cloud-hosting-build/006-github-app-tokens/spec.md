---
title: "Feature Specification: Phase 6: github-app-tokens"
description: "Bots holds no git push credential: no installation token, no credential helper, and a token in a remote URL would leak into the clone. This phase mints one-hour GitHub App installation tokens scoped to one repository and serves them to git only through a credential helper."
trigger_phrases:
  - "github app tokens"
  - "phase 6 github app tokens"
  - "github app installation token"
  - "git credential helper bots"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 6: github-app-tokens

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 6 of 15 |
| **Predecessor** | 005-host-deploy-routine |
| **Successor** | 007-push-and-pr-step |
| **Handoff Criteria** | A run can mint a one-hour, one-repository App token against a fake GitHub API, and git reads it only through the bots credential helper |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 6** of the cloud hosting build, which moves system-skilled-bots onto one always-on Linux VM and gives it the push-and-PR output of the hosted coding agents. It plans recommendation rank 2 (the token half) of the cloud hosting research (wave 2, effort M, risk Low to medium).

**Scope Boundary**: Minting installation tokens and serving them to git. No push, no pull request and no runner change.

**Dependencies**:
- None in code: the push-and-PR work is host-independent and can be built on the laptop beside wave 1.
- The real App is operator action OA5; every test uses a loopback fake of the GitHub API.

**Deliverables**:
- `lib/github-app.ts`: App JWT signing and installation token minting, scoped to one repository
- `bots git-credential get`, a git credential helper that answers only for the run's repository
- A `github` block in `bots/config.json` naming the App and installation ids
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Bots has no way to hold a push credential. The runtime has no installation-token code and no credential helper, fine-grained PATs cannot read check runs, and a token placed in a remote URL is written into the clone's `.git/config` where any later run can read it.

### Purpose
A run gets a one-hour GitHub App installation token scoped to one repository, and git reads it only through a credential helper, never from the clone's config, the environment or a log.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -c -e 'installation' -e 'credential.helper' -e 'access_tokens' .skilled/skills/system-skilled-bots/runtime/lib
exit 1
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Sign an App JWT (RS256 with `node:crypto`, `iss` the App id, `exp` at most 10 minutes out) from the private key held in the bots secret vault.
- Exchange it at `POST /app/installations/{id}/access_tokens` with `repositories: [<repo>]` and the least permissions (`contents: write`, `pull_requests: write`), and cache the token per run until 5 minutes before `expires_at`.
- Add `bots git-credential get`, which answers `username=x-access-token` and the token only for `github.com` and the run's repository, reading a 0600 run-scoped token file under the state root.
- Add a `github` block (`appId`, `installationId`, `keySecret`, `apiBase`) to `bots/config.json` validation, with `apiBase` defaulting to the public API and set to a loopback fake in tests.

### Out of Scope
- Pushing and opening pull requests - phase 007.
- Creating or installing the App, and storing its private key - operator action OA5.
- Fine-grained PATs - eliminated, since GitHub refuses them check-run reads.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/lib/github-app.ts | Create | JWT signing, token minting and the per-run cache |
| .skilled/skills/system-skilled-bots/runtime/lib/git-credential.ts | Create | The credential helper protocol |
| .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts | Modify | The `github` block |
| .skilled/bin/bots.cjs | Modify | The `git-credential` verb |
| .skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts | Create | Minting, scoping, refusals and the helper |
| .skilled/skills/system-skilled-bots/runtime/tests/support/fake-github.ts | Create | A loopback fake of the GitHub API endpoints this and 007 use |
| .skilled/skills/system-skilled-bots/runtime/tests/command-assets.vitest.ts | Modify | The verb drift test knows `git-credential` |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Against the fake API, minting sends a JWT whose `iss` is the App id and whose `exp` is at most 10 minutes out, posts `repositories: ["<repo>"]`, and returns the token with its `expires_at`. |
| REQ-002 | Piping `protocol=https`, `host=github.com` and the run's repository path into `bots git-credential get` prints `username=x-access-token` and the token, and prints nothing for any other host or repository. |
| REQ-003 | The token is never written to `.git/config`, the remote URL, the run record or run output. |
| REQ-004 | A missing private key, an unknown installation or a 401 from the API returns `github-app-key-missing`, `github-installation-not-found` or `github-auth-failed` and mints nothing. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | The run's token file is removed when the run ends, whether it succeeded or failed. |
| REQ-006 | Config validation refuses a `github` block missing `appId` or `installationId`. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A fake-API mint yields a token scoped to one repository that only the credential helper hands to git.
- **SC-002**: No file outside the 0600 token file holds the token.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The operator's GitHub App (OA5) | No live push until it exists | Every test uses the loopback fake; the `apiBase` setting is the only switch between fake and real |
| Risk | A token reaches a log or the clone | Med | The helper reads a 0600 file; REQ-003 greps every written file for the token |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: A mint against the fake completes in under 2 s.

### Security
- **NFR-S01**: The token file is 0600 and named by run id; the private key never leaves the vault process memory.

### Reliability
- **NFR-R01**: An expired cached token is re-minted before use, never served.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: No `github` block: no token step runs and nothing changes for that bot.
- Maximum input: A run longer than one hour: the cache re-mints 5 minutes before expiry.
- Failure path: The API is unreachable: `github-auth-failed` with the network error as detail, nothing minted.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 11/25 | About 450 LOC over 7 files |
| Risk | 13/25 | Credentials and an external API |
| Research | 5/20 | The token endpoint is documented; the fake mirrors it |
| **Total** | **29/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does git on the VM need `credential.useHttpPath=true` for the helper to see the repository path? Decision: yes; the push step in 007 sets it for its one command, and this phase's helper refuses a request with no path.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
