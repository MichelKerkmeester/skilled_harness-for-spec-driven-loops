---
title: "DLR-068 -- phased-folder.cjs"
description: "Manual validation scenario for phased-folder.cjs in the runtime/ skill."
version: 1.0.3.0
---

# DLR-068 -- phased-folder.cjs

This document captures the realistic user-testing contract, execution flow, and metadata for `DLR-068`.

---

## 1. OVERVIEW

Places every `/deep:research`, `/deep:review` and `/deep:loop` run in a child phase of a phase parent, refuses a plain packet and appends the follow-up phases a run's conclusion calls for.

### Why This Matters

The three deep commands bind whatever folder this script prints. A wrong decision either writes a run into a plain packet, which may not gain phase children, or leaves the run without a parent to hang its follow-up phases on. An operator upgrading from a release where runs wrote into any packet meets the refusal first, so its reason has to name the way forward.

---

## 2. SCENARIO CONTRACT

- Objective: Confirm phased-folder.cjs places a run, refuses a plain packet and asks for a folder exactly as documented.
- Layer partition: script entry points runtime.
- Real user request: `Validate phased-folder.cjs: resolve a track root, a plain packet and no folder at all, then try a follow-up on a plain packet. Return a PASS or FAIL verdict with the reason.`
- Expected signals: a track root answers `create-parent` with a `runFolder` of `<track>/NNN-<topic>/001-<mode>-<topic>` and exit 0; a plain packet answers `refuse` with a reason that names its track, and exit 2; no candidate answers `needs-folder` and exit 2; `followups` against a plain packet prints `is not a phase parent` and exits 64; nothing is created without `--apply`.
- Pass/fail: PASS if every expected signal appears in the captured output; FAIL if any is absent or contradicted.

---

## 3. TEST EXECUTION

### Prerequisites

- Working directory is repository root.
- `runtime/` source tree is present.
- Feature catalog entry exists at `references/feature-catalog/features--script-entry-points.md#phased-foldercjs`.
- A scratch directory outside the repository tree.

### Prompt

- Prompt: `Validate phased-folder.cjs: resolve a track root, a plain packet and no folder at all, then try a follow-up on a plain packet. Return a PASS or FAIL verdict with the reason.`

### Commands

1. Build a scratch tree with one track and one plain packet:

   ```sh
   S=$(mktemp -d); T=specs/demo; mkdir -p "$S/$T/001-plain"; printf '# Spec\n' > "$S/$T/001-plain/spec.md"
   X=.skilled/skills/system-deep-loop/runtime/scripts/phased-folder.cjs
   ```

2. Resolve the track root: `node "$X" resolve --mode research --candidate "$T" --topic "cache audit" --repo-root "$S"; echo "exit=$?"`.
3. Resolve the plain packet: `node "$X" resolve --mode research --candidate "$T/001-plain" --topic "cache audit" --repo-root "$S"; echo "exit=$?"`.
4. Resolve with no candidate: `node "$X" resolve --mode review --repo-root "$S"; echo "exit=$?"`.
5. Ask for a follow-up on the plain packet: `node "$X" followups --parent "$T/001-plain" --phase "a::b" --repo-root "$S"; echo "exit=$?"`.
6. Confirm `ls -R "$S/specs"` still lists only `001-plain`, then remove the scratch tree.
7. Run `tests/unit/phased-folder.vitest.ts` and record the result.

### Expected Outcome

- Step 2 prints `"decision":"create-parent"`, a `runFolder` of `<track>/002-cache-audit/001-research-cache-audit`, where `<track>` is the value of `$T`, then `"applied":false` and exits 0.
- Step 3 prints `"decision":"refuse"` with a reason that says a standard packet may not gain phase children and names the track, and exits 2.
- Step 4 prints `"decision":"needs-folder"` and exits 2.
- Step 5 prints `phased-folder: <track>/001-plain is not a phase parent` with the usage text and exits 64.
- Step 6 shows no new folder, because no command passed `--apply`.

### Evidence

- Captured stdout and exit status for steps 2 to 6.
- The vitest output for `tests/unit/phased-folder.vitest.ts`.
- A triage note for any non-PASS outcome naming the signal that was absent or contradicted.

### Failure Triage

- Exit 2 is the refusal path for `refuse` and `needs-folder`, and the deep commands bind nothing on it. Exit 1 means a folder could not be created under `--apply`, and exit 64 is a usage error.
- A `create-parent` that names a different `runFolder` shape breaks the run-child check each deep workflow runs at its first step.
- Evidence is inferred from memory instead of captured from current source or command output.

---

## 4. SOURCE FILES

### Implementation

| File | Role |
|---|---|
| `scripts/phased-folder.cjs` | Resolves the run folder and appends follow-up phases. |

### Validation

| File | Role |
|---|---|
| `tests/unit/phased-folder.vitest.ts` | Primary regression coverage for resolve decisions, follow-ups, apply and phase-parent parity. |

---

## 5. SOURCE METADATA

- Group: Script entry points
- Playbook ID: DLR-068
- Feature catalog entry: `references/feature-catalog/features--script-entry-points.md#phased-foldercjs`
- Scenario file path: `manual-testing-playbook/script-entry-points/phased-folder-script.md`
- Canonical root source: `manual-testing-playbook/manual-testing-playbook.md`
- Expected verdict mode: GREEN when current tests and source anchors agree
- Wall-time estimate: 5-10 min
