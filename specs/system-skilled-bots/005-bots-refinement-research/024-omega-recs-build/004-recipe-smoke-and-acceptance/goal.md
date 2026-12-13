---
title: "Goal: Phase 4: recipe-smoke-and-acceptance"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "recipe smoke and acceptance goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/004-recipe-smoke-and-acceptance"
    last_updated_at: "2026-12-13T11:05:00Z"
    last_updated_by: "implementer"
    recent_action: "Met every completion criterion and closed the packet"
    next_safe_action: "Commit the worktree and let 012-regression-fixture-candidates start"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/tests/recipe-smoke.vitest.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/acceptance.vitest.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/acceptance.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "024-004-verification"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 4: recipe-smoke-and-acceptance

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Prove every shipped bots recipe survives one real run through the codex stub with the network off, and let an author check one bot against its own expected outcome, only when asked.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The smoke reads the recipe folders from disk and lives in its own test file. It never edits `recipe-gate.vitest.ts`, which the deep-loop track also edits. |
| D2 | The smoke never skips for want of a network guard. It uses `sandbox-exec`, then `unshare -rn`, then a Node preload guard, and prints which one ran. |
| D3 | A recipe that starts a `/deep:*` workflow is smoked for admission only. No output is compared with a recording. |
| D4 | An acceptance stub runs only through `bots run <id> --acceptance --yes`, after a cost line. No schedule, drain, chain, checker or create mode ever runs one. |
| D5 | Every test uses fakes: the stub executor on `PATH`, a fake secret, a 127.0.0.1 listener. No paid API, real credential, real message or real host. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/recipe-smoke.vitest.ts)` prints 0 failed, with one passing case per recipe folder and a `network-off:` line.
- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/acceptance.vitest.ts tests/bot-check.vitest.ts tests/cli-golden-output.vitest.ts)` prints 0 failed.
- [x] `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0.
- [x] Every row of `acceptance-criteria.md` reads `Met`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Phase planned | Done | Spec docs written 2026-12-13 against HEAD `3dde91c9091` |
| Baseline | Done | 123 tests passed, 0 failed across the three targeted files, typecheck exit 0, both read before any edit |
| network-off probe | Done | `sandbox-exec` refuses the loopback connect on this host, so it is the mode the smoke prints and uses |
| Build | Done | Built and verified in worktree `*-r024-004` |
| Verification | Done | 156 tests across the five targeted files, 0 failed, typecheck exit 0, ten smoke runs at 10 passed each |
| Acceptance | Done | Nine rows `Met`, each naming the command that printed its result |

### Baseline

Read on Darwin 27.2.0, Node v26.13.0, from the worktree root, before any edit of this phase.

| Command | Result |
|---------|--------|
| `(cd $R && npx vitest run tests/recipe-gate.vitest.ts tests/bot-check.vitest.ts tests/cli-golden-output.vitest.ts)` | 3 files passed, 123 passed, 0 failed, exit 0, 129.06 s, reproduced at exit 0 |
| `npm --prefix $R run typecheck` | exit 0, no diagnostics |

### network-off probe

`scratch/network-off-probe.mjs` opened a listener on 127.0.0.1 and connected to it under each mode, with the same connect run without a mode as the control. Raw output stays in `scratch/network-off-probe.txt`.

| Mode | Loopback connect | Non-loopback connect, 192.0.2.1:81 |
|------|------------------|------------------------------------|
| No mode, the control | connected | not probed |
| `sandbox-exec -p '(version 1)(allow default)(deny network-outbound (remote ip))'` | refused `EPERM` | refused `EPERM` |
| `unshare -rn` | unavailable, `ENOENT`, Linux only and this host is macOS | unavailable, `ENOENT` |
| `node --require deny-net-guard.cjs` | connected, loopback is allowed by design | refused `ERR_NETWORK_DENIED` |

`sandbox-exec` refuses the loopback connect, so it is the strongest mode that passes its probe, and the smoke prints and uses `network-off: sandbox-exec`. `unshare -rn` is not installed here, so it drops out at spawn. The Node preload guard connects to loopback by design, so it never passes the loopback criterion and stays the labelled fallback, `network-off: node-guard (node children only)`. The guard also refuses `dns.lookup` and `dns.promises.lookup` for a non-loopback name with `ERR_NETWORK_DENIED`, and allows a loopback address.

### Verification log

Read on Darwin 27.2.0, Node v26.13.0, from the worktree root, on the final tree.

| Command | Result |
|---------|--------|
| `npx vitest run tests/recipe-smoke.vitest.ts` | 10 passed, 0 failed, exit 0, `network-off: sandbox-exec`, 72.96 s |
| `npx vitest run tests/recipe-smoke.vitest.ts -t 'runs every recipe'` | 7 passed, 3 skipped, 0 failed, exit 0 |
| `npx vitest run tests/acceptance.vitest.ts tests/bot-check.vitest.ts tests/cli-golden-output.vitest.ts` | 3 files passed, 111 passed, 0 failed, exit 0 |
| The five targeted files together | 5 files passed, 156 passed, 0 failed, exit 0 |
| `npx vitest run tests/acceptance.vitest.ts -t 'preview'` | 1 passed, 19 skipped, 0 failed, exit 0 |
| `npm --prefix $R run typecheck` | exit 0, no diagnostics |
| Ten consecutive smoke runs | 10 passed and 0 failed each, exit 0 each, 33.14 s to 99.62 s |

### Before-change counts

`git archive HEAD` into a temp folder, with the dependency roots linked and the two new test files copied in, run against the unmodified CLI and runner.

| State | `tests/recipe-smoke.vitest.ts` | `tests/acceptance.vitest.ts` |
|-------|-------------------------------|------------------------------|
| Files absent, as HEAD ships | exit 1, no test file to run | exit 1, no test file to run |
| Files copied in | 10 passed, 0 failed, exit 0 | 7 failed and 13 passed, exit 1 |

The acceptance failures are the CLI and runner cases: the unmodified `bots.cjs` refuses `--acceptance` as an unknown option and prints no cost line. The smoke passes at HEAD because it proves behaviour the base commit already had, and its own before-change failure is the file's absence, as `acceptance-criteria.md` records.

Two facts the smoke depends on. `sandbox-exec` denies loopback as well as non-loopback egress here, so a run child under it holds no socket at all, and the runtime's only loopback listeners belong to the channel and intake servers, which a manual run never starts. Node hands `net.Socket.prototype.connect` its arguments already normalised as one array, so a guard that reads only the first argument never sees the host.

### Deviations and findings

| Item | Note |
|------|------|
| Smoke file | The research scoped rank 12 to `recipe-gate.vitest.ts` and the test support. The plan uses a new `recipe-smoke.vitest.ts` instead, so the deep-loop track's edit of the gate's `SHIPPED` list cannot conflict with it. |
| Runtime change | The research said rank 12 needs no new `runtime/lib` seam, which holds. Rank 13 does need one: an optional prompt on the manual request, at the queued-prompt line in `runner.ts`. |
| `/doctor:bots` | The research named `/doctor:bots` or `bots run` as the runner of a stub. `/doctor:bots` stays read-only, so it only checks the stub's shape. |
| Probe harness | The loopback listener must swallow its own socket errors, or the control connect kills it and every later mode reports a refused connect that the mode did not cause. |
<!-- /ANCHOR:log -->
