# Are stored secrets under 8 characters stopped before the screen

Follow-up to research.md section 12 open question 3 (research.md:218).
All values in this report are invented. No real secret was read.

## 1. The answer

No. A stored secret shorter than 8 characters is not stopped anywhere on its way to the screen. Every check in the runtime skips such values by design, at the same constant. The vault accepts them at write time, so a short secret can be stored and then printed by a bot without any redaction.

## 2. Evidence

### The vault accepts short secrets at write time [confirmed]

- `lib/secrets.ts:873-878`: `setSecret` refuses only an empty value and a value over 16,384 code points. There is no minimum length. A one-character value can be stored.

### The step stream matcher skips short secrets [confirmed]

- `lib/run-steps.ts:67-68`: `SECRET_MIN_LENGTH = 8`, commented "The shortest stored value that is looked for. A shorter one is ordinary text too often."
- `lib/run-steps.ts:171-177`: `secretForms()` filters both the raw value and every printed form with `.filter((secret) => secret.length >= SECRET_MIN_LENGTH)` and `.filter((form) => form.length >= SECRET_MIN_LENGTH)`.
- `lib/run-steps.ts:919`: the stream builds its forms with `[...known].flatMap(([name, value]) => secretForms(name, value))`, so short values never enter the redactor.
- `lib/run-steps.ts:1222`: `addSecret()` (mid-run secrets) calls the same `secretForms()`, so the same filter applies.

### Path: live text (growing say and thinking pieces) [confirmed]

- Route: executor stdout to stdout.log to recorder worker (`lib/run-steps-recorder.ts:404`) to `createStepStream` to `grow()` to `flushText()` to events.jsonl to the TUI.
- Check: `lib/run-steps.ts:1151` builds the hold-back rule with `createHoldBack(redact.values)`. `redact.values` comes from the filtered forms, so short secrets are neither matched nor held back. `lib/hold-back.ts:117-118` confirms the rule is built only from the values it is given.
- Then `hide()` (`lib/run-steps.ts:992-997`) redacts with the same filtered forms. A short secret passes through unchanged.

### Path: finished text (say and thinking final) [confirmed]

- Route: same stream, `emit()` to `build()` to `toText()`/`toBody()` to `hide()` to events.jsonl.
- Check: the same `hide()` at `lib/run-steps.ts:992-997`. Same filtered forms. Short secrets pass through.

### Path: step output (tool output, live and finished) [confirmed]

- Live route: `flushOutput()` at `lib/run-steps.ts:1139-1143` uses the same `createHoldBack(redact.values)` rule and then `hide()`.
- Finished route: `build()` sends `output` through `toBody()` to `toText()` to `hide()`.
- Check: same filtered forms on both routes. Short secrets pass through.

### Path: patches (file diffs) [confirmed]

- Route: `build()` calls `toFile()` which sends `patch` through `toBody()` to `toText()` to `hide()`.
- Codex edits also get `addPatches` (`lib/run-steps-recorder.ts:404`) which calls `fileDiff` with `hideSecrets`, itself built on the same filtered forms (`lib/run-steps.ts:1000`).
- Check: same filtered forms. Short secrets in a patch pass through.

### Path: questions (needs-you items) [confirmed]

- Route: executor answer to `scanRunOutput` (`lib/runner.ts:3157`) to `runAnswerText` to `scanAnswer` (`lib/runner.ts:3205`) to `parseDecisionMarker` (`lib/runner.ts:3221`) to needs-you item to the TUI.
- Check: `scanRunOutput` (`lib/runner.ts:1243-1246`) and `scanAnswer` (`lib/runner.ts:1308-1312`) both build forms with `scanForms` (`lib/runner.ts:1173-1183`), which skips values under `MIN_SECRET_LENGTH` at lines 1177 and 1182. The question text comes from the redacted answer, so a short secret inside a question is not redacted.
- `lib/question-facts.ts:155-162`: `secretCleaner` also skips values under `MIN_SECRET_LENGTH` at line 159.

### Path: errors (notes and run failure text) [confirmed]

- Step-level notes (type `note`, level error or warn) go through `build()` to `toLine()`/`toBody()` to `hide()`. Same filtered forms.
- Run-level error detail: `commandInvalidDetail` (`lib/runner.ts:1393-1396`) uses `scanAnswer`, same filtered forms.
- `readRunAnswer` (`lib/runner.ts:1411-1425`) reads stdout.log (already rewritten by the post-run scan) and re-checks with `scanAnswer`. Same filtered forms.

### Path: prompt-side and delivery checks (findSecretLiteral) [confirmed]

- `lib/dispatch.ts:115-117`: `MIN_SECRET_LENGTH = 8`, commented "Values shorter than this are too common to be a secret and would refuse ordinary text."
- `lib/dispatch.ts:568-573`: `findSecretLiteral` skips values under 8 at line 572.
- Callers that all inherit the skip: incoming chat messages (`lib/conversation.ts:742-744`), answers (`lib/answer.ts:717-720`), channel delivery (`lib/delivery.ts:516-519`), memory proposals (`lib/runner.ts:3471`), skill proposals (`lib/skill-proposal.ts:311`).
- These check text going into a prompt or out as a delivery. They do not add a screen-side check for executor output.

### The TUI does no matching of its own [confirmed]

- `bots-tui/src/text/shown.rs:231-234` defines `REDACTED = "[redacted: "` and `shown.rs:298-304` replaces such marks with `<secret hidden>` for display. The TUI only renders marks the runtime already placed. It holds no list of stored values and runs no matcher.
- The TUI is a pure client: it spawns the `bots` CLI as a child process and parses stdout (`bots-tui/src/cli/read.rs:63-100`). All filtering happens in the TypeScript runtime.

### Key-shape patterns are the only pattern-based net [confirmed]

- `lib/run-steps.ts:90-98`: `KEY_SHAPES` catches key-shaped text by pattern (GitHub tokens, AWS keys, Slack tokens, private key blocks). `hideKeyShapes` applies them inside `hide()` at line 997.
- These patterns demand minimum lengths (20 or more characters for most). A short stored secret that does not match any pattern shape is not caught by them. A short secret that happens to sit inside a longer pattern-shaped string would be caught by the pattern, not by its stored value.

### Encoded forms have their own higher floors [confirmed]

- `lib/secret-matcher.ts:252`: `ENCODED_FORM_MIN_BYTES = 12`. Hex and base64 forms are only built for values of at least 12 bytes.
- `lib/secret-matcher.ts:387`: `SECRET_LINE_MIN_LENGTH = 16`. Single lines of a multi-line value are only matched at 16 or more characters.
- `lib/secret-matcher.ts:393`: `TRIMMED_VALUE_MIN_LENGTH = 8`.

## 3. What follows for the build phases (research.md section 10)

- Phase 2 (One transcript) renders step text from events.jsonl. A short secret in any step text shows as-is. No phase adds a check.
- Phase 5 (Questions and approvals) and phase 6 (The full questionnaire) render question text that comes from the redacted answer. A short secret in a question shows as-is.
- Every phase relies on the runtime's redaction for secret safety. The runtime skips short secrets everywhere. The build phases inherit this limit unchanged.
- Decision D3 says stored secrets stay hidden. For values under 8 characters this does not hold today. This is an existing limit of the runtime, not something the design phases introduce. Closing it needs a runtime change, which phase 002 of the goal forbids (D2: the shipped app does not change in this phase). [inferred]

## 4. UNKNOWN

- Whether a specific short secret is caught by a KEY_SHAPES pattern depends on its shape. A value like `AKIA1234567890ABCDEF` (20 chars) matches a pattern. A value like `hunter2` (7 chars) matches nothing. [inferred] What would settle it: run the invented value through `hideKeyShapes` in a test.
- Whether any tool outside this runtime reads stdout.log in the window between the child writing it and the post-run scan rewriting it (`lib/runner.ts:1211-1230` redactFile rewrites in place). No such reader was found in this repository. What would settle it: a search for readers of stdout.log outside lib/runner.ts and lib/run-steps-recorder.ts.
- Whether the operator considers short secrets in scope for D3. The code comment at `lib/dispatch.ts:116` states the reason for the floor (short values match ordinary text too often). Whether that trade-off is acceptable is a decision for the operator, not something code can answer.
