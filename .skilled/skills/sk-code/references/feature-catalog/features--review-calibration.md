---
title: "sk-code: REVIEW CALIBRATION"
description: "Feature catalog for the REVIEW CALIBRATION category of the sk-code skill."
version: 1.0.3.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "review reach calibration"
  - "finding reach"
  - "out-of-contract input"
  - "review severity calibration"
  - "review floor and default lens"
  - "review rule overrides"
  - "review rule sources line"
  - "review lens ids"
  - "review agent severity verdict"
  - "review agent advisory score"
  - "review gate follows severity"
  - "CODE-REVIEW marker"
---

# sk-code: REVIEW CALIBRATION

## Review Reach Calibration

**Review Reach Calibration (sk-code-review)**

A P0 or P1 review finding must name its reach, an input or caller the code's stated contract allows, and a finding that cannot name one is P2.

The rule keeps a review from blocking a merge on a failure no real caller can trigger. The stated contract is what the code promises through its signature, types, doc comment, name and the checks it already makes.

### How It Works

#### The Rule

A `P0` or `P1` finding names its reach in its `Case:` line: an input or call path the stated contract allows, or a real caller that sends the failing input. A failure that needs input outside the contract, such as `NaN` where the contract says a number, a wrong type or an inverted range the code already rejects, is `P2` hardening.

#### Exceptions

Input the code claims to validate stays in reach. When a guard, a thrown error or a doc line promises to reject an input class and the promise fails for an input in that class, the gap is a correctness finding and keeps `P1` or higher. A guard claims only the class it checks. At a trust boundary, such as user input, the network, files, the environment or another service, every value the outside can send is in reach, and the stated contract of internal code never narrows a security finding on that data.

#### Escalation

The low-confidence escalation rule classifies toward the higher severity and states the uncertainty, and the confidence is confidence that the reach exists. It raises a finding whose reach is named but not proven. It never raises a finding with no reach, so it cannot lift an out-of-contract failure above `P2`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-code/sk-code-review/references/review-core.md` | Shared | The full reach rule and the escalation rule |
| `.skilled/skills/sk-code/sk-code-review/SKILL.md` | Shared | The short form of the rule the review mode applies |
| `.skilled/agents/review.md` | Handler | The review agent that applies the rule |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-code/sk-code-review/manual-testing-playbook/finding-accuracy/seeded-sql-injection.md` | Manual playbook | A seeded defect the review must report at a blocking severity |
| `.skilled/skills/sk-code/sk-code-review/manual-testing-playbook/finding-accuracy/clean-control.md` | Manual playbook | A clean control where an out-of-contract `NaN` note is allowed only at P2 |

### Related

- [Codebase-Agnostic Quality Gate](features--quality-gate-and-doctor.md#codebase-agnostic-quality-gate) for the author-side gate that runs before review.

## Review Floor, Default Lens And Rule Overrides

**Review Floor, Default Lens And Rule Overrides (sk-code-review)**

The review mode keeps a fixed floor of security and correctness rules, applies a default lens a repository can change and records every rule source on one Rule sources line.

The review mode keeps a fixed floor of security and correctness rules, applies a default lens a repository can change and records every rule source on one `Rule sources:` line.

Before this, the review checklists applied this repository's house rules everywhere, and nothing could switch one off. Now every rule section of the checklists opens with a `Rule:` line that cites its id, so a reviewer, a repository and a report all name the same rule.

### How It Works

#### Floor And Lens

The floor is four review ids (`review.severity`, `review.reach`, `review.security-minimums`, `review.correctness-minimums`) plus the `floor.*` ids of the universal standards. No source changes it. The default lens is 25 `review.*` ids with their default wording and severity, such as `review.function-length`, `review.nesting-depth`, `review.todo-tracking` and `review.ceiling-marker`. Each applies as written until a repository or a surface drops or replaces it. A finding that is also an auth gap, an injection exposure or unsafe secrets handling is reported under the floor id, so dropping a lens rule never drops that finding.

#### Where The Rules Come From

The review runs the quality runner's explain entry on the reviewed files and reads each file's surfaces, checklists with their seats and parsed override rows, plus the comment-hygiene rules the repository switched off. A surface the hub's router bundles from request words alone is a candidate and applies only to the files the resolver places in it. A review with no files keeps the SKILLED surface only inside this hub's own checkout. Deleted paths are left out of the call, because one missing path stops the whole explain.

#### Precedence And Outcomes

For each rule and file, the highest level wins: the floor, the repository checklist, a specific surface, the SKILLED fallback, then the default lens. A refused checklist applies none of its rows, a row for an unknown id is ignored, and two checklists at the same level that disagree on one rule leave the default in force and are listed as a conflict. A hygiene rule the repository switched off counts as a `none` row, so it raises no review finding at any severity.

#### The Rule Sources Line

Every full review states its rules in one line directly under `Quality gate evidence`: the checklists read, then the `Overrides:`, `Refused:`, `Ignored:` and `Conflicts:` groups, with `none` for an empty group. A private path prints as its declared label, so a report pasted into a tracked file does not name a private skill. `check-review-final-line.js` checks the line's shape when it is present and fails a second line, a missing group or a malformed entry.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-code/sk-code-review/references/review-core.md` | Shared | Section 8: the floor and lens tables, precedence, outcomes and the line format |
| `.skilled/skills/sk-code/sk-code-review/SKILL.md` | Handler | The resolver step, the candidate rule and the output contract |
| `.skilled/skills/sk-code/sk-code-review/assets/code-quality-checklist.md` | Shared | Rule ids on the correctness, performance, maintainability and design sections |
| `.skilled/skills/sk-code/sk-code-review/assets/security-checklist.md` | Shared | Rule ids, with the HTTP-only items labelled |
| `.skilled/skills/sk-code/shared/references/universal/rule-overrides.md` | Shared | The override format and precedence the review adopts |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-code/shared/scripts/tests/review-lens-overrides.test.cjs` | Node test | Every review floor and lens id against the shared contract |
| `.skilled/skills/sk-code/sk-code-review/scripts/tests/check-rule-copies.test.sh` | Automated test | The canary pins on the resolver step and the four floor ids, and the `Rule sources:` line cases |
| `.skilled/skills/sk-code/sk-code-review/manual-testing-playbook/foreign-repository-rules/almost-no-inline-comments.md` | Manual playbook | CR-029, a repository that drops the documentation rule |
| `.skilled/skills/sk-code/sk-code-review/manual-testing-playbook/foreign-repository-rules/comment-every-function.md` | Manual playbook | CR-030, a repository that replaces it with the opposite |
| `.skilled/skills/sk-code/sk-code-review/manual-testing-playbook/foreign-repository-rules/floor-override-refused.md` | Manual playbook | CR-031, a floor row refused at every layer |

### Related

- [Rule Overrides And Hygiene Policy](features--quality-gate-and-doctor.md#rule-overrides-and-hygiene-policy) for the section format and the hard floor.
- [Review Reach Calibration](#review-reach-calibration) for the reach rule the floor fixes.

## Review Agent Severity Verdict

**Review Agent Severity Verdict (@review)**

The @review agent applies the review mode's rules and decides pass or fail from severity alone, with its 100-point score kept as advisory information.

The `@review` agent applies the review mode's rules and decides pass or fail from severity alone, with its 100-point score kept as advisory information.

The agent used to carry a checklist and a score gate of its own. A change with no blocking finding could fail on a low score, and the agent's house rules, such as conventional commits and files under 500 lines, were applied to every repository. Now the agent keeps no checklist and no house rule, and a gate that dispatches it gets the verdict the mode defines.

### How It Works

#### The Verdict

A verdict table derives the result from the findings. Any P0 finding, or an open P1, means `REQUESTED_CHANGES` and a failed gate. A review with only P2 findings may be `APPROVED` or `COMMENTED`, and `COMMENTED` passes the gate. The score is traceable to five dimensions and appears as `Advisory score`, but no score, band or threshold changes the verdict, and a dispatch that names a score threshold still gets the severity verdict. Every report format uses the mode's three status values, and the older `APPROVE`, `REQUEST CHANGES` and `BLOCK` words are retired.

#### Rules And Paths

The agent's section on rules points at the mode's floor, default lens, checklists and `Rule sources:` line. Pull-request and commit rules come from what the reviewed repository declares, such as its sk-git rule files or its contributing guide, at the declared severity or P2. The agent and `@deep-review` read the review mode from the installed sk-code folder, wherever the runtime put it.

#### Dispatch And Checks

`@orchestrate` starts the prompt of a code review with the `CODE-REVIEW` marker and never adds it to a deep-loop dispatch. It also reads `@code`'s `Quality Gate` field with one action per runner verdict. The `/speckit:implement` and `/speckit:complete` review entries state the same marker. `check-review-final-line.js` compares a `Recommendation:` line with the status line, `check-review-findings.js` fails an approval over a P0 or P1 finding and a request for changes over P2 findings alone, and `check-rule-copies.js --mode-only` checks the skill's own pins in a repository that lacks this repository's `AGENTS.md`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/agents/review.md` | Handler | The verdict table, advisory score and rules-applied section |
| `.skilled/agents/orchestrate.md` | Handler | The `CODE-REVIEW` marker and the `Quality Gate` reading |
| `.skilled/skills/sk-code/sk-code-review/scripts/check-review-final-line.js` | Script | Final status line, `Recommendation:` and `Rule sources:` checks |
| `.skilled/skills/sk-code/sk-code-review/scripts/check-review-findings.js` | Script | Finding numbering and the severity comparison |
| `.skilled/skills/sk-code/sk-code-review/scripts/check-rule-copies.js` | Script | The canary and its `--mode-only` form |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-code/sk-code-review/scripts/tests/check-rule-copies.test.sh` | Automated test | The checker and canary cases, including the contradicting-report fixtures |
| `.opencode/plugins/tests/speckit-review-dispatch-contract.test.cjs` | Node test | The marker and `Quality Gate` text in the agent, the orchestrator and the speckit entries |
| `.skilled/skills/sk-code/sk-code-review/manual-testing-playbook/cross-cli-orchestration/native-claude-code-invocation.md` | Manual playbook | CR-016, a native `@review` invocation |

### Related

- [Review Floor, Default Lens And Rule Overrides](#review-floor-default-lens-and-rule-overrides) for the rules the agent applies.
- [Review Reach Calibration](#review-reach-calibration) for the reach rule every severity follows.
