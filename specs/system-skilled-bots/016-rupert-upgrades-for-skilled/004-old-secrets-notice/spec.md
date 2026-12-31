---
title: "Feature Specification: Old secrets notice in bot readiness"
description: "Names a stored secret that is older than a set limit in the readiness report, with its age and never its value. The check is opt-in per bot and has a default limit of one year."
trigger_phrases:
  - "old secrets notice"
  - "phase 4 old secrets notice"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/004-old-secrets-notice"
    last_updated_at: "2026-12-30T08:20:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "spec-004-old-secrets-notice"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Old secrets notice in bot readiness

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 13 |
| **Predecessor** | 003-quiet-hours |
| **Successor** | 005-forgotten-promises |
| **Handoff Criteria** | The opt-in check, its tests on macOS and Linux, the user guide, the feature catalog, the manual testing playbook and the changelog are done and validate. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the Rupert upgrades for Skilled Bots specification.

**Scope Boundary**: One read-only check in the readiness report for a bot that opts in by naming it in `BOT.md`. No rotation, no push notice and no new verb.

**Dependencies**:
- The vault index keeps `updatedAt` for every stored name in `.skilled/skills/system-skilled-bots/backend/lib/secrets.ts:112`.
- The readiness report already reads the vault index once in `.skilled/skills/system-skilled-bots/backend/lib/readiness.ts:608`.

**Deliverables**:
- One opt-in `BOT.md` key for the age limit.
- One readiness note for an old secret. It never changes whether the bot is ready.
- Tests, user guide, feature catalog, manual testing playbook scenario and changelog entry.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The readiness report names a stored secret that is missing or unreadable. It does not name a stored secret that has not changed for a long time. An operator who relies on the readiness report sees a bot as ready while its secret may be old.

### Purpose
The readiness report names a stored secret that is older than the bot's limit, with the name and age and never the value.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "GapKind|notes\?:|function secretGaps|reason: 'secret-missing'|updatedAt" .skilled/skills/system-skilled-bots/backend/lib/readiness.ts .skilled/skills/system-skilled-bots/backend/lib/secrets.ts | head -14
.skilled/skills/system-skilled-bots/backend/lib/secrets.ts:112:  updatedAt: string;
.skilled/skills/system-skilled-bots/backend/lib/secrets.ts:129:  updatedAt: string;
.skilled/skills/system-skilled-bots/backend/lib/secrets.ts:368:    const updatedAt = raw.updatedAt;
.skilled/skills/system-skilled-bots/backend/lib/secrets.ts:369:    if (typeof updatedAt !== 'string' || Number.isNaN(Date.parse(updatedAt))) {
.skilled/skills/system-skilled-bots/backend/lib/secrets.ts:370:      return unreadable(`index-invalid: ${name}.updatedAt: ${path}`);
.skilled/skills/system-skilled-bots/backend/lib/secrets.ts:374:    const entry: SecretsIndexEntry = { ...raw, backend, createdAt, updatedAt, setBy };
.skilled/skills/system-skilled-bots/backend/lib/secrets.ts:912:      updatedAt: at,
.skilled/skills/system-skilled-bots/backend/lib/secrets.ts:950:    rows.push({ name, backend: entry.backend, createdAt: entry.createdAt, updatedAt: entry.updatedAt, setBy: entry.setBy });
.skilled/skills/system-skilled-bots/backend/lib/readiness.ts:51:export type GapKind = 'secret' | 'approval' | 'executor-login' | 'channel' | 'schedule' | 'host' | 'definition';
.skilled/skills/system-skilled-bots/backend/lib/readiness.ts:55:  kind: GapKind;
.skilled/skills/system-skilled-bots/backend/lib/readiness.ts:67:  notes?: string[];
.skilled/skills/system-skilled-bots/backend/lib/readiness.ts:239:function secretGaps(context: ReportContext, definition: BotDefinition): Gap[] {
.skilled/skills/system-skilled-bots/backend/lib/readiness.ts:253:    return [{ kind: 'secret', reason: 'secret-missing', detail: `${name} is not in the vault index`, fix }];
$ rg -n "secret_max_age|secret-old|old secret|secret age" .skilled/skills/system-skilled-bots/backend/lib/readiness.ts .skilled/skills/system-skilled-bots/backend/lib/definition.ts
(no output, exit 1)
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add one opt-in `BOT.md` key `secret_max_age` that is off when absent or `false`, uses 365 days when `true` and takes a whole number of days otherwise.
- Name the bot's stored secret in the readiness report as a note that starts with `secret-old` when the vault index `updatedAt` is older than the limit.
- Print the secret name, its age in whole days and the limit and never the value.
- Keep the check read-only with no new verb, no rotation and no push notice.

### Out of Scope
- Rotating or replacing a secret - only the readiness report names it.
- A push notice or a new delivery target - the first build is the report only.
- Checking secrets a bot does not declare in its `secrets` key - the check reads the bot's own secret row.
- A database service or an open port - the vault index is a file under the state root.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Modify | Add the `secret_max_age` key, its bounds and its refusal |
| `.skilled/skills/system-skilled-bots/backend/lib/readiness.ts` | Modify | Add the note beside the session notes (line 663) from the rows of `listSecrets` |
| `.skilled/skills/system-skilled-bots/backend/tests/definition.vitest.ts` | Modify | Prove the key parse, the default and the refusal |
| `.skilled/skills/system-skilled-bots/backend/tests/readiness.vitest.ts` | Modify | Prove the off default, the note, the unchanged `ready`, the age text and the no-value rule |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | Describe the key and the note |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md` | Modify | Document the new `BOT.md` key |
| `.skilled/skills/system-skilled-bots/assets/bot-template.txt` | Modify | Show the optional key in the template |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/feature-catalog/vault/secret-vault.md` | Modify | List the readiness check and its source files |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/vault/old-secret-notice.md` | Create | Manual scenario with the next free BOT number for the old secret notice |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md` | Modify | Register the scenario in the Vault section and the index |
| `.skilled/skills/system-skilled-bots/changelog/` | Create | Changelog entry for the opt-in old secret notice |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A `BOT.md` without `secret_max_age` gets no age note, even when its stored secret is older than one year. | A readiness test with an `updatedAt` 400 days old and no key reports `ready: true` and no `secret-old` note. |
| REQ-002 | `secret_max_age` is parsed as a `BOT.md` key. Absent or `false` is off. `true` uses 365 days. A whole number from 1 to 3650 sets the limit. Any other value is refused `secret_max_age-invalid`. | `definition.vitest.ts` asserts 365 for `true`, the given days for a number and the refusal for `0`, `-1`, `1.5` and `"30d"`. |
| REQ-003 | For an opted-in bot whose declared `secrets` row is older than the limit, readiness prints a note that starts with `secret-old` and `ready` stays as it was. The note names the secret, its age in whole days and the limit, never the value, and ends with `bots secret set <name>`. | A readiness test with `updatedAt` 400 days ago and `secret_max_age: 365` finds `ready: true`, a note holding `secret-old`, the name, `400` and `365`, and the fake secret value absent from plain and JSON output. |
| REQ-004 | The check writes nothing, reads no secret value, adds no verb and sends no notice. | A readiness test lists the state root before and after with the same files and finds no new file. The phase adds no CLI verb and no delivery entry. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A bot with `secret_max_age: true` and a secret whose `updatedAt` is 400 days old gets one readiness note with `secret-old`, the age `400 days` and the limit `365 days` and its secret value appears in no output.
- **SC-002**: A bot without `secret_max_age` reports the same readiness as today for an old secret.
- **SC-003**: `secret_max_age: "30d"` is refused `secret_max_age-invalid` and starts nothing.
- **SC-004**: The backend definition, readiness and secrets tests pass on macOS and on Linux.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `updatedAt` in the vault index at `.skilled/skills/system-skilled-bots/backend/lib/secrets.ts:112` | No date means no age to compare | Cannot happen. The reader refuses an index whose entry has no date (lines 368 to 370) and readiness reports that as today. |
| Risk | The note could carry a secret value | High, because the report prints to screens and logs | Build the note from the name and timestamps only. A test proves the fake value is absent. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

None for the operator. The lead settled these on 2026-12-30:

- A secret without a date is not covered, because the reader already refuses such an index at `.skilled/skills/system-skilled-bots/backend/lib/secrets.ts:368-370`.
- An old secret is a note and not a gap, so a working bot never turns to not ready on its birthday.
- The limit is the `BOT.md` key `secret_max_age`, for the declared `secrets` row only, from 1 to 3650 days.
<!-- /ANCHOR:questions -->

---
