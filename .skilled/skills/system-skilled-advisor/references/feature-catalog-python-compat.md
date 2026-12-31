---
title: "Skill Advisor: PYTHON COMPAT"
description: "Feature catalog for the PYTHON COMPAT category of the system-skilled-advisor skill."
version: 0.8.2.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "python cli shim"
  - "skill_advisor.py"
  - "compat shim advisor"
  - "native first shim"
  - "python regression suite"
  - "regression dataset"
  - "skill_advisor_regression.py"
  - "p0 regression dataset"
  - "python bench runner"
  - "skill_advisor_bench.py"
  - "advisor latency bench"
  - "cache-hit uncached p95"
---

# Skill Advisor: PYTHON COMPAT

| Feature | File |
| --- | --- |
| Python CLI shim (`skill_advisor.py`) | [Python CLI Shim (skill_advisor.py)](#python-cli-shim-skill_advisorpy) |
| Python regression dataset | [Python Regression Dataset](#python-regression-dataset) |
| Python bench runner (`skill_advisor_bench.py`) | [Python Bench Runner (skill_advisor_bench.py)](#python-bench-runner-skill_advisor_benchpy) |

## Python CLI Shim (skill_advisor.py)

Native-first Python CLI shim that delegates to the native advisor, falls back to the local scorer and exposes --stdin, --force-native, --force-local, --threshold controls.

Keep pre-Phase-027 Python consumers working while moving routing to the native advisor. The shim probes the native daemon first, translates native output into the legacy JSON-array shape and falls back to the local Python scorer when native routing is unavailable or explicitly bypassed.

### How It Works

`scripts/skill_advisor.py` is the CLI surface. `scripts/skill_advisor_runtime.py` implements the local Python scorer used by `--force-local` and the fallback path. Control flags:

| Flag / env | Effect |
| --- | --- |
| `--stdin` | Read one prompt from stdin instead of argv. |
| `--force-native` | Require native advisor. Exit with error if unavailable. |
| `--force-local` | Bypass native and use local Python scorer. |
| `--threshold <value>` | Override dual-threshold confidence cutoff (default 0.8). |
| `SPECKIT_SKILL_ADVISOR_HOOK_DISABLED=1` | Disable advisor invocation entirely. |
| `SPECKIT_SKILL_ADVISOR_FORCE_LOCAL=1` | Env-level force-local toggle for plugin/script diagnostics. |

The local scorer keeps a deep-loop command row, `/deep:research`, `/deep:review` or `/doctor:deep-loop`, only when the prompt types that command. For that row it reads no loop ask, refusal, question or stuck-run complaint, because the row is an `ask` the reader can decline and the native advisor reads that wording when it is available. A doc path such as `/deep:review.md` is not a typed command, so it keeps no row. The CLI drops the `typed` mark such a row carries when the prompt only mentions or refuses the command, so the degraded brief never prints a refused command as the reader's own choice.

A skill named in plain words follows the same plain refusals as the native scorer. `_mask_refused_mentions()` blanks "skip the deep review" before any boost reads the prompt, with copies of the lists and patterns in `lib/scorer/refused-mentions.ts`. A refusal phrased another way, such as "stop the deep review", and one with anything but plain orders beside it score as before in both. [Analytical Lane Fusion](feature-catalog-scorer-fusion.md#analytical-lane-fusion) lists what counts. `python-ts-constant-parity.vitest.ts` fails when a copy differs, and `python-ts-parity.vitest.ts` checks that both scorers blank the same words and holds the six refusal rows of `command-prompts.jsonl`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py` | Script | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor_runtime.py` | Script | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/compat/daemon-probe.ts` | Library | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/compat/shim.vitest.ts` | Automated test | Validation reference |
| `.skilled/skills/system-skilled-advisor/runtime/tests/compat/daemon-probe.vitest.ts` | Automated test | Validation reference |
| `.skilled/skills/system-skilled-advisor/runtime/tests/python/` | Automated test | Python unit test |
| `Playbook scenarios [PC-001](../manual-testing-playbook/python-compat/stdin-mode.md), [PC-002](../manual-testing-playbook/python-compat/force-native-force-local.md), [PC-003](../manual-testing-playbook/python-compat/threshold-flag.md) and [CP-001..CP-004](../manual-testing-playbook/compat-and-disable).` | Manual playbook | Source reference |

### Related

- [Python Regression Dataset](#python-regression-dataset).
- [Python Bench Runner (skill_advisor_bench.py)](#python-bench-runner-skill_advisor_benchpy).
- [Stable compat/index.ts Entrypoint](feature-catalog-cli-surface.md#stable-compatindexts-entrypoint).

## Python Regression Dataset

skill_advisor_regression.py harness that runs the P0 regression dataset and reports pass/fail totals.

Guarantee the Python compatibility surface does not regress on hand-curated P0 cases that have been stable since pre-027.

### How It Works

`scripts/skill_advisor_regression.py` reads the JSONL dataset at `scripts/fixtures/skill-advisor-regression-cases.jsonl` and exercises the Python scorer against each case. The current baseline is the checked-in cases passing with zero regressions under the ADR-007 parity rules. Exit code is 0 only when every case passes.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor_regression.py` | Script | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/fixtures/skill-advisor-regression-cases.jsonl` | Script | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/parity/` | Automated test | Python/TS parity harness consuming the same corpus |
| `Playbook scenario [PC-004](../manual-testing-playbook/python-compat/regression-suite.md).` | Manual playbook | Source reference |

### Related

- [Python CLI Shim (skill_advisor.py)](#python-cli-shim-skill_advisorpy).
- [Python Bench Runner (skill_advisor_bench.py)](#python-bench-runner-skill_advisor_benchpy).
- [advisor_validate Command](feature-catalog-cli-surface-advisor-validate.md#advisor_validate-command).

## Python Bench Runner (skill_advisor_bench.py)

Performance bench runner that measures shim and native latency against the documented envelope (cache-hit p95 <= 50 ms, uncached p95 <= 60 ms).

Keep latency visible from the Python surface so routing performance regressions are caught quickly without needing a TypeScript test harness.

### How It Works

`scripts/skill_advisor_bench.py` drives the bench measurements. The design envelope is `cache-hit p95 <= 50 ms` and `uncached p95 <= 60 ms`, design ceilings rather than enforceable CI gates, since p95 timing varies with sandbox load. Current stable-workstation measurements are 6.989 ms (cache-hit p95) and 11.45 ms (uncached p95), well within the envelope. Daemon-side idle measurements are 0.031% CPU and 5.516 MB RSS. The CI wrapper at `runtime/stress-test/skill-advisor/python-bench-runner-stress.vitest.ts` verifies the subprocess surface and JSON envelope shape. Tightened p95 gating belongs in a stable benchmark environment, not the stress suite.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor_bench.py` | Script | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/bench/` | Implementation | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `Playbook scenario [PC-005](../manual-testing-playbook/python-compat/bench-runner.md).` | Manual playbook | Source reference |

### Related

- [Python CLI Shim (skill_advisor.py)](#python-cli-shim-skill_advisorpy).
- [Python Regression Dataset](#python-regression-dataset).
- [advisor_validate Command](feature-catalog-cli-surface-advisor-validate.md#advisor_validate-command).
