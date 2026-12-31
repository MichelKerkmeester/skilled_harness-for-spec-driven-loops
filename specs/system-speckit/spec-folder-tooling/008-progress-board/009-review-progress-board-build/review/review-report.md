# Review Report: progress board build

## 1. Executive Summary

**Overall verdict: FAIL, for a formal reason only.** The coverage gate of the tool asks for one more iteration after all dimensions are covered. That iteration was stopped by hand, because the operator replaced it with two Mistral reviews and chose to close the review without it. No reviewer found a P0 or a P1.

- hasAdvisories: false. The tool sets it only beside a PASS
- Counts the verdict used: P0 0, P1 0, P2 2
- Two more P2 come from the Mistral reviews. They ran beside the loop, so they stand in this report and not in the registry. Together the review holds four P2
- Failed required gate: `coverage`, reason `coverage-too-young`. The gates `evidence` and `scope` pass
- Self-check: there was no P0 or P1 to check. The main session checked all four P2 against the code and confirmed them
- Abstained P0 checks: none
- Retired findings: none
- Refutation pass: skipped (the operator replaced further DeepSeek rounds with two independent Mistral 5 Flash reviews)
- Scope: 129 files, which is everything this build changed apart from generated contracts, pictures and changelogs
- Operator review focus: Judge only what the progress board build changed. For a file that existed before, read its change with: git show 6d280357935 afdaf0adb6f 222cee88245 -- <file>. Report a defect only when normal use can reach it, and name the steps that reach it. No findings that ask for more layers, options or tests without a real failure. Reproduce a behaviour claim by running board.cjs on a small packet in a new folder under $TMPDIR, never in this repository. Already known, do not report: a damaged acceptance table can hide an Unmet row, two tables without a blank line between them can be misread, a self-hosted GitLab without gitlab in its host gets GitHub links, AC-018 is open, research and review loops have no board.

| Reviewer | Route | Runs | Result |
|----------|-------|------|--------|
| DeepSeek Flash 1214, max | OpenCode, inside the loop | 4 iterations finished, the fifth stopped | 2 P2 |
| Mistral 5 Flash, max | Vibe, beside the loop, without knowledge of the DeepSeek findings | 2 | Both PASS, 2 P2 |

| Dimension | raised | confirmed | refuted | abstained | falsePositive | refutationRaised | missRate | sampleSize |
|---|---|---|---|---|---|---|---|---|
| correctness | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| security | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| traceability | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| maintainability | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

## 2. Planning Trigger

`/speckit:plan` is not required. No finding blocks normal use, and the four small repairs fit in one change.

```json
{
  "Planning Packet": {
    "triggered": false,
    "verdict": "FAIL",
    "hasAdvisories": false,
    "activeFindings": [
      {
        "id": "R1-P2-001",
        "severity": "P2",
        "title": "The detached loop prompt promises a list of known ids that the board does not give",
        "dimension": "correctness",
        "file": ".skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs:243",
        "findingClass": "instance-only",
        "source": "DeepSeek, round 1"
      },
      {
        "id": "R4-P2-001",
        "severity": "P2",
        "title": "`notes.schema.json` says the published entry holds the address",
        "dimension": "maintainability",
        "file": ".skilled/skills/sk-design/sk-design-loop-artifact/assets/notes.schema.json:103",
        "findingClass": "instance-only",
        "source": "DeepSeek, round 4"
      },
      {
        "id": "M1-P2-001",
        "severity": "P2",
        "title": "The question and the board count different phase folders",
        "dimension": "correctness",
        "file": ".skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs:55",
        "findingClass": "cross-consumer",
        "source": "Mistral, run 1"
      },
      {
        "id": "M1-P2-002",
        "severity": "P2",
        "title": "Finished phases still say that nothing is built",
        "dimension": "traceability",
        "file": "specs/system-speckit/spec-folder-tooling/008-progress-board/003-generator/acceptance-criteria.md",
        "findingClass": "class-of-bug",
        "source": "Mistral, run 1"
      }
    ],
    "remediationWorkstreams": [
      {
        "name": "small repairs",
        "severity": "P2",
        "findings": [
          "R1-P2-001",
          "R4-P2-001",
          "M1-P2-001",
          "M1-P2-002"
        ]
      }
    ],
    "specSeed": [],
    "planSeed": [
      "Correct two sentences",
      "Use one phase folder pattern in store.cjs and records.cjs",
      "Correct the closing text of the finished phases"
    ],
    "findingClasses": [
      "class-of-bug",
      "cross-consumer",
      "instance-only"
    ],
    "affectedSurfacesSeed": [
      "detached loop prompt",
      "board ask",
      "notes schema",
      "phase acceptance files"
    ],
    "fixCompletenessRequired": false
  }
}
```

## 3. Active Finding Registry

### R1-P2-001 (P2): The detached loop prompt promises a list of known ids that the board does not give

- **Dimension**: correctness
- **File**: `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs:243`
- **Found by**: DeepSeek, round 1
- **Evidence**: `board.cjs:409` names only ids that hold the refused id as a path segment. Any other wrong id gets no suggestion.
- **Impact**: A detached lead that guesses an id wrong is told to expect a list and gets none. The refusal still names the repair command.
- **Repair**: Say in the prompt that the board suggests ids that look alike.
- **Disposition**: confirmed, repair approved by the operator
- **Finding class**: instance-only

### R4-P2-001 (P2): `notes.schema.json` says the published entry holds the address

- **Dimension**: maintainability
- **File**: `.skilled/skills/sk-design/sk-design-loop-artifact/assets/notes.schema.json:103`
- **Found by**: DeepSeek, round 4
- **Evidence**: `board.cjs:708` writes only `version` and `hash`. The address stands in `board.json`.
- **Impact**: A maintainer looks for the address in the wrong file.
- **Repair**: Correct the description.
- **Disposition**: confirmed, repair approved by the operator
- **Finding class**: instance-only

### M1-P2-001 (P2): The question and the board count different phase folders

- **Dimension**: correctness
- **File**: `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs:55`
- **Found by**: Mistral, run 1
- **Evidence**: `store.cjs:55` takes three digits, `records.cjs:260` takes any number of digits. Reproduced: with `01-alpha/goal.md`, `ask` prints false.
- **Impact**: A parent goal whose phases are numbered by hand with two digits never gets the board question. The tools always write three digits, so this is rare.
- **Repair**: Use the pattern of `records.cjs` in `store.cjs` and add one test case.
- **Disposition**: confirmed, repair approved by the operator
- **Finding class**: cross-consumer

### M1-P2-002 (P2): Finished phases still say that nothing is built

- **Dimension**: traceability
- **File**: `specs/system-speckit/spec-folder-tooling/008-progress-board/003-generator/acceptance-criteria.md`
- **Found by**: Mistral, run 1
- **Evidence**: Phases 002 to 008 hold `**Closeable:** No` under rows that say Met. The commit that closed the packet changed the rows and not this text.
- **Impact**: A reader who opens one phase file thinks the phase is not done.
- **Repair**: Write the closing text and the `Verified-At` cells to match the rows. Phase 007 follows once AC-018 is settled.
- **Disposition**: confirmed, repair approved by the operator
- **Finding class**: class-of-bug

## 4. Remediation Workstreams

1. P0: none
2. P1: none
3. P2 advisories: the four repairs above, in one change

## 5. Spec Seed

- None. The requirements stand. AC-018 gets new wording by a separate decision of the operator

## 6. Plan Seed

- Correct the two sentences
- Let `store.cjs` and `records.cjs` use one phase folder pattern, with one test case
- Correct the closing text of the finished phases

## 7. Traceability Status

- **Core, `spec_code`**: pass. REQ-001 to REQ-025 match commands, flags, page names, scan, theme and git ignore lines
- **Core, `checklist_evidence`**: pass. 24 of 25 rows are Met, AC-018 was open and known. The closing text beside the rows was stale, see M1-P2-002
- **Overlay, `feature_catalog_code`**: pass
- **Overlay, `playbook_capability`**: pass
- **Overlay, `skill_agent` and `agent_cross_runtime`**: not applicable, the build adds no agent
- `AC_COVERAGE`: exempt, the target is a file list
- resource-map.md was not present at the start, so its coverage gate was skipped

## 8. Deferred Items

- The rule for board file names stands in `guard.cjs`, `store.cjs`, `board.cjs` and `loop.cjs`. The four agree today. A change to one needs a change to all
- To turn the formal FAIL into a verdict on content alone, run one more iteration with `--extend=1`

## Dimension Expansion Map

No pivot, override or saturated direction was recorded.

## 9. Search Ledger

hasSearchDebt: false

```json
{
  "searchCoverage": {
    "requiredBugClasses": [
      "documentation_contract_drift",
      "naming_rule_duplication"
    ],
    "covered": [
      "documentation_contract_drift"
    ],
    "ruledOut": [
      "naming_rule_duplication"
    ],
    "deferred": [],
    "blocked": [],
    "graphCoverageMode": "graphless_fallback"
  },
  "candidateCoverage": {
    "covered": [
      "contract_mismatch",
      "documentation_contract_drift"
    ],
    "ruledOut": [
      "contract_mismatch",
      "filesystem_io",
      "import_coupling",
      "input_validation",
      "naming_rule_duplication",
      "refresh_coverage",
      "state_transition",
      "status_hash_drift"
    ],
    "deferred": [],
    "blocked": []
  },
  "searchDebt": [],
  "ruledOutCandidates": 15,
  "cleanSearchProof": 15
}
```

The last two are counts. The full rows stand in `deep-review-findings-registry.json`.

## 10. Audit Appendix

- **Stop**: manualStop after four finished iterations of five
- **Coverage**: 4 of 4 dimensions
- **New findings per iteration**: 1, 0, 0, 1
- **Tests the Mistral reviewers ran**: board, guard and records 112 passed and 2 skipped because the copy had no browser, loop and detached 311 passed, route admission 29 passed

### Ruled out

- Script text in a title or note reaching the page as markup
- A secret, a home path or a private address passing the privacy scan of a build
- A failing board changing the exit code, the output or the log of a loop
- Board files entering the fingerprint or the diff of a loop item
- Two folders with a like name writing the same page

### Core Protocols

`spec_code` and `checklist_evidence`, both in iteration 3.

### Overlay Protocols

`feature_catalog_code` and `playbook_capability`, both in iteration 3.

## Re-review Decision

- Generation: 1 of 3
- Outcome: fixAndRerun
- Active P0/P1: 0/0, distinct 0/0
- Next: Fix the active P0 and P1 findings, then run `/deep:review --rereview` to open generation 2 of 3.
