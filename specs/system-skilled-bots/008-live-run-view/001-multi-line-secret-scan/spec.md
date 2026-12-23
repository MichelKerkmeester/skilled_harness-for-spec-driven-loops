---
title: "Feature Specification: Phase 1: multi-line-secret-scan"
description: "A stored secret of several lines that a bot prints as plain text survives the end-of-run scan. This phase removes it and puts the redaction in one shared function."
trigger_phrases:
  - "multi line secret scan"
  - "phase 1 multi line secret scan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: multi-line-secret-scan

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-22 |
| **Branch** | `worktrees/795-live-run-view` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 7 |
| **Predecessor** | None |
| **Successor** | 002-small-window-fixes |
| **Handoff Criteria** | One shared function removes known secrets, several lines included, and the phase's vitest cases pass. Phase 003 starts after that |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the Live view of what each bot does and a terminal app that works in small windows specification.

**Scope Boundary**: The removal of known secret values from text in the bots runtime. No step recorder, no app change.

**Dependencies**:
- None before this phase. Phase 002 works on the app and runs beside it.
- Phase 003 imports the function this phase exports. Both phases change `runner.ts`, so 003 starts after this one.

**Deliverables**:
- One exported redaction function in `secret-matcher.ts`
- The end-of-run scan and the answer scan using it
- Tests and three short doc updates
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`redactText` in `runtime/lib/runner.ts` searches only the text that `unwrapEncodedRuns` returns. That function removes a line break between long runs of letters and digits, so a stored value that holds such line breaks no longer matches and stays in the run's output.

### Purpose
A stored secret of several lines is removed from a run's output, whether it is printed whole, printed line by line or printed with other line ends.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

Run from `.skilled/skills/system-skilled-bots/runtime` at commit `88e52e0408b`:

```text
$ node --import ./node_modules/tsx/dist/loader.mjs ../../../../specs/system-skilled-bots/008-live-run-view/scratch/live-view/notes/multiline.mjs
base64-like lines    plain text: MISSED | JSON line: found | without unwrap: found
PEM                  plain text: MISSED | JSON line: found | without unwrap: found
lines with spaces    plain text: found | JSON line: found | without unwrap: found
```

The two `MISSED` cells are the bug. The third row is found because short words with spaces are never unwrapped.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `createSecretRedactor` to `runtime/lib/secret-matcher.ts`
- Match the text as it stands and also the unwrapped view
- Match each long line of a several-line value and both kinds of line end
- Replace `redactText` in `runtime/lib/runner.ts` with that function
- Add tests and update the docs that describe the scan

### Out of Scope
- `findSecretLiteral` in `runtime/lib/dispatch.ts`. It has the same miss but refuses prompts and messages rather than cleaning output. See the open questions
- Key shapes, private key blocks, bearer tokens, run tokens and encodings of environment values. Phase 003 adds them
- A secret that a child decodes before printing, such as a PEM stored as one line of base64. The decoded text is not a known value
- A short line, under 16 characters, printed on its own. Matching it would redact ordinary text
- The line numbers that `ARCHITECTURE.md` cites in `runner.ts`. No behavior depends on them

### Files to Change

Paths are under `.skilled/skills/system-skilled-bots/`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `runtime/lib/secret-matcher.ts` | Modify | New section with `createSecretRedactor` |
| `runtime/lib/runner.ts` | Modify | `scanRunOutput`, `redactFile` and `scanAnswer` use it. `redactText` goes |
| `runtime/tests/secret-matcher.vitest.ts` | Modify | Unit cases |
| `runtime/tests/secrets.vitest.ts` | Modify | One run with a several-line value |
| `runtime/lib/README.md` | Modify | The `secret-matcher.ts` row |
| `runtime/tests/README.md` | Modify | The `secret-matcher.vitest.ts` row |
| `feature-catalog/vault/secret-vault.md` | Modify | One sentence on several-line values |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A stored value of several lines printed as plain text is replaced by `[redacted: <name>]`. The name of the secret stays in the text |
| REQ-002 | The text is matched as it stands and also in the `unwrapEncodedRuns` view. Wrapped base64 and hex stay redacted as today |
| REQ-003 | When only lines of a several-line value appear, each line of 16 or more characters after trimming is redacted. A line that starts and ends with `-----` and a line of one repeated character are not matched on their own |
| REQ-004 | An LF value is found in CRLF text and a CRLF value in LF text. A value with a trailing line break is found when printed without it |
| REQ-005 | `secret-matcher.ts` exports the one redaction function and still imports nothing. The stream scan, the file scan and the answer scan all use it |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-006 | The cost grows in line with the text length. At most two matcher passes are made over one text |
| REQ-007 | The two README rows and the vault feature page describe the several-line matching |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: After a run whose child prints a several-line stored value, `stdout.log` holds no line of that value and holds `[redacted: <name>]`
- **SC-002**: The typecheck exits 0 and the whole runtime suite has no failure that the baseline did not have
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `unwrapEncodedRuns` and `createSecretMatcher` in `secret-matcher.ts` | The new function is built on them | Leave both unchanged |
| Risk | A several-line credential file has common lines, such as a fixed address in a JSON key file. Line matching redacts them and the run records `secret-in-output`, which withholds delivery | Med | Only lines of 16 or more characters are matched. Armor lines and separator lines are skipped. Accepted, see the open questions |
| Risk | Line forms make the matcher list longer and a change could make the scan slow | Med | One matcher built per scan. A stress case holds the time bound |
| Risk | A redaction change breaks the wrapped base64 case | High | The existing case `encoded: redacts wrapped base64` must stay green |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: A text of about 8 MB with several-line forms is redacted in under 10 seconds in the stress run
- **NFR-P02**: A text with no line break is matched once, as today

### Security
- **NFR-S01**: No message, cause or test name holds a secret value. Only its name
- **NFR-S02**: Test values are invented and are not real keys

### Reliability
- **NFR-R01**: The function reads no file, no environment and no clock
- **NFR-R02**: `redactFile` keeps its temporary file and rename, so a reader never sees half a file
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: no forms or an empty text returns the text unchanged with 0 stretches
- Maximum input: a long value with many lines adds one form per long line. The matcher already falls back to a per-value scan past its state limit
- Failure path: a file that cannot be rewritten is still reported as `(not rewritten)` in the cause detail, as today
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | Two source files, two test files and three docs |
| Risk | 17/25 | Secret handling in every run |
| Research | 4/20 | The cause is measured above |
| **Total** | **29/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Should `findSecretLiteral` also match the text as it stands? It misses a several-line value in a `BOT.md` body or a message for the same reason (`dispatch.ts`, the `view` line). Not part of this phase. The operator has not been asked yet.
- The factory App key: is it stored with its PEM lines or as one line of base64? `bots secret set` takes one line from a pipe (`github-app.ts`, comment above `parsePrivateKey`). This phase covers the first form only.
- Settled by the lead on 2026-12-22: a common long line of a several-line credential file may mark a run `secret-in-output`. The text cannot show whether such a line is secret, so the safe side wins. A line of one repeated character never does.
<!-- /ANCHOR:questions -->

---
