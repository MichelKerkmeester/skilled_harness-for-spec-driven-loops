---
title: "Feature Specification: Vibe bots sign in on macOS without an exported Mistral key"
description: "Starts a Vibe bot on macOS without an exported Mistral key, so the stored Vibe sign-in answers the run."
trigger_phrases:
  - "vibe bot sign in"
  - "vibe bots sign in on macos without"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Vibe bots sign in on macOS without an exported Mistral key

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-23 |
| **Branch** | `worktrees/816-vibe-bot-sign-in` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A bot on `cli-mistral-vibe` inherits `MISTRAL_API_KEY` from the shell that starts it. Vibe prefers that variable over its own keychain sign-in, so a stale key fails a run that the sign-in could answer. A valid key would bill the Mistral API budget without the bot asking for it.

### Purpose
On macOS a Vibe bot runs on the Vibe sign-in unless its `BOT.md` sets `metered: true`.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

The same bot in the same shell, which exports a `MISTRAL_API_KEY` that Mistral rejects. Before the change:
```text
Error: Invalid API key (from env var MISTRAL_API_KEY). Please check your API key and try again.
bots: r4 run 20261223T154921Z-c0d0df29 failed: crash (class environment)
exit=1
```
After the change:
```text
Reading API keys from the macOS Keychain (set them as environment variables to skip this)
bots: r4 run 20261223T172922Z-4d93a481 completed
exit=0
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Remove `MISTRAL_API_KEY` from the environment of a Vibe child on macOS unless the bot is metered.
- Prove both cases with one test that reads what the child received.
- Describe the macOS case in the four documents that explain the metered key.

### Out of Scope
- Hosts other than macOS - a plain key there is refused `vibe-metered-key` already.
- The invalid key in the operator's own shell - only the operator can replace or remove it.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modify | Drops the key from the child environment |
| `.skilled/skills/system-skilled-bots/runtime/tests/executor-login.vitest.ts` | Modify | One new test |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Modify | Sign-in table |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | Refusal table |
| `.skilled/skills/system-skilled-bots/assets/bot-template.txt` | Modify | Comment of `metered` |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md` | Modify | Text of `metered` |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set

```text
.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts
.skilled/skills/system-skilled-bots/runtime/tests/executor-login.vitest.ts
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A macOS Vibe child of an unmetered bot starts without `MISTRAL_API_KEY` | `executor-login.vitest.ts` reads `absent` in the child |
| REQ-002 | A bot with `metered: true` keeps the key | The same test reads `set` in the child |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | The environment of the caller stays as it was | The same test finds the key still in the parent environment |
| REQ-004 | The documents name the macOS case | `rg -n 'macOS' INSTALL-GUIDE.md USER-GUIDE.md` prints the two changed rows |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A real Vibe bot run completes in a shell that exports a rejected key.
- **SC-002**: The whole bots suite and its type check pass with the new test.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | A Vibe sign-in in the macOS keychain | The run fails at the login check | Sign in to Vibe, or set `metered: true` to use the key |
| Risk | A macOS bot relied on the exported key | Low | `metered: true` keeps the key, and the four documents say so |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None. The operator chose this packet, the worktree and one real Vibe run on 2026-12-23.
<!-- /ANCHOR:questions -->

---


