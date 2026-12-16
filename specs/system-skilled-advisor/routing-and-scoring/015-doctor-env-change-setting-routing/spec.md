---
title: "Feature Specification: Add natural-language change-setting triggers for /doctor:env"
description: "Plain-language requests to change a Skilled setting, such as 'change a setting' or 'change session handover threshold', do not reach /doctor:env through the skill advisor, so repo users must know the command and variable name. This packet adds change-setting trigger phrases to the doctor route manifest, regenerates the advisor command bridges and documents the plain-language path."
trigger_phrases:
  - "doctor env change setting routing"
  - "add natural language change setting triggers for doctor"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Add natural-language change-setting triggers for /doctor:env

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-15 |
| **Branch** | `main` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A repo user who asks the AI in plain language to change a setting gets no `/doctor:env` recommendation. Only five inspection-oriented trigger phrases are admitted on the `/doctor:env` route, so prompts such as "change a setting" and "change my setting" return nothing, while "change session handover threshold" returns system-spec-kit and `/speckit:handoff` instead. The user has to know the `/doctor:env` command and the exact variable name before the guided preference workflow can help.

### Purpose
A natural-language request to change a documented setting surfaces the runnable `/doctor:env` command for the AI to run, so a repo user can ask for a setting change without knowing the command or variable name.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ for p in "change a setting" "change my setting" "change session handover threshold" "change an environment variable"; do
    printf '%s\t' "$p"
    printf '{"prompt":"%s"}' "$p" | node .skilled/bin/skill-advisor.cjs advisor_recommend --json - --format json 2>/dev/null |
      node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const d=JSON.parse(s).data||{};console.log("ambiguous="+(d.ambiguous?"true":"false")+" recommendations="+(d.recommendations||[]).map(r=>(r.skillId||"")+(r.command?" command="+r.command:"")+" confidence="+Number(r.confidence||0).toFixed(2)).join("; ")||"(none)");});'
  done
change a setting	ambiguous=false recommendations=
change my setting	ambiguous=false recommendations=
change session handover threshold	ambiguous=false recommendations=system-spec-kit confidence=0.95; command-speckit-handoff command=/speckit:handoff confidence=0.84; sk-doc confidence=0.82
change an environment variable	ambiguous=false recommendations=system-spec-kit confidence=0.82
```

The current route admits only `check my environment variables`, `which environment variable switches are set`, `skilled environment switch values`, `environment switch inventory` and `which environment switches are set and where` (`.skilled/commands/doctor/_routes.yaml:834-839`). `bash .skilled/commands/doctor/scripts/route-validate.sh` prints `OK: route-validate — 32 routes validated, 11 warnings` and `node .skilled/commands/doctor/scripts/doctor-phrase-reach.cjs` prints `STATUS=OK phrases=272 bridges=36` at this baseline.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add three-or-more-word change-setting trigger phrases to the `/doctor:env` entry in `.skilled/commands/doctor/_routes.yaml`.
- Regenerate the advisor command bridges and derived scorer data from the route manifest so the new phrases reach the TypeScript and Python scorers.
- Add regression prompt coverage that proves change-setting prompts surface `/doctor:env` and existing env inspection prompts keep their route.
- Document the plain-language setting-change path in the repo user documentation.

### Out of Scope
- Changing how `/doctor:env` validates, previews or writes a preference, or adding new destination types.
- Making environment-only settings such as `SESSION_HANDOVER_WINDOW_TOKENS` writable from a file; `/doctor:env` keeps its current print-only shell-profile guidance for those.
- Changing skill scores, lane weights or thresholds unrelated to doctor command bridges.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/commands/doctor/_routes.yaml` | Modify | Add natural-language change-setting trigger phrases to the `/doctor:env` route |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/command-bridges.generated.json` | Modify | Regenerated bridge data carrying the new phrases |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/` generated projections | Modify | Regenerated scorer keyword/command rows from the bridge deriver |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/routing-accuracy/doctor-prompts.jsonl` | Modify | Add change-setting routing prompts to the doctor routing set |
| `README.md`, `.skilled/skills/system-skilled-doctor/README.md`, `.skilled/commands/doctor/env.md` | Modify | Document that repo users can ask in plain words and that `/doctor:env <VARIABLE>` saves the change |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The `/doctor:env` route in `.skilled/commands/doctor/_routes.yaml` admits three-or-more-word change-setting trigger phrases covering plain requests to change a setting, change my setting, change an environment variable, change a config value and change session handover threshold. `bash .skilled/commands/doctor/scripts/route-validate.sh` exits 0 and `node .skilled/commands/doctor/scripts/doctor-phrase-reach.cjs` ends with `STATUS=OK`. |
| REQ-002 | After regenerating the command bridges, `node .skilled/bin/skill-advisor.cjs advisor_recommend` surfaces `command-doctor-env` with the runnable `/doctor:env list` line in its top recommendations for the new change-setting prompts, and existing env inspection prompts such as "check my environment variables" still surface it first. `node .skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/derive-command-bridges.cjs --check` exits 0. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | The doctor routing accuracy prompt set covers the change-setting prompts and asserts no previously pinned doctor routing row is lost. The routing accuracy test command exits 0. |
| REQ-004 | Repo user documentation names the plain-language route: a user can ask the AI to change a setting, and `/doctor:env <VARIABLE>` shows and saves a confirmed preference. `rg` finds that wording in `README.md` and in the system-skilled-doctor docs. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `change a setting`, `change my setting`, `change session handover threshold` and `change an environment variable` each return `command-doctor-env` (`/doctor:env list`) among the advisor's top recommendations.
- **SC-002**: Existing `/doctor:env` inspection prompts keep their route, `route-validate.sh` and `doctor-phrase-reach.cjs` pass, and the routing accuracy suite reports no lost pinned rows.
- **SC-003**: The root README and system-skilled-doctor docs explain that a repo user can ask the AI to change a setting and that `/doctor:env <VARIABLE>` handles the confirmed change.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `derive-command-bridges.cjs` and the advisor daemon rebuild path | New phrases stay only in `_routes.yaml` and never reach scoring | Run the deriver and `--check`, then verify through the live `advisor_recommend` CLI before claiming done |
| Risk | Broad change-setting phrases pull prompts away from system-spec-kit, sk-doc or other doctor routes | Existing routing prompts regress or become ambiguous | Use three-or-more-word phrases scoped to settings, run `doctor-phrase-reach.cjs`, `route-validate.sh` and the pinned routing accuracy tests, and keep the route's existing inspection phrases |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: N/A — no service or new scoring lane; the change adds static phrase data and docs only.
- **NFR-P02**: N/A — advisor scoring stays on the existing deterministic in-process path.

### Security
- **NFR-S01**: N/A — the packet adds routing phrases and documentation, not authentication or credential handling.
- **NFR-S02**: N/A — no user data or secret value is read, written or stored.

### Reliability
- **NFR-R01**: N/A — no runtime service uptime target applies.
- **NFR-R02**: N/A — no network error rate applies; command drift is guarded by the existing deriver `--check` and route validator.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an empty prompt returns the advisor's existing no-recommendation result and never matches a doctor route.
- Maximum input: a long prompt containing several change words still scores through the existing tokenizer and threshold limits with no new truncation in this packet.
- Failure path: a malformed route entry or an unadmitted phrase fails `route-validate.sh`, `doctor-phrase-reach.cjs` or the deriver `--check` with a nonzero exit rather than silently dropping the route.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 6/25 | One authored route manifest entry, generated advisor bridge data, prompt coverage and docs |
| Risk | 5/25 | Routing phrases can affect existing prompt matches; guarded by reach probe and routing accuracy tests |
| Research | 4/20 | Existing deriver, reach probe and test commands are already known |
| **Total** | **15/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->
