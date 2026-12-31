---
title: "deep-research: RESEARCH OUTPUT"
description: "Feature catalog for the RESEARCH OUTPUT category of the deep-research skill."
version: 1.14.1.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "progressive synthesis"
  - "research.md live update"
  - "progressiveSynthesis flag"
  - "incremental research document"
  - "iteration-time synthesis writes"
  - "negative knowledge"
  - "ruled-out approaches"
  - "dead ends tracking"
  - "eliminated alternatives table"
  - "ruledOut array"
---

# deep-research: RESEARCH OUTPUT

These entries cover the canonical `research/research.md` surface and the negative-knowledge contract that keeps dead ends visible.

## Progressive synthesis

Keeps `research/research.md` live during the loop and reconciles it at the end.

Keeps `research/research.md` current during the loop while preserving workflow ownership of the final synthesis pass.

Progressive synthesis is the live writing path for the research document. It lets the packet stay readable during the loop without moving ownership of the final result away from the workflow.

### How It Works

`progressiveSynthesis` defaults to `true` in the shipped config template. When that flag is enabled, the iteration agent may create or extend `research/research.md` after each pass by adding new findings to the relevant sections. The agent may read and edit that file, but only under the progressive-synthesis rule set and only after reading config first.

The final workflow still owns synthesis. After convergence, the synth phase reads all iteration files and the final strategy state, deduplicates overlap, and cleans the document into the canonical 17-section structure. If `progressiveSynthesis` is disabled, the loop skips iteration-time writes and creates `research/research.md` from scratch during synthesis, but the file remains the workflow-owned final research surface in both modes.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json` | Asset | Sets `progressiveSynthesis` to `true` by default in the live config template. |
| `.skilled/agents/deep-research.md` | Agent | Defines when the iteration agent may create or update `research/research.md`. |
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-format.md` | Reference | Defines progressive update rules for `research/research.md`. |
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Reference | Defines the final synthesis cleanup pass that consolidates the document. |
| `.skilled/commands/deep/research.md` | Command | Publishes `research/research.md` as a canonical loop output. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/progressive-synthesis-behavior-for-research-md.md` | Manual playbook | Verifies iteration-time updates respect the progressive-synthesis contract. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/synthesis-save-and-guardrails/final-synthesis-memory-save-and-guardrail-behavior.md` | Manual playbook | Verifies final synthesis still owns the terminal research document. |

### Related

- [Negative knowledge](#negative-knowledge)

## Negative knowledge

Treats failed paths and ruled-out approaches as first-class research output.

Carries ruled-out approaches and dead ends through iteration files, reducer sync, and final synthesis.

Negative knowledge keeps failed paths visible instead of letting them disappear between iterations. It is a first-class part of the packet, not an optional appendix.

### How It Works

The live iteration contract requires `Ruled Out` and `Dead Ends` sections whenever an iteration eliminates a path. JSONL iteration records may also carry a structured `ruledOut` array with approach, reason, and evidence. That means dead paths are captured in both prose and machine-readable form during the loop, not reconstructed only at the end.

The reducer and synthesis phases keep that information alive. `reduce-state.cjs` promotes ruled-out directions into the strategy and findings registry so future iterations can avoid retrying blocked paths. Final synthesis then consolidates those eliminated paths into the required `Eliminated Alternatives` table inside `research/research.md`, which turns negative knowledge into a durable research output.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/agents/deep-research.md` | Agent | Requires `Ruled Out` and `Dead Ends` sections in iteration files and records ruled-out paths in JSONL. |
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-format.md` | Reference | Defines the `ruledOut` JSONL payload and iteration-file requirements. |
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md` | Reference | Defines the `Eliminated Alternatives` synthesis contract. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Reducer | Promotes ruled-out directions into synchronized strategy and registry state. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/synthesis-save-and-guardrails/ruled-out-directions-in-synthesis.md` | Manual playbook | Verifies ruled-out directions survive into final synthesis. |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/deep-research-reducer.vitest.ts` | Vitest | Verifies reducer output retains ruled-out directions in the synchronized packet surfaces. |

### Related

- [Progressive synthesis](#progressive-synthesis)
