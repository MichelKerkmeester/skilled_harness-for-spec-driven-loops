---
title: "sk-code: Review calibration"
description: "Feature catalog for the review calibration category of the sk-code skill."
version: 1.0.7.0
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
  - "single-pass review commands"
  - "single-pass design review"
  - "single-pass code review"
  - "review command family"
---

# sk-code: Review calibration

[All features](feature-catalog.md) · [Review Reach Calibration](#review-reach-calibration) · [Review Floor, Default Lens And Rule Overrides](#review-floor-default-lens-and-rule-overrides) · [Review Agent Severity Verdict](#review-agent-severity-verdict) · [Single-Pass Review Commands](#single-pass-review-commands)

---

## Review Reach Calibration

Use this to judge how severe a review finding should be. The sk-code-review mode makes every blocking finding name a real input or caller, so a review does not block a merge on a failure no real caller can trigger.

### How it works

#### The rule

- A `P0` or `P1` finding names its reach in its `Case:` line: an input or call path the stated contract allows, or a real caller that sends the failing input.
- The stated contract is what the code promises through its signature, types, doc comment, name and the checks it already makes.
- A failure that needs input outside the contract is `P2` hardening. Examples are `NaN` where the contract says a number, a wrong type or an inverted range the code already rejects.

#### Exceptions

- Input the code claims to validate stays in reach.
- When a guard, a thrown error or a doc line promises to reject an input class and the promise fails for an input in that class, the gap is a correctness finding and keeps `P1` or higher.
- A guard claims only the class it checks.
- At a trust boundary, such as user input, the network, files, the environment or another service, every value the outside can send is in reach.
- The stated contract of internal code never narrows a security finding on that data.

#### Escalation

- The low-confidence escalation rule classifies toward the higher severity and states the uncertainty. The confidence is confidence that the reach exists.
- It raises a finding whose reach is named but not proven.
- It never raises a finding with no reach, so it cannot lift an out-of-contract failure above `P2`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-code/sk-code-review/references/review-core.md` | Document | The full reach rule and the escalation rule |
| `.skilled/skills/sk-code/sk-code-review/SKILL.md` | Document | The short form of the rule the review mode applies |
| `.skilled/agents/review.md` | Document | The review agent that applies the rule |
| `.skilled/skills/sk-code/sk-code-review/manual-testing-playbook/finding-accuracy/seeded-sql-injection.md` | Playbook | A seeded defect the review must report at a blocking severity |
| `.skilled/skills/sk-code/sk-code-review/manual-testing-playbook/finding-accuracy/clean-control.md` | Playbook | A clean control where an out-of-contract `NaN` note is allowed only at P2 |

### Related

- [Codebase-Agnostic Quality Gate](features--quality-gate-and-doctor.md#codebase-agnostic-quality-gate) for the author-side gate that runs before review.

---

## Review Floor, Default Lens And Rule Overrides

Use this to see which rules the sk-code-review mode applies to your files and where each rule comes from. The mode keeps a fixed floor of security and correctness rules. A repository can drop or replace rules outside that floor, and every full review prints its rule sources on one line.

### How it works

#### What changed

- Before this, the review checklists applied this repository's house rules everywhere and nothing could switch one off. Now every rule section of the checklists opens with a `Rule:` line that cites its id, so a reviewer, a repository and a report all name the same rule.

#### Floor and lens

- The floor is four review ids (`review.severity`, `review.reach`, `review.security-minimums`, `review.correctness-minimums`) plus the `floor.*` ids of the universal standards. No source changes it.
- The default lens is 25 `review.*` ids with their default wording and severity, such as `review.function-length`, `review.nesting-depth`, `review.todo-tracking` and `review.ceiling-marker`.
- Each lens rule applies as written until a repository or a surface drops or replaces it.
- A finding that is also an auth gap, an injection exposure or unsafe secrets handling is reported under the floor id, so dropping a lens rule never drops that finding.

#### Where the rules come from

- The review runs the quality runner's explain entry on the reviewed files. It reads each file's surfaces, checklists with their seats and parsed override rows, plus the comment-hygiene rules the repository switched off.
- A surface the hub's router bundles from request words alone is a candidate. It applies only to the files the resolver places in it.
- A review with no files keeps the SKILLED surface only inside this hub's own checkout.
- Deleted paths are left out of the call, because one missing path stops the whole explain.

#### Precedence and outcomes

For each rule and file, the highest level wins:

1. The floor.
2. The repository checklist.
3. A specific surface.
4. The SKILLED fallback.
5. The default lens.

- A refused checklist applies none of its rows. A row for an unknown id is ignored.
- Two checklists at the same level that disagree on one rule leave the default in force and are listed as a conflict.
- A hygiene rule the repository switched off counts as a `none` row, so it raises no review finding at any severity.

#### The Rule sources line

- Every full review states its rules on one `Rule sources:` line directly under `Quality gate evidence`: the checklists read, then the `Overrides:`, `Refused:`, `Ignored:` and `Conflicts:` groups, with `none` for an empty group.
- A private path prints as its declared label, so a report pasted into a tracked file does not name a private skill.
- `check-review-final-line.js` checks the line's shape when it is present. It fails a second line, a missing group or a malformed entry.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-code/sk-code-review/references/review-core.md` | Document | Section 8: the floor and lens tables, precedence, outcomes and the line format |
| `.skilled/skills/sk-code/sk-code-review/SKILL.md` | Document | The resolver step, the candidate rule and the output contract |
| `.skilled/skills/sk-code/sk-code-review/assets/code-quality-checklist.md` | Document | Rule ids on the correctness, performance, maintainability and design sections |
| `.skilled/skills/sk-code/sk-code-review/assets/security-checklist.md` | Document | Rule ids, with the HTTP-only items labelled |
| `.skilled/skills/sk-code/shared/references/universal/rule-overrides.md` | Document | The override format and precedence the review adopts |
| `.skilled/skills/sk-code/shared/scripts/tests/review-lens-overrides.test.cjs` | Test | Every review floor and lens id against the shared contract |
| `.skilled/skills/sk-code/sk-code-review/scripts/tests/check-rule-copies.test.sh` | Test | The canary pins on the resolver step and the four floor ids, and the `Rule sources:` line cases |
| `.skilled/skills/sk-code/sk-code-review/manual-testing-playbook/foreign-repository-rules/almost-no-inline-comments.md` | Playbook | CR-029, a repository that drops the documentation rule |
| `.skilled/skills/sk-code/sk-code-review/manual-testing-playbook/foreign-repository-rules/comment-every-function.md` | Playbook | CR-030, a repository that replaces it with the opposite |
| `.skilled/skills/sk-code/sk-code-review/manual-testing-playbook/foreign-repository-rules/floor-override-refused.md` | Playbook | CR-031, a floor row refused at every layer |
| `.skilled/skills/sk-code/manual-testing-playbook/design-restraint/ceiling-comment-convention.md` | Playbook | Scenario that names this feature |

### Related

- [Rule Overrides And Hygiene Policy](features--quality-gate-and-doctor.md#rule-overrides-and-hygiene-policy) for the section format and the hard floor.
- [Review Reach Calibration](#review-reach-calibration) for the reach rule the floor fixes.

---

## Review Agent Severity Verdict

Use this to know when the `@review` agent passes or fails a change. The agent applies the review mode's rules and decides the verdict from the severity of the findings alone. Its 100-point score stays advisory and never decides the verdict.

### How it works

#### What changed

- The agent used to carry a checklist and a score gate of its own. A change with no blocking finding could fail on a low score.
- The agent's house rules, such as conventional commits and files under 500 lines, were applied to every repository.
- Now the agent keeps no checklist and no house rule, and a gate that dispatches it gets the verdict the mode defines.

#### The verdict

- A verdict table derives the result from the findings. Any P0 finding, or an open P1, means `REQUESTED_CHANGES` and a failed gate.
- A review with only P2 findings may be `APPROVED` or `COMMENTED`, and `COMMENTED` passes the gate.
- The score is traceable to five dimensions and appears as `Advisory score`. No score, band or threshold changes the verdict, and a dispatch that names a score threshold still gets the severity verdict.
- Every report format uses the mode's three status values. The older `APPROVE`, `REQUEST CHANGES` and `BLOCK` words are retired.

#### Rules and paths

- The agent's section on rules points at the mode's floor, default lens, checklists and `Rule sources:` line.
- Pull-request and commit rules come from what the reviewed repository declares, such as its sk-git rule files or its contributing guide, at the declared severity or P2.
- The agent and `@deep-review` read the review mode from the installed sk-code folder, wherever the runtime put it.

#### Dispatch and checks

- `@orchestrate` starts the prompt of a code review with the `CODE-REVIEW` marker and never adds it to a deep-loop dispatch.
- It also reads `@code`'s `Quality Gate` field with one action per runner verdict.
- The `/speckit:implement` and `/speckit:complete` review entries state the same marker.
- `check-review-final-line.js` compares a `Recommendation:` line with the status line.
- `check-review-findings.js` fails an approval over a P0 or P1 finding and a request for changes over P2 findings alone.
- `check-rule-copies.js --mode-only` checks the skill's own pins in a repository that lacks this repository's `AGENTS.md`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/agents/review.md` | Document | The verdict table, advisory score and rules-applied section |
| `.skilled/agents/orchestrate.md` | Document | The `CODE-REVIEW` marker and the `Quality Gate` reading |
| `.skilled/skills/sk-code/sk-code-review/scripts/check-review-final-line.js` | Code | Final status line, `Recommendation:` and `Rule sources:` checks |
| `.skilled/skills/sk-code/sk-code-review/scripts/check-review-findings.js` | Code | Finding numbering and the severity comparison |
| `.skilled/skills/sk-code/sk-code-review/scripts/check-rule-copies.js` | Code | The canary and its `--mode-only` form |
| `.skilled/skills/sk-code/sk-code-review/scripts/tests/check-rule-copies.test.sh` | Test | The checker and canary cases, including the contradicting-report fixtures |
| `.opencode/plugins/tests/speckit-review-dispatch-contract.test.cjs` | Test | The marker and `Quality Gate` text in the agent, the orchestrator and the speckit entries |
| `.skilled/skills/sk-code/sk-code-review/manual-testing-playbook/cross-cli-orchestration/native-claude-code-invocation.md` | Playbook | CR-016, a native `@review` invocation |

### Related

- [Review Floor, Default Lens And Rule Overrides](#review-floor-default-lens-and-rule-overrides) for the rules the agent applies.
- [Review Reach Calibration](#review-reach-calibration) for the reach rule every severity follows.

---

## Single-Pass Review Commands

Use this when one review is wanted now, not a multi-pass loop. `/review:design` reviews a screen, page or component against the design sources of the repository. `/review:code` reviews uncommitted changes or a diff. Both show the report in the chat and write nothing unless a spec folder is named.

**Example:** `/review:code`

### How it works

- Both commands are thin routers. Each binds its inputs, loads its own workflow asset and starts one review agent. The agent does the review, never the command inline.
- `/review:design` takes an optional target, `--spec-folder=PATH`, `--figma=URL` and `--source=PATH`. It searches the design sources in a fixed order and asks one question only when none is found or two disagree.
- When a Figma link exists, the design command starts a Figma reader once and passes its facts to the reviewer word for word. The code command has no Figma work.
- Both agents stay read-only and start no other agent. A review fixes no finding.
- Two checker scripts check the returned report before it is shown.
- The report is saved in the scratch folder of the named spec folder. Without a spec folder the report stays in the chat and nothing is written.
- A run that nobody can answer asks nothing and follows the contract.

### Limits

- The commands offer no `:auto` or `:confirm` suffix. The plain command is the only invocation form.
- A multi-pass loop review belongs to `/deep:review`, not to these commands.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/review/design.md` | Document | The router of `/review:design`: its inputs, owned assets and workflow summary |
| `.skilled/commands/review/code.md` | Document | The router of `/review:code`: its inputs, owned assets and workflow summary |
| `.skilled/commands/review/assets/review-design.yaml` | Config | The design workflow: source search order, Figma reader, reviewer dispatch and the save rule |
| `.skilled/commands/review/assets/review-code.yaml` | Config | The code workflow: reviewer dispatch, report checks and the save rule |
| `.skilled/skills/sk-code/command-metadata.json` | Config | The hub metadata that owns both commands under the sk-code-review mode |
| `.skilled/agents/review-design.md` | Document | The read-only design review agent |
| `.skilled/agents/review.md` | Document | The read-only code review agent |

No test.

### Related

- [Review Agent Severity Verdict](#review-agent-severity-verdict) for the verdict the review agent returns.
- [Review Reach Calibration](#review-reach-calibration) for the reach rule every severity follows.
