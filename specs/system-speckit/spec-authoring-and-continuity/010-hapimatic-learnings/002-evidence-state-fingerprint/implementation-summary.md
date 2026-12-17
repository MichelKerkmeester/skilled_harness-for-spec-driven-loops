---
title: "Implementation Summary"
description: "A completed task or Met acceptance row now records the commit it was verified at, and EVIDENCE_STATE_FINGERPRINT warns when a watched path moved past that commit or the row text changed."
trigger_phrases:
  - "evidence state fingerprint implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/002-evidence-state-fingerprint"
    last_updated_at: "2026-12-17T08:41:40Z"
    last_updated_by: "generate-context"
    recent_action: "Built evidence state fingerprint rule and closed every task and AC row"
    next_safe_action: "Commit the packet docs and push to origin/main after the operator approves the push"
    packet_purpose: "Purpose: Make a green row carry the commit it was green at, and have one validator rule say so when a watched file moved past that commit."
    blockers: []
    key_files:
      - ".skilled/skills/system-spec-kit/runtime/cli/validation/evidence-state-fingerprint.ts"
      - ".skilled/skills/system-spec-kit/runtime/cli/tests/evidence-state-fingerprint.vitest.ts"
      - ".skilled/skills/system-spec-kit/runtime/cli/lib/validator-registry.json"
      - "tasks.md"
      - "acceptance-criteria.md"
    session_dedup:
      fingerprint: "sha256:d50a394c19ee68eea7ebc4936e8bd0302f87c47fe88473cea9cd5440bca75ad0"
      session_id: "scaffold-002-evidence-state-fingerprint"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "3f06532c-4784-4512-ad46-660a01c7cd5e"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-17T08:41:40Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata
<!-- FILL: Fill the folder name, the completion date and the level. Use the real date. GOOD: `004-rotate-logs-keep`. Completed 2026-10-24. Level 1. WEAK: Folder: TBD. -->

| Field | Value |
|-------|-------|
| **Spec Folder** | 002-evidence-state-fingerprint |
| **Completed** | 2026-12-17 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A green task row can now say which commit it was green at, and the validator tells you when that stopped being true. If a packet declares a Watch Set in `spec.md`, a `[x]` task or a `Met` acceptance row that records `[VERIFIED_AT:<sha>]` is compared against git, and the new `EVIDENCE_STATE_FINGERPRINT` rule warns once any watched path has a commit after that sha.

### Phase 2: evidence-state-fingerprint

You declare one Watch Set per packet, a fenced list of repo-relative paths. You pin each completed row to a commit. When you also copy the 12-character digest the rule hands out, an edit to the row's own text is caught too, even with the commit unchanged. The rule only ever warns, so no packet's pass or fail verdict moves. A packet with no Watch Set costs nothing: the rule returns before it runs a single git command.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-spec-kit/runtime/cli/validation/evidence-state-fingerprint.ts` | Created | The rule: reads the Watch Set and the row markers, asks git, prints the bridge lines |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/evidence-state-fingerprint.vitest.ts` | Created | The twelve-row matrix and six named cases on temp git repositories |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/validator-registry.json` | Modified | Registers the rule after `CONTINUITY_FRESHNESS`, strict-only, ceiling `error` |
| `.skilled/skills/system-spec-kit/templates/core/spec.md.tmpl` | Modified | Adds the `watch-set` anchor block after the scope section |
| `.skilled/skills/system-spec-kit/templates/core/tasks.md.tmpl` | Modified | The task-format line names the `[VERIFIED_AT:<sha>]` marker and its optional digest |
| `.skilled/skills/system-spec-kit/templates/addons/acceptance-criteria.md.tmpl` | Modified | Appends the `Verified-At` column after `Waiver` |
| `.skilled/skills/system-spec-kit/runtime/cli/validation/README.md` | Modified | Lists the rule in the tree and the key-files table |
| `.skilled/skills/system-spec-kit/README.md` | Modified | The registry count moves from 44 to 45 in both places |
| `.skilled/skills/system-spec-kit/references/workflows/spec-authoring-card.md` | Modified | Section 7 names the marker |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The build followed `plan.md` section 3 in order: templates, then the rule, then the registry entry and `npm run build`, then the tests. The compiled rule then ran on a scratch git fixture outside the checkout for the stale, fresh, digest-mismatch, zero-digest and opt-out cases. A DeepSeek Flash review through Mistral Vibe print mode read copies of the changed files, and `validate.sh --strict` ran on this packet last.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Opt-out flag, not opt-in | The rule only warns and returns before any git call on a packet with no Watch Set, so leaving it on costs nothing. Only `0`, `false`, `no` and `off` disable it, so a mistyped value leaves it running. |
| `--strict` is accepted and ignored | The orchestrator passes it to every registry rule. A warn that exited differently with and without it would give one packet two exit codes. |
| Literal pathspecs on every `rev-list` | A Watch Set entry such as `:(exclude)x` would otherwise be read as git pathspec magic and change what is compared. |
| An unwalkable history reports `unknown_commit` | A shallow clone cut above the recorded commit makes `rev-list` fail. Reporting fresh there would be a false pass, and throwing would surface as an orchestrator error. |
| Acceptance cells split on unescaped pipes only | Verification cells in this repository carry `\|` inside jq filters, and a plain split shifted which cell was read as Status. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `npx vitest run runtime/cli/tests/evidence-state-fingerprint.vitest.ts --config vitest.config.ts` | PASS, 18 of 18. Reverting the unescaped-pipe split fails exactly the acceptance-row case, so it discriminates. |
| Compiled rule on a scratch fixture | Stale: `warn`/`stale`, exit 1. Fresh: `pass`/`fresh`, exit 0. Edited row under a stored digest: `warn`/`stale` with a `digest stored=... current=...` detail. Zero digest: `pass`/`zero_fingerprint`, exit 0. |
| Hostile flag values | `SPECKIT_EVIDENCE_STATE_FINGERPRINT=0` gives `not_opted_in`. `banana` leaves the rule on and the fixture still reports `stale`. |
| `check-completion.sh --json` with and without the `Verified-At` column | Both report `total` 10, `unmet` 7 with three rows set to Met |
| `validator-registry-doc-count.vitest.ts` and `validate-runs-every-registry-rule.vitest.ts` | PASS |
| `check-example-drift.sh` and `check-card-sync.sh` | Both exit 0 |
| Vibe review (DeepSeek Flash, print mode) | `exit_code` 0, `outcome` finished. It found 1 P1 and 3 P2; all four are fixed and re-tested. The compiled rule now handles `:foo` and a directory in place of `tasks.md` without crashing. |
| `validate.sh <packet> --strict` | `RESULT: PASSED`. With one row pinned to the pre-build base, the rule line read `!` (stale) and the run still passed. |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A row can only be pinned to a commit that already exists.** The commit that adds a row's marker cannot name itself, so a packet's rows point at the build commit and the doc commit lands after it. Pin to the build commit and re-run the rule after the doc commit to confirm the rows read `fresh`.
2. **Warn only.** `SPECKIT_EVIDENCE_STATE_FINGERPRINT_ENFORCE` is named in the registry but nothing reads it yet. A stale row never fails a packet in this phase.
3. **No Verify re-runner.** The rule proves a row against a commit, not against a fresh run of its `Verify:` clause. `goal.md` section 4 records why that is deferred.
<!-- /ANCHOR:limitations -->

---


