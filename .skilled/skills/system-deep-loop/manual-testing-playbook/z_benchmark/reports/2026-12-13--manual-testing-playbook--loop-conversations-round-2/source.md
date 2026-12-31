# system-deep-loop Benchmark Sources

> system-deep-loop · manual-testing-playbook--loop-conversations-round-2

---

## 1. OVERVIEW

This map names where the raw evidence behind this folder lives.

| Resource | Purpose |
|---|---|
| Target skill | `.skilled/skills/system-deep-loop` |
| Scenarios | `DLM-009`, `DLM-010`, `DLM-011`, `DLM-012`, `DLM-013`, `DLM-014`, `DLM-015`, `DLM-016`, `DLM-017`, `DLM-018`, `DLM-019`, `DLM-020`, `DLM-021`, `DLM-022`, `DLM-023` under `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/` |
| Recorded from | `outside the repository and not kept (round2.csv)` |
| Executor | Mistral Vibe 3.2.1, deepseek-flash at max thinking |
| Base | rows by pass: pass 1 at e5b377941a4, passes 3 and 4 at ed59deef28f, passes 5 and 8 on the verify-integrity runner at f96fb271115 |

---

## 2. BOUNDARY

The scenarios are inputs and are never rewritten by a run. This folder holds outputs only. A run whose result changes gets a new folder rather than overwriting this one.
