---
title: "Feature Specification: Phase 2: headless-executor-logins"
description: "Three executor logins depend on the macOS Keychain or change billing off macOS, and a stray API key in a unit environment silently moves Claude runs to metered billing. This phase gives every executor kind a Keychain-free login, a round-trip probe and a guard against unchosen metered keys."
trigger_phrases:
  - "headless executor logins"
  - "phase 2 headless executor logins"
  - "keychain free executor login"
  - "setup-token linux executor"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: headless-executor-logins

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P0 |
| **Status** | In Review |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 15 |
| **Predecessor** | 001-vendor-sandbox-spike |
| **Successor** | 003-run-cost-capture |
| **Handoff Criteria** | Each admitted executor kind has a Keychain-free login path with a round-trip probe, and a metered key in a unit environment is refused unless chosen |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the cloud hosting build, which moves system-skilled-bots onto one always-on Linux VM and gives it the push-and-PR output of the hosted coding agents. It plans recommendation rank 3 of the cloud hosting research (wave 1, effort S, risk Medium).

**Scope Boundary**: Executor login checks, the metered-key guard at install and dispatch, and the auth policy text. No host setup, delivery or tunnel change.

**Dependencies**:
- None in code. The real tokens on the VM are operator action OA3, and the terms question is OA4.

**Deliverables**:
- An executor login probe in the setup walk that makes one real round trip per kind in use
- A refusal for metered keys in rendered unit environments unless `--metered` is given
- A Vibe guard off macOS that refuses a plain metered Mistral key unless the bot opts in
- Amended auth policy text in cli-claude-code and cli-codex, and a Linux logins section in the install guide
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
On a Linux host three executor logins break or change billing: the child env allowlist keeps `USER` and `LOGNAME` for the claude OAuth Keychain lookup, pi's repo providers read keys with a `!security` Keychain command, and Vibe's sign-in key read returns null off macOS, so Vibe falls back to a plain Mistral key that bills the API budget. In `-p` mode a present `ANTHROPIC_API_KEY` always wins, so a stray key in a unit environment silently moves Claude runs from plan limits to metered billing. Bots has no check that proves an executor is logged in short of a real run.

### Purpose
Every admitted executor kind logs in on a Linux host without a Keychain, metered billing happens only where the operator chose it, and one real round trip proves each login.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "find-generic-password|process.platform !== 'darwin'" .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts
243:  if (process.platform !== 'darwin') {
250:    ['find-generic-password', '-s', 'ai.mistral.vibe', '-a', 'MISTRAL_API_KEY', '-w'],
$ rg -n '"!security' .pi/custom-providers.md
72:No secret is stored in this repo. The provider's `apiKey` is pi's `!command` form, `"!security find-generic-password -s llmgateway-api-key -w"`, so the key comes from the macOS Keychain. pi runs the command at request time and does not cache the result, so the key is read on each request and never sits in a process environment. Three ways to provide it, in the order to prefer:
163:**pi** reads it with no further step. The block's `apiKey` is `"!security find-generic-password -s openscale-api-key -w"`, so pi runs that command at request time and the key never sits in a process environment.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add an `executor-login` step to the setup walk (`lib/setup-steps.ts`) that sends one fixed prompt per executor kind a bot uses and passes only on the fixed answer word, with a 60 s bound per kind.
- Refuse to render a launchd or systemd job whose environment names `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `MISTRAL_API_KEY` unless the install passes `--metered`, with cause `metered-key-in-unit`.
- Refuse a `cli-mistral-vibe` bot dispatch off macOS that would use a plain `MISTRAL_API_KEY`, with cause `vibe-metered-key`, unless the bot's config opts into metered billing.
- Amend the auth policy text in cli-claude-code (`setup-token` as `CLAUDE_CODE_OAUTH_TOKEN` on a one-operator host, API keys on a shared one) and cli-codex (copied `auth.json`, device-code login or an API key).
- Document each kind's headless login source in the install guide, and the host-side `${VAR}` key form for pi in `.pi/custom-providers.md`.

### Out of Scope
- Changing the shared deep-loop allowlist in `executor-audit.ts` - the guard lives in bots dispatch so deep-loop fan-out keeps its behaviour.
- Editing `.pi/models.json` - the operator's laptop keeps its Keychain form; the VM uses a host-side override.
- Minting or storing real tokens - operator action OA3.
- Any bypass or skip-permission mode for any executor - the operator ruled them out for every executor.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts | Modify | The `executor-login` probe step |
| .skilled/skills/system-skilled-bots/runtime/lib/installer.ts | Modify | The `metered-key-in-unit` refusal and `--metered` |
| .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts | Modify | The `vibe-metered-key` guard off macOS |
| .skilled/bin/bots.cjs | Modify | `--metered` on `schedule` |
| .skilled/skills/system-skilled-bots/runtime/tests/executor-login.vitest.ts | Create | Probe cases with fake executors and an empty HOME |
| .skilled/skills/system-skilled-bots/runtime/tests/installer.vitest.ts | Modify | The metered-key refusal |
| .skilled/skills/system-cli-orchestration/cli-claude-code/SKILL.md | Modify | Auth policy text |
| .skilled/skills/system-cli-orchestration/cli-codex/SKILL.md | Modify | Auth policy text |
| .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md | Modify | Linux executor logins section |
| .pi/custom-providers.md | Modify | Host-side `${VAR}` key form |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | With a fake `claude` that answers only when `CLAUDE_CODE_OAUTH_TOKEN` is set and HOME is an empty directory, the `cli-claude-code` login probe passes with the token and fails with `not logged in` without it. |
| REQ-002 | Installing a job whose environment names `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `MISTRAL_API_KEY` without `--metered` is refused with `metered-key-in-unit` and leaves no unit file. |
| REQ-003 | With the platform stubbed to linux, a `cli-mistral-vibe` dispatch that would use a plain `MISTRAL_API_KEY` is refused with `vibe-metered-key` unless the bot opts in. |
| REQ-004 | The probe proves a login only by a model round trip: a fake whose `auth check` or `login status` passes but whose prompt fails makes the probe fail. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | The cli-claude-code and cli-codex auth policy text names `setup-token` for a one-operator host and API keys for a shared one. |
| REQ-006 | The install guide has a Linux executor logins section naming each kind's headless source, and `.pi/custom-providers.md` documents the host-side `${VAR}` form. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The probe passes for every fake executor kind given its headless credential and fails without it, with HOME pointing at an empty directory.
- **SC-002**: No rendered unit carries a metered key unless the install said `--metered`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Anthropic's answer on a single operator's `setup-token` on an always-on host (open question 2) | If no, every Claude run moves to API keys and phase 010 moves earlier | OA4 sends the question; the setup-token path is the default only on a one-operator host, and the API-key path stays behind `--metered` |
| Risk | Long-lived tokens on a rented disk | Med | The token lives in the bots secret vault (0600), never in a rendered unit; the probe and the record never print it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: Each probe is bounded at 60 s, so a hung executor cannot hold the setup walk longer than 60 s per kind.

### Security
- **NFR-S01**: No probe, record or log contains a credential value: a vitest case writes a marker token and greps every file the walk wrote for it.

### Reliability
- **NFR-R01**: A failing probe for one kind still runs the probes for every other kind and names each result.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: No bot uses an executor: the step prints `no executors in use` and passes.
- Maximum input: All admitted kinds in use: one bounded probe per kind, each reported on its own line.
- Failure path: A fake executor that never answers: the probe reports `timeout` after 60 s and the step exits nonzero.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 11/25 | About 450 LOC over 10 files, three of them docs |
| Risk | 12/25 | Auth paths and billing; touches install and dispatch |
| Research | 6/20 | How a token reaches a dispatch from the vault needs a read |
| **Total** | **29/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Where does the Claude token live on the host: the bots secret vault read at dispatch, or a 0600 environment file? Decision: the vault, since `lib/secrets.ts` already stores 0600 files; T002 reads how a secret reaches a dispatch and falls back to an `EnvironmentFile=` only if the vault has no dispatch path, recording that in goal.md.
- Does Anthropic permit a single operator's `setup-token` on an always-on host? UNKNOWN; operator action OA4.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
