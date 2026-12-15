---
title: "Tasks: Add natural-language change-setting triggers for /doctor:env"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "doctor env change setting routing tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Add natural-language change-setting triggers for /doctor:env

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

**Variables**: `ROUTES` is `.skilled/commands/doctor/_routes.yaml`. `ADV` is `.skilled/skills/system-skilled-advisor/runtime`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the current `/doctor:env` trigger phrases and run the change-setting prompts through the advisor CLI (`scratch/baseline-routing.txt`). Verify: recorded output shows `change a setting` and `change my setting` return no recommendations and `change session handover threshold` returns system-spec-kit, not `command-doctor-env`. Evidence: `scratch/baseline-routing.txt` records those exact outputs.
- [x] T002 Confirm the route manifest passes its baseline validator (`ROUTES`). Verify: `bash .skilled/commands/doctor/scripts/route-validate.sh` prints `OK: route-validate`. Evidence: baseline printed `OK: route-validate — 32 routes validated, 11 warnings`.
- [x] T003 Confirm the doctor phrase reach probe passes its baseline (`ROUTES`). Verify: `node .skilled/commands/doctor/scripts/doctor-phrase-reach.cjs` prints `STATUS=OK`. Evidence: baseline printed `STATUS=OK phrases=272 bridges=36`.
- [x] T004 Locate the generated bridge and routing prompt consumers (`ADV/scripts/command-bridges/`, `ADV/scripts/routing-accuracy/`). Verify: `rg -n 'command-doctor-env|doctor-prompts' $ADV/scripts/command-bridges $ADV/scripts/routing-accuracy` lists the generated bridge and prompt files. Evidence: matches in `command-bridges.generated.json`, `scoring-compatibility.json` and `routing-accuracy/doctor-prompts.jsonl`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T005 Add three-or-more-word change-setting trigger phrases to the `/doctor:env` entry (`ROUTES`). Verify: `bash .skilled/commands/doctor/scripts/route-validate.sh` prints `OK: route-validate`. Evidence: exit 0 with `32 routes validated`; eight change-setting phrases are trigger and lead phrases.
- [x] T006 Regenerate the advisor command bridges from the route manifest (`ADV/scripts/command-bridges/command-bridges.generated.json` and derived scorer rows). Verify: `node .skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/derive-command-bridges.cjs --check` exits 0. Evidence: `status: fresh`, exit 0; regenerated `projection.ts`, `skill_advisor.py` and `command-bridges.generated.json`.
- [x] T007 Check every admitted doctor phrase reaches its bridge (`ADV/scripts/command-bridges/`). Verify: `node .skilled/commands/doctor/scripts/doctor-phrase-reach.cjs` prints `STATUS=OK`. Evidence: `STATUS=OK phrases=280 bridges=36`, exit 0; every new phrase `PASS command-doctor-env top`.
- [x] T008 Add the change-setting prompts and expected `/doctor:env list` route to the doctor routing prompt set (`ADV/scripts/routing-accuracy/doctor-prompts.jsonl`). Verify: the routing accuracy test command exits 0 with no lost pinned rows. Evidence: `npx vitest run tests/doctor-routing-slice.vitest.ts` passed 2/2 tests with the eight `B-env-change` rows.
- [x] T009 Update the repo user wording that names `/doctor:env` as the place to ask for a setting change (`README.md`, `.skilled/skills/system-skilled-doctor/README.md`, `.skilled/commands/doctor/env.md`). Verify: `rg -n 'change a setting|/doctor:env <VARIABLE>' README.md .skilled/skills/system-skilled-doctor/README.md .skilled/commands/doctor/env.md` finds the wording. Evidence: all three files name the plain-language route and `/doctor:env <VARIABLE>`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T010 Run the route and phrase gates together (`ROUTES`). Verify: `bash .skilled/commands/doctor/scripts/route-validate.sh` and `node .skilled/commands/doctor/scripts/doctor-phrase-reach.cjs` both exit 0. Evidence: route-validate exit 0 and phrase reach exit 0.
- [x] T011 Run the advisor bridge drift and routing accuracy gates (`ADV/scripts/`). Verify: `node .skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/derive-command-bridges.cjs --check` exits 0 and the routing accuracy test reports `fail 0`. Evidence: derive `--check` `status: fresh`; `tests/doctor-routing-slice.vitest.ts` 2 passed; `doctor-phrase-reach.test.cjs` and `doctor-helper-match.test.cjs` 34 passed, 0 failed.
- [x] T012 Verify the user-facing prompts through the live advisor CLI (`README.md` prompt examples). Verify: `advisor_recommend` for `change a setting`, `change my setting`, `change session handover threshold` and `change an environment variable` lists `command-doctor-env` with `/doctor:env list`. Evidence: all eight change-setting prompts list `command-doctor-env command=/doctor:env list` first.
- [x] T013 Validate this spec packet after authoring (`specs/system-skilled-advisor/routing-and-scoring/015-doctor-env-change-setting-routing/`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-advisor/routing-and-scoring/015-doctor-env-change-setting-routing --strict --quiet` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED (errors=0 warnings=0)`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] `route-validate.sh`, `doctor-phrase-reach.cjs`, `derive-command-bridges.cjs --check` and the routing accuracy suite exit 0
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -n 'REQ-00[1-4]' spec.md` prints four requirements. Evidence: REQ-001 to REQ-004 are present.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n 'command-bridges|doctor-phrase-reach' plan.md` names the bridge and reach gates. Evidence: plan sections 1 to 4 name the deriver, projection and reach probe.
- [x] CHK-003 [P1] Dependencies identified and available. Verify: `rg -n 'Dependencies' plan.md` lists the route and advisor tooling. Evidence: plan section 6 lists Node, YAML package, route gates and advisor tests; all ran.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Route manifest changes pass `bash .skilled/commands/doctor/scripts/route-validate.sh`. Evidence: exit 0, `OK: route-validate — 32 routes validated, 11 warnings`.
- [x] CHK-011 [P0] Generated bridge files match the deriver. Verify: `derive-command-bridges.cjs --check` exits 0. Evidence: `status: fresh`, exit 0.
- [x] CHK-012 [P1] Generated scorer data is not hand-edited; rerun the deriver after route edits. Evidence: `derive-command-bridges.cjs` regenerated the JSON, `projection.ts` and `skill_advisor.py`; `--check` passes.
- [x] CHK-013 [P1] New phrase text follows the three-or-more-word rule in `_routes.yaml`. Evidence: every new phrase has three or more words and `doctor-phrase-reach.cjs` rejects shorter phrases.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: `acceptance-criteria.md` has no `Unmet` rows. Evidence: AC-001 to AC-004 are Met.
- [x] CHK-021 [P0] Change-setting prompts return `command-doctor-env` with `/doctor:env list`. Verify: advisor CLI prompt check. Evidence: all eight prompts list `command-doctor-env command=/doctor:env list` first.
- [x] CHK-022 [P1] Existing env inspection prompts keep their route. Verify: routing accuracy suite has no lost rows. Evidence: `doctor-routing-slice.vitest.ts` passed 2/2; existing wave A rows still expect `command-doctor-env`.
- [x] CHK-023 [P1] Error path: an invalid phrase or route fails the route validator or reach probe with a nonzero exit. Evidence: `doctor-phrase-reach.test.cjs` passed its bad-phrase and stale-build cases as part of 34 passed tests.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] N/A — no secrets, credentials or new file-write path are introduced. Evidence: change is route phrases, generated bridge data and docs.
- [x] CHK-031 [P0] Input validation stays with the existing `/doctor:env` workflow; the route change only admits prompt phrases. Evidence: no workflow YAML or write path was changed.
- [x] CHK-032 [P1] N/A — no authentication or authorization surface changes. Evidence: no auth code touched.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks agree on the route, bridge and prompt filenames. Evidence: all name `_routes.yaml`, `derive-command-bridges.cjs`, `command-bridges.generated.json` and `doctor-prompts.jsonl`.
- [x] CHK-041 [P1] Docs explain the plain-language path and `/doctor:env <VARIABLE>`. Verify: `rg -n 'change a setting|/doctor:env <VARIABLE>' README.md .skilled/skills/system-skilled-doctor/README.md .skilled/commands/doctor/env.md` finds both. Evidence: all three files matched.
- [x] CHK-042 [P2] Feature catalog and playbook wording checked for stale only-command instructions. Evidence: repo docs now name the plain-language route; no contradictory live wording was found in the touched docs.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Scratch notes stay under this packet's `scratch/` folder. Evidence: `scratch/baseline-routing.txt` holds the baseline.
- [x] CHK-051 [P1] Scratch files are cleaned or kept only as evidence before completion. Evidence: `scratch/baseline-routing.txt` is retained as evidence.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-15
<!-- /ANCHOR:summary -->
