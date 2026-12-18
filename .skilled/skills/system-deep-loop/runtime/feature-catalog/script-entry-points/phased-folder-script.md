---
title: "phased-folder.cjs"
description: "Places every deep-loop run in a child phase of a phase parent and appends the follow-up phases a run's conclusion calls for."
trigger_phrases:
  - "phased-folder.cjs"
  - "phased folder resolver"
  - "deep-loop run placement"
  - "run must live in a child phase"
  - "follow-up phases at completion"
version: 1.0.0.0
---

# phased-folder.cjs

---

## 1. OVERVIEW

Places every deep-loop run in a child phase of a phase parent and appends the follow-up phases a run's conclusion calls for.

This feature belongs to the script entry points group and is catalogued as F056 in the `runtime/` inventory. `/deep:research`, `/deep:review` and `/deep:loop` all call it, so the placement rule lives in one place for the three commands.

---

## 2. HOW IT WORKS

`resolve --mode research|review|loop --candidate <path>` reads the folder the operator named and prints one JSON decision. A track root or a new `NNN-name` path gets a new phase parent with the run as its first child (`create-parent`). A phase parent gets its next child (`create-child`). A phase child named for that mode's run is kept (`use`), and any other phase child gets a sibling under the same parent (`create-sibling`). A folder that already holds a run of that mode resumes in place, and a phase parent holding such a run resumes only under `--resume`. A plain packet is refused (`refuse`) rather than converted, because a standard packet may not gain phase children, and a missing candidate answers `needs-folder`. `--topic` names the new child, and `--apply` creates the folders through `create.sh`.

`followups --parent <phase parent> --phase "<name>::<description>"` appends one to four follow-up phases when a run completes, at `--level 1|2|3`, and writes only under `--apply`.

Each command workflow re-checks the bound folder at its first step and stops with "Phased folder required" when the folder is not a run child, so nothing is written to a plain packet. The exit code is 0 on a decision the caller can act on, 2 on `refuse` or `needs-folder`, 1 when creating a folder failed and 64 on a usage error.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `scripts/phased-folder.cjs` | Runtime | Resolves the run folder and appends follow-up phases. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Workflow | Re-checks the bound folder and appends the research follow-up phases. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Workflow | Re-checks the bound folder and appends the remediation phases. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Re-checks the bound folder and appends the loop's follow-up phases. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/phased-folder.vitest.ts` | Automated test | Primary regression coverage for phased-folder.cjs. |

---

## 4. SOURCE METADATA

- Group: Script entry points
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `script-entry-points/phased-folder-script.md`
- Primary sources: `scripts/phased-folder.cjs`, `tests/unit/phased-folder.vitest.ts`
Related references:
- [convergence-script.md](../../feature-catalog/script-entry-points/convergence-script.md) — convergence.cjs
- [status-script.md](../../feature-catalog/script-entry-points/status-script.md) — status.cjs
