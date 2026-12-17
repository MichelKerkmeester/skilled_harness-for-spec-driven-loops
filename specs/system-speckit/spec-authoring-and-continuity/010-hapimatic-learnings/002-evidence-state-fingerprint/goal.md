---
title: "Goal: Phase 2: evidence-state-fingerprint"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "evidence state fingerprint goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/002-evidence-state-fingerprint"
    last_updated_at: "2026-12-17T06:18:17Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-evidence-state-fingerprint"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 2: evidence-state-fingerprint

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Bind every evidence row and acceptance row to the repository state it was observed at, and warn when that state has moved.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Each packet declares exactly one watch set of repo-relative paths in its `spec.md`, in one fenced block. A row does not carry its own path list, because two lists per packet is two answers to the same question. |
| D2 | A row records a commit sha in `[VERIFIED_AT:<sha>]`, not a per-file content hash. A commit is already an immutable identity the repository hands out, and it survives a file being deleted, which a stored hash of that file does not. |
| D3 | The rule reports `warn` only for this phase. A stale row never changes a packet's pass or fail verdict, and `validate.sh --strict` keeps printing `RESULT: PASSED`. |
| D4 | The rule reuses the docs-fingerprint digest imported at `continuity-freshness.ts:16` rather than inventing a hash format, and reuses `GIT_NO_FSMONITOR` (`continuity-freshness.ts:38`) on every git call. |
| D5 | The acceptance `Verified-At` column is appended after `Waiver` on the acceptance-criteria template. It is never inserted earlier, because `check-completion.sh:278-292` reads status and waiver by position while `check-ac-closure.sh:108-110` reads them by header. |
| D6 | A runner that re-executes each `Verify:` command is out of scope for this phase and is recorded below as a later opt-in, not dropped. |
<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] The compiled rule exists and answers on a fixture. Verify: `node .skilled/skills/system-spec-kit/runtime/cli/dist/validation/evidence-state-fingerprint.js --folder <fixture>` prints `rule`, `status`, `code` and `message`, and the process exit is 1 for a stale row and 0 for a fresh one.
- [x] The registry resolves the rule to a real file. Verify: `jq -r '.[] | select(.rule_id=="EVIDENCE_STATE_FINGERPRINT") | .script_path' .skilled/skills/system-spec-kit/runtime/cli/lib/validator-registry.json` prints `validation/evidence-state-fingerprint.ts`.
- [x] The twelve-row matrix passes. Verify: `cd .skilled/skills/system-spec-kit && npx vitest run runtime/cli/tests/evidence-state-fingerprint.vitest.ts --config vitest.config.ts` exits 0.
- [x] No packet's verdict moved. Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/002-evidence-state-fingerprint --strict --quiet` prints `RESULT: PASSED`.
- [x] The three templates carry the convention. Verify: `rg -c 'ANCHOR:watch-set' .skilled/skills/system-spec-kit/templates/core/spec.md.tmpl` prints 2, `rg -c 'VERIFIED_AT' .skilled/skills/system-spec-kit/templates/core/tasks.md.tmpl` prints at least 1 and `rg -c 'Verified-At' .skilled/skills/system-spec-kit/templates/addons/acceptance-criteria.md.tmpl` prints at least 1.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Planning: spec.md, plan.md, tasks.md, acceptance-criteria.md, goal.md | Done | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/002-evidence-state-fingerprint --strict` printed `RESULT: PASSED` |
| Stale-row baseline recorded | Done | `rg -c 'Amended' 006-.../tasks.md` printed 7, `rg -c '4b271f747ef'` printed 2 |
| Completion checker read as token-only | Done | `check-completion.sh`: `count_checklist_items` at 124, `line_has_evidence_marker` at 235, `count_acceptance_rows` at 278; `rg -c 'git '` exits 1 |
| Rule, registry entry, templates, tests | Done | The rule shipped in `de94eedbd52`, and the marker fix in `27a882874a0`. The tests passed 18 of 18, and strict validate printed `RESULT: PASSED`. |
| Review | Done | DeepSeek Flash through Mistral Vibe print mode, `export.json` `exit_code` 0, `outcome` finished. It reported 1 P1 and 3 P2; all four are fixed before the commit |
| Build session save | Done | rule de94eedbd52 + fix 27a882874a0; 18/18 tests; strict PASSED; packet reads fresh over 60 rows |
| Digest hint trim | Done | 491055c7d4d; 18/18 tests; fresh packet prints 1 summary line, --digests lists 60 |

### Deviations and findings

| Item | Note |
|------|------|
| Hapimatic as inspiration | Hapimatic binds approvals to per-file `git hash-object` values and invalidates an approval when a file changes. It was recorded from the dispatch brief and not fetched. D2 departs from it on purpose: a commit sha is the cheaper identity and survives deletion. |
| The acceptance table has two readers with two parse rules | Found while reading the consumers. `check-completion.sh:286-287` reads `$6` and `$7` by position, `check-ac-closure.sh:108-110` reads the same cells by header name. This is why D5 freezes the column as an append. |
| A registered rule with no compiled file is dropped, not failed | `resolveRegistryRuleScript` returns `null` for a missing `cli/dist/validation/*.js` (`orchestrator.ts:280-286`) and `runRegistryShellRules` contributes nothing for it (`orchestrator.ts:443-444`). So forgetting the build step looks like a clean run. T010 exists for this reason. |
| A non-zero exit carrying `status pass` becomes an error | `runRegistryNodeRule` (`orchestrator.ts:374-382`). The rule must print `warn` with exit 1 or `pass` with exit 0, never `pass` with a non-zero exit. |
| Replan 2026-12-17: the row digest | `/speckit:implement` Step 1 stopped on an open choice: D4's digest reuse had no mechanism, since the only stored digest (`implementation-summary.md`'s `session_dedup.fingerprint`) covers one file and no row. The operator chose "Back to /speckit:plan". The replan adds REQ-007: an optional `[VERIFIED_AT:<sha>:<digest12>]` field built from `buildContinuityFingerprint` over the row text, with the per-row order and packet precedence written in `plan.md` section 3. D4 holds unchanged. |
| Deviation: no @context explorers | `/speckit:plan` Step 5 dispatches four @context agents. The operator memory bars Agent-tool workers unless asked, so the exploration ran inline by reading `continuity-freshness.ts`, `orchestrator.ts:270-470` and the registry entry. |
| Deviation: review through cli-mistral-vibe, not @review | `/speckit:implement` Step 7 dispatches the review agent. The operator memory bars Agent-tool workers, so the review ran as a Vibe print-mode dispatch with `.vibe/agents/review.toml` inlined, reading scratch copies of the changed files. |
| Review findings and fixes | The review read a copy taken before the hardening pass. P1: a `:foo` watch-set entry made `rev-list` throw, which the caller would record as an error. It was already closed by `--literal-pathspecs` and a guarded `rev-list` that reports `unknown_commit`. P2s: a backticked or never-recorded path read `fresh` forever, `.` was dropped as outside the repository, and an unreadable packet file crashed the CLI. Backticks are now stripped, a never-recorded path gets a `path_not_in_history` detail, the root counts as inside, and an unreadable file is read as absent. |
| Two verify lines counted lines, not names | T003's grep prints 8 lines, not 5, because two of the names repeat. CHK-013's `isMainModule` count is 2 (import and guard), not 1, the same as the sibling rule. The behaviour each one checks holds. Only the expected count in the wording was wrong. |
| Rows pin to the build commit | A commit cannot name itself, so the code landed first. Every row records `27a882874a0`, the last code commit, and the doc commit follows it. |
| Found by running the rule on this packet | T006 and CHK-FIX-007 quote `[VERIFIED_AT:<sha>]` in their own text. The rule took the first marker on a line, as plan.md first said, so it read the quote as malformed. The marker is appended, so `27a882874a0` reads the last token, and plan.md section 3 now says so. |
| Later opt-in, deliberately not built here: a Verify re-runner | A runner that re-executes each `Verify:` clause would prove a row against live state instead of a commit. It is not feasible from today's rows: the ones in `006-sandbox-and-barter-rollout/tasks.md:28` use eight shell variables (`$R`, `$E`, `$V`, `$B`, `$M`, `$O`, `$A`, `$SUM`), several expectations are prose rather than output ("exits 1 with no output"), and several paths point into a second repository under `barter/ai-speckit`. Recorded here so a later phase can pick it up once the task-line contract names one command per row. |
<!-- /ANCHOR:log -->
