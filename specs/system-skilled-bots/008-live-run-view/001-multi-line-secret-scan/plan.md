---
title: "Implementation Plan: Phase 1: multi-line-secret-scan"
description: "Adds one redaction function to the secret matcher module and makes the end-of-run scan use it. It matches several-line values whole, line by line and with either line end."
trigger_phrases:
  - "multi line secret scan plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: multi-line-secret-scan

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript, loaded through `tsx` |
| **Framework** | None |
| **Storage** | Run folder files |
| **Testing** | Vitest 4.1.12 and `tsc` |

### Overview
`secret-matcher.ts` gets `createSecretRedactor`, built from the code that `redactText` in `runner.ts` holds today. The runner calls it and drops its own copy. Unit cases and one run case prove it.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The measured command in `spec.md` still prints two `MISSED` cells
- [x] The baseline of T001 and T002 is written down

### Definition of Done
- [x] All acceptance criteria met
- [x] `npm run typecheck` exits 0 and `npm test` shows no new failure
- [x] Docs updated (spec, plan and tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Pure shared function.

### Key Components

The function lives in `runtime/lib/secret-matcher.ts`, in a new section 6 after `unwrapEncodedRuns`. No new file is needed. That module already imports nothing, so the runner and the phase 003 worker can both load it and no import rule changes. `tests/import-closure.vitest.ts` only forbids paths that reach `runner.ts`, and `ARCHITECTURE.md` lists this module with no sibling.

```ts
export interface SecretForm { name: string; value: string }
export interface Redaction { text: string; names: string[]; stretches: number }
export function createSecretRedactor(forms: readonly SecretForm[]): (text: string) => Redaction
```

When the function is created:
1. Keep every given form first, in the given order.
2. For a value that holds a line break, add these after all given forms, under the same name:
   - the value with LF line ends and with CRLF line ends
   - both of those with trailing line breaks removed, when 8 or more characters are left
   - each line, trimmed, of 16 or more characters (`SECRET_LINE_MIN_LENGTH`) that does not both start and end with `-----`
   - each of these shapes as a JSON string escapes it, because an event stream prints a line with a quote or a backslash only in that form
3. Drop a repeated value. The first name wins.
4. Build one matcher with `createSecretMatcher` over the values.

On each text:
1. Take `matcher.ranges(text)`.
2. Take `unwrapEncodedRuns(text)`. Only when its `offsets` is not null, take the ranges of the view and map each to the original text as `[offsets[start], offsets[end - 1] + 1]`.
3. Name each range as `redactText` does today, against the string it was found in: the longest form that starts there, else the first name in sort order among the forms inside it, else `secret`.
4. Sort by start, then by longer end. Merge two ranges only when they overlap, not when they touch. The merged range keeps the first name.
5. Replace each range with `[redacted: <name>]`. `stretches` is the number of ranges and `names` has one entry per range.

### Data Flow
`scanForms(known)` in `runner.ts` gives the forms. `scanRunOutput` creates one redactor and uses it for stdout, stderr and each file through `redactFile`. `scanAnswer` creates one for the answer. Phase 003 passes the same forms to its worker as plain data.

### Must Not Change
- `scanForms`, `createSecretMatcher`, `createIndexedMatcher`, `unwrapEncodedRuns`, `encodedSecretForms` and `findSecretLiteral`
- The `secret-in-output` cause, its `detail` text and the withheld delivery
- The link skip and the temporary file rename in `redactFile`
- The exit codes and the record shape
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `redactText` in `runner.ts` | Cleans streams, files and the answer | Replace with the shared function | `rg -n 'redactText' lib` prints nothing |
| `scanRunOutput`, `redactFile`, `scanAnswer` | Callers of it | Update | Run case in `secrets.vitest.ts` |
| `readRunAnswer` in `runner.ts`, used by `runs show` in `bots.cjs` | Checks the answer again through `scanAnswer` | Unchanged call, gets the fix | Typecheck |
| `findSecretLiteral` in `dispatch.ts` | Refuses a text that holds a secret | Unchanged, open question | `secret-matcher.vitest.ts` stays green |
| `redactToken` in `channel.ts` | Hides one channel token in an error | Not a consumer | It takes one token, not the store |
| `feature-catalog/vault/secret-vault.md` | Describes the search | Add one sentence | `rg -n 'several lines'` |

Required inventories:
- Same-class producers: `rg -n 'unwrapEncodedRuns|\[redacted' lib`.
- Consumers of changed symbols: `rg -n 'redactText|scanAnswer|scanRunOutput' lib tests ../../../bin/bots.cjs`.
- Matrix axes: line end (LF, CRLF), print shape (whole, lines apart, wrapped encoding) and surface (stream, file, answer).
- Algorithm invariant: in the redacted text no line of a several-line stored value that is 16 or more characters long and is not an armor line survives, and each replacement carries the secret's name.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup records the baseline, Implementation adds tests, the function, the runner change and the docs, and Verification runs the whole gate.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Whole value, lines apart with armor and short lines, line ends | Vitest, `secret-matcher.vitest.ts` |
| Integration | One run whose child prints a several-line stored value | Vitest, `secrets.vitest.ts` |
| Stress | Time bound on a large text | `stressIt`, `npm run test:stress` |

The wrapped encoding view is already held by the existing case `encoded: redacts wrapped base64`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Installed `runtime/node_modules` and the `tsc` of `system-spec-kit` | Internal | Green | No test or typecheck. No new package is added |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: ordinary output is redacted or a scan that passed before now misses
- **Procedure**: revert the phase's one commit. No stored data or file format changes
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Phase 003 |
<!-- /ANCHOR:phase-deps -->

---
