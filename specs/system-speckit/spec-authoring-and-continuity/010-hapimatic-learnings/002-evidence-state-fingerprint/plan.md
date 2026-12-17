---
title: "Implementation Plan: Phase 2: evidence-state-fingerprint"
description: "Add a watch-set declaration and a per-row verified_at commit, then one warn-only validator rule that compares the two through git and reports stale rows."
trigger_phrases:
  - "evidence state fingerprint plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: evidence-state-fingerprint

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript for the rule, bash for the validator front end, Markdown for the three templates |
| **Framework** | None; the rule is a standalone Node ESM module spawned by the validation orchestrator |
| **Storage** | None; the rule reads the packet's Markdown and the repository's git history |
| **Testing** | vitest, the runner the sibling rule uses via `npx vitest run <file> --config vitest.config.ts` |

### Overview
A packet declares one watch set in `spec.md` and each evidence or acceptance row records the commit it was verified at. One new rule, modelled on `continuity-freshness.ts`, compares the two with `git rev-list --count` and reports `warn` with code `stale`.

The rule reuses three things rather than inventing them: the digest from `buildContinuityFingerprint` (`continuity-freshness.ts:16`, defined at `spec-doc-structure.ts:668`), the flag pair `isOptedIn`/`isEnforceMode` (`continuity-freshness.ts:135-140`) and the `GIT_NO_FSMONITOR` pin (`continuity-freshness.ts:38`).

It is proven by running the compiled rule against one fixture packet three times: a stale row, a fresh row and a row with no marker.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [ ] The compiled rule exists and answers with its four bridge lines. Verify: `node .skilled/skills/system-spec-kit/runtime/cli/dist/validation/evidence-state-fingerprint.js --folder <fixture>` prints `rule`, `status`, `code` and `message` lines.
- [ ] The rule reports `warn` on a stale row and `pass` on a fresh one. Verify: `npx vitest run runtime/cli/tests/evidence-state-fingerprint.vitest.ts --config vitest.config.ts` exits 0.
- [ ] No packet's verdict moves. Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <packet> --strict --quiet` prints `RESULT: PASSED`.
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Standalone registry rule. One file owns the whole decision and the orchestrator only relays its bridge output.

### Key Components
- **`validation/evidence-state-fingerprint.ts`**: the rule. Reads the watch set, reads each row's `verified_at`, asks git whether any watched path moved, and prints `rule / status / code / message / detail` lines.
- **`validator-registry.json`**: the entry that gives the rule its id, its severity ceiling and its flags. The orchestrator reads it to decide whether to run the rule at all (`shouldRunRegistryShellRule`, `orchestrator.ts:455-459`).
- **`templates/core/spec.md.tmpl`, `templates/core/tasks.md.tmpl`, `templates/addons/acceptance-criteria.md.tmpl`**: the three files that produce the rows the rule reads, so the convention ships to new packets rather than living in a reference nobody copies.

### Data Flow
`spec.md` Watch Set block supplies the path list. `tasks.md` rows and `acceptance-criteria.md` rows supply a `verified_at` commit each. The rule shells out to `git rev-list --count <sha>..HEAD -- <path>`, one call per watched path, and maps any non-zero count to `warn` with code `stale`. The result reaches `validate.sh` as four tab-separated lines which `parseShellRuleOutput` (`orchestrator.ts:300-318`) turns into one validation entry.

### Why the ceiling stays at `error`
`mapShellRuleStatus` passes `warn` through unchanged and only clamps `fail` down to a lower severity (`orchestrator.ts:329-333`). So registering the rule with `severity: "error"` does not make it blocking while it reports `warn`, and a later enforce flag can escalate to `fail` without a second registry edit. Setting the ceiling to `warn` instead would silently cap that escalation, which is the trap the `CONTINUITY_FRESHNESS` entry already documents at `validator-registry.json:410-417`.

### Which rows the rule reads
- A `tasks.md` line that starts with `- [x]` (any indent). Its marker is the last `[VERIFIED_AT:...]` token on the line, because the marker is appended and an earlier token is the row quoting the convention.
- An `acceptance-criteria.md` table row under the `| AC-ID |` header whose `Status` cell reads `Met`. Its marker is the `Verified-At` cell, located by header name. A cell of `-` or empty is no marker.
- A marker value is `<sha>` or `<sha>:<digest12>`. The sha is 7 to 40 hex characters, and the digest is exactly 12. Any other value is malformed and counts as `missing_verified_at` for that row, with the raw value in a detail line.

### How the row digest reuses the docs fingerprint
The digest is `buildContinuityFingerprint(rowText)` with the `sha256:` prefix dropped and cut to its first 12 hex characters. For a task line, `rowText` is the line with its marker token removed and runs of spaces collapsed to one. For an acceptance row, it is the cells before `Verified-At`, trimmed and joined with ` | `. Removing the marker first is what lets a row record its own digest.

The rule never writes. A row with no marker gets its own detail line carrying `expected_digest=<digest12>`. Fresh rows whose marker has no digest are only hints, so by default they collapse to one summary detail line, and `--digests` lists `<row-id> expected_digest=<digest12>` for each of them so the author can append it. This is the reason the field can be optional: a commit-only marker keeps its REQ-002 meaning, and the digest is an upgrade the rule itself hands out.

The digest is not `implementation-summary.md`'s `session_dedup.fingerprint`. That stored value covers one file and no task or acceptance row, so comparing it would repeat `CONTINUITY_FRESHNESS`'s `content_stale` check and catch no row edit.

### Per-row outcome, in the order the rule decides it
1. No marker, or a malformed one: `missing_verified_at`.
2. Digest `000000000000`: `zero_fingerprint`. The row is skipped, not compared.
3. Sha that `git cat-file -e <sha>^{commit}` cannot resolve: `unknown_commit`.
4. Digest present and different from the recomputed one: `stale`.
5. Any watched path with `git rev-list --count <sha>..HEAD -- <path>` above zero: `stale`.
6. Otherwise: `fresh`.

### Packet-level code precedence
Guards run first and return at once, before any row is read: `not_opted_in`, then `missing_watch_set` (no git call), then `malformed_watch_set` (an opened fence never closed, or a block with no path), then `not_a_git_repo`.

A watch-set path that is absolute or resolves outside the repository root is dropped from the comparison and reported in a detail line. When every path is dropped, the packet code is `path_outside_repo` and no row is compared.

Then the packet code is the highest-ranked row outcome: `stale` (warn), `unknown_commit`, `zero_fingerprint`, `missing_verified_at`, `fresh`. A packet with no `[x]` task and no `Met` acceptance row reports `missing_verified_at`, because nothing was verified, never `fresh`. Every row outcome other than `fresh` also gets a detail line naming the row.

### Flags
- `SPECKIT_EVIDENCE_STATE_FINGERPRINT` turns the rule off when set to `0`, `false`, `no` or `off`. Any other value, unset included, leaves it on, so a malformed value cannot disable it by accident. Off reports `pass` with code `not_opted_in`. The rule is opt-out, unlike `CONTINUITY_FRESHNESS`, because it is warn-only and costs nothing on a packet with no watch set.
- `SPECKIT_EVIDENCE_STATE_FINGERPRINT_ENFORCE` is reserved for the later phase that escalates `stale` to `fail`. This phase does not read it, which keeps D3 true, and the registry description names it so the later phase needs no second registry edit.

### Exit codes
`pass` exits 0. `warn` exits 1, with or without `--strict`. The rule never prints `fail` in this phase.

### The one way the rule could masquerade as a failure
`runRegistryNodeRule` turns a non-zero exit carrying `status pass` into an error (`orchestrator.ts:374-382`). The rule must therefore print `status	warn` and exit 1, or print `status	pass` and exit 0. It must never print `pass` and exit non-zero.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This change touches a shared policy surface (the validator registry), a schema boundary (the acceptance table's column contract) and an env-precedence pair (two `SPECKIT_*` flags), so the inventory is filled.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `validator-registry.json` | Owns the rule list, severity ceiling and flags for every validator | update, one new entry after `CONTINUITY_FRESHNESS` at line 410 | `jq -r '.[] \| select(.rule_id=="EVIDENCE_STATE_FINGERPRINT") \| .script_path'` prints `validation/evidence-state-fingerprint.ts` |
| `lib/validation/orchestrator.ts` | Resolves `validation/*.ts` to `cli/dist/validation/*.js` and maps bridge status | not a consumer of the change; its resolution rule (`:280-286`) and status map (`:329-333`) already cover the new rule | `rg -n 'validation\\\\/\[\^\/\]\+\\\\.ts' orchestrator.ts` prints the resolution regex |
| `cli/spec/check-completion.sh` | Reads acceptance status from column 6 and waiver from column 7 by position | unchanged; the new column is appended after `Waiver` so positions 6 and 7 keep their meaning | `rg -c 'awk -F' .skilled/skills/system-spec-kit/runtime/cli/spec/check-completion.sh` still finds the positional reads at lines 286-287 |
| `cli/rules/check-ac-closure.sh` | Reads the same table by header name | unchanged; a header-located reader absorbs an appended column | the comment at `check-ac-closure.sh:108-110` states the header-located contract |
| `templates/core/spec.md.tmpl` | Produces every packet's `spec.md` | update: add the Watch Set block | `rg -c 'ANCHOR:watch-set'` prints 2 |
| `templates/core/tasks.md.tmpl` | Produces every packet's task lines | update: add `[VERIFIED_AT:<sha>]` to the format line | `rg -n 'VERIFIED_AT'` prints one line |
| `templates/addons/acceptance-criteria.md.tmpl` | Produces every packet's criteria table | update: append the `Verified-At` column | the `AC-ID` header row ends with `Verified-At` |
| `continuity-freshness.ts` | The model rule: fingerprint import, flag pair, git pin | not a consumer; read only | `rg -n 'buildContinuityFingerprint\|GIT_NO_FSMONITOR\|isEnforceMode'` prints the three anchors |

Required inventories:
- Same-class producers: `rg -n 'SPECKIT_[A-Z_]+_ENFORCE' .skilled/skills/system-spec-kit/runtime/cli/validation .skilled/skills/system-spec-kit/runtime/cli/rules` to list every flag pair that already follows the opt-in/enforce shape.
- Consumers of the changed contract: `rg -n 'awk -F' .skilled/skills/system-spec-kit/runtime/cli/spec/check-completion.sh .skilled/skills/system-spec-kit/runtime/cli/rules/check-ac-closure.sh` to prove which reader is positional and which is header-located.
- Matrix axes: row state (no marker, unknown sha, stale sha, fresh sha) crossed with declaration state (watch set absent, present, naming an outside path) gives twelve rows; every one is required before completion is claimed. Six named cases sit outside the matrix: digest match, digest mismatch, zero digest, `not_opted_in`, `not_a_git_repo` and `malformed_watch_set`.
- Algorithm invariant: a row is `fresh` only when every watched path answers zero commits since its `verified_at`. Any non-zero count is `stale`, and any unresolvable input is a `pass` with its own code, never a silent `fresh`.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the stale rows in `006-sandbox-and-barter-rollout/tasks.md` and the model rule `continuity-freshness.ts`, and confirms `check-completion.sh` holds no git reference. Implementation writes `validation/evidence-state-fingerprint.ts`, registers it in `validator-registry.json`, appends the marker to the three templates and builds `cli/dist/validation/evidence-state-fingerprint.js`. Verification runs the rule against a stale row, a fresh row and an unrecorded row, then runs `validate.sh --strict` to prove no verdict moved.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `validateEvidenceStateFingerprint` over fixture Markdown plus a fixture git history: the twelve-row matrix, then digest match, digest mismatch, zero digest, opted out, non-repository folder and malformed watch set | `npx vitest run runtime/cli/tests/evidence-state-fingerprint.vitest.ts --config vitest.config.ts` |
| Integration | Registry dispatch: the orchestrator resolves the `.ts` name to the compiled `.js` and reports one entry for `EVIDENCE_STATE_FINGERPRINT` | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <packet> --strict` prints the rule line |
| Manual | None: every criterion is an exit code or a printed bridge line, so no manual pass is required | N/A |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `git` on `PATH` | External | Green | The rule reports `pass` with code `not_a_git_repo` and compares nothing |
| The skill's `npm run build` (`tsc --build` plus `finalize-dist.mjs`) | Internal | Green | A registered rule with no compiled file resolves to `null` and is dropped, so the rule silently never runs |
| `js-yaml`, already imported by `continuity-freshness.ts:13` | Internal | Green | The rule cannot read frontmatter; the marker itself is row-level, not frontmatter, so this only affects the reuse of the digest entry point |
| `vitest` at the skill root | Internal | Green | The unit rows fall back to running the compiled rule directly on a fixture folder |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a packet that was passing `validate.sh --strict` starts reporting an `error` rather than a `warn`, or the acceptance table's status column stops closing where it did.
- **Procedure**: revert the one commit. It carries one new rule file, its compiled output, one registry entry and three template edits, and nothing else reads any of them, so the revert restores the previous verdict for every packet. Setting `SPECKIT_EVIDENCE_STATE_FINGERPRINT=0` disables the rule without a revert if a single packet needs the old behaviour.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Nothing; it only reads existing files | Implementation, because the registry entry shape and the resolution rule decide what Implementation writes |
| Implementation | Setup | Verification, because there is nothing to run until the compiled rule exists |
| Verification | Implementation | Close, because every acceptance row cites a run that only this phase produces |
<!-- /ANCHOR:phase-deps -->

---
