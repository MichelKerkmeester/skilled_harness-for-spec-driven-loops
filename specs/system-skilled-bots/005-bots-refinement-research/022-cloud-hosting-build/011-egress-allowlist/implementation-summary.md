---
title: "Implementation Summary: Phase 11: egress-allowlist"
description: "A loopback CONNECT proxy in the gateway service now allows executor children to reach only listed host names and ports, sets the proxy variables behind egress.enforce, and records every refusal in the run record."
trigger_phrases:
  - "egress allowlist summary"
  - "connect proxy run record"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/011-egress-allowlist"
    last_updated_at: "2026-12-16T12:00:00Z"
    last_updated_by: "build-753-r022-011"
    recent_action: "Built and verified the egress allowlist phase"
    next_safe_action: "Coordinator review and merge"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/egress.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/gateway.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/egress.vitest.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-011"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 011-egress-allowlist |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

## Executive Summary

Executor runs now reach only the domains the operator listed: a loopback CONNECT proxy in the kept-alive gateway service tunnels listed hosts and ports, answers 403 to anything else, and writes each refusal to the run record's `evidence.egressRefusals`. With `egress.enforce` on, every local executor child gets `HTTPS_PROXY`, `HTTP_PROXY` and a loopback `NO_PROXY`; with it off, none of the three reaches the child. The allowlist combines `bots/config.json` `egress.allow`, a bot's own `egress.allow` in BOT.md, and the always-included model API and GitHub hosts. Both files are covered by the existing approval digest, so a run that widens its own allowlist drifts the approval and is refused `definition-drifted`.

---

<!-- ANCHOR:what-built -->
## What Was Built

### The CONNECT proxy and matcher

`lib/egress.ts` starts a `node:http` CONNECT proxy on `127.0.0.1` only; any other bind address is refused `egress-bind-refused`. Matching is exact, with a suffix wildcard only when written `*.example.com`; a plain host entry never opens its subdomains. Entries may carry a port (`host:port`), and exact hosts and ports are hash sets, so a thousand-entry list stays a set lookup. Every allowlist includes `api.anthropic.com`, `api.openai.com`, `github.com`, `api.github.com`, `codeload.github.com`, `objects.githubusercontent.com` and `raw.githubusercontent.com`.

The proxy parses `CONNECT host:port`: a request with no port gets 400, a non-listed host gets 403, an unreachable allowed upstream gets 502. Allowed CONNECTs are tunnelled untouched with TLS never intercepted. A refusal carries `{host, port, at}` and the run id when the request carried a per-run token, is passed to an `onRefusal` callback, and is appended to the run's JSONL refusal file.

Each run's proxy token is a 256-bit value stored under the identity's egress token folder by digest, holding the run id, allowlist and refusal file path; the token is placed as Basic credentials in the proxy URL and revoked when the run ends. A missing, unknown, changed or expired token gets 407. The gateway service reads the token folder by default; a fixed allowlist option serves tests and single-purpose use.

### Gateway service

`startGateway` starts the egress proxy beside the HTTP gateway on a free loopback port (or `proxyPort` when given), records `proxyPort` in the endpoint file, returns `proxyPort` and `proxyUrl` on the running gateway, and closes both together. `gatewayProxyUrl` reads the endpoint file for the runner; a missing endpoint refuses an enforced run rather than opening a direct path.

### Dispatch and child environment

`dispatchHeadless` takes an optional `egress` switch (`{enforce, proxyUrl}`). When enforce is on and a loopback proxy URL is known, `HTTPS_PROXY` and `HTTP_PROXY` are set to that URL and `NO_PROXY` to `127.0.0.1,localhost,::1`. The deep-loop environment filter drops proxy keys, so the child is launched through `/usr/bin/env` with the three assignments; when enforce is off or absent the wrapper is absent and the child inherits none of the proxy keys. An enforced run with no loopback proxy URL is refused `egress-unavailable` before any child is spawned; the run folder and precheck already exist by then. Delegated vendor children keep their own environment, are not routed through the proxy, and the runner mints no egress token for them.

### Config, definition and approval

`bots/config.json` gains an optional `egress` block with `enforce` (boolean, default false) and `allow` (list of valid host entries); unknown keys and malformed entries are refused by name. A BOT.md gains its own `egress: {allow: [...]}` block. Because the existing approval digest hashes BOT.md and `bots/config.json`, editing either allowlist drifts the approval; an unattended run is refused `definition-drifted` naming the file.

### Run record and runner

`EvidenceLocations` gains an optional `egressRefusals` array, validated as host, port (1-65535), time and optional run id. When `egress.enforce` is on, the runner builds the combined allowlist, mints a per-run proxy token with the run folder's refusal file, passes the proxy URL to dispatch, revokes the token in the dispatch `finally`, and `buildRecord` reads the refusal file into `evidence.egressRefusals`. With enforcement on and no gateway proxy endpoint, the run ends `egress-unavailable` with no child started.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/egress.ts` | Created | Matcher, CONNECT proxy, per-run tokens, child env, refusal evidence |
| `.skilled/skills/system-skilled-bots/runtime/lib/gateway.ts` | Modified | Start/close proxy with gateway; endpoint `proxyPort`; `gatewayProxyUrl` |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modified | Enforced proxy env wrapper and `egress-unavailable` refusal |
| `.skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts` | Modified | `egress.enforce` and `egress.allow` block with refusals |
| `.skilled/skills/system-skilled-bots/runtime/lib/definition.ts` | Modified | Per-bot `egress.allow` parsing and refusals |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts` | Modified | Optional `evidence.egressRefusals` validation |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | Mints/revokes proxy token; records refusals into the run record |
| `.skilled/skills/system-skilled-bots/runtime/tests/egress.vitest.ts` | Created | 19 matcher, proxy, gateway, config, drift, env and end-to-end cases |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Modified | Section 3.13 allowlist, advisory caveat and nftables owner-match recipe |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Built in the assigned worktree `753-r022-011`. The baseline ran before any edit: the three existing required suites passed 98 tests. The new `tests/egress.vitest.ts` was written first and failed with `Cannot find module '../lib/egress.js'`; each implementation piece followed until the full required set passed.

Verification on the final state:

- `npx vitest run tests/egress.vitest.ts --no-coverage`: 1 file passed, 19 tests passed, 0 failed, exit 0.
- `npx vitest run tests/egress.vitest.ts tests/gateway.vitest.ts tests/dispatch.vitest.ts tests/repo-config.vitest.ts --no-coverage`: 4 files passed, 117 tests passed, 0 failed, exit 0.
- `npm run typecheck`: exit 0, no diagnostics.
- `rg -n -e 'nftables' -e 'ignore' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`: 3 matching lines.
- `rg -n "Proxy support" .../goal.md`: 3 matching lines, all five executor kinds listed with UNKNOWN/advisory proxy support.
- CHK-013 and CHK-030 greps over the diff printed nothing; CHK-011 matched only the `+++ b/specs/.../022-.../goal.md` diff header from the required phase-doc edit, and new files were grepped directly with no match.

No whole-suite vitest run was performed because the dispatched worker bans whole-suite runs.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions (Implementation)

| Decision | Why |
|----------|-----|
| Proxy runs inside the gateway service on its own free loopback port | Reuses the kept-alive service and its lifecycle while keeping gateway and proxy listeners separate |
| Per-run proxy token resolves allowlist and refusal file | One shared proxy serves every bot without cross-opening one bot's list to another; revocation closes the path at run end |
| Child receives proxy variables via `/usr/bin/env` wrapper | The deep-loop env filter drops proxy keys and its caller-key namespace is outside this phase's write paths; the wrapper sets them on the spawned process alone |
| Always-included hosts are compiled into every allowlist | An empty list with enforce on still lets a run reach its model API and GitHub hosts |
| Refusals stored as JSONL in the run folder then read by the runner | The proxy is in the gateway process while the record is written by the runner; the file bridges them and survives a runner restart |
| `egress.enforce` refuses before any child when no proxy endpoint exists | No direct fallback path; matches the spec risk mitigation |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification Results

| Check | Result |
|-------|--------|
| Baseline before edits (named required files) | 3 files, 98 passed, 0 failed, exit 0 |
| `tests/egress.vitest.ts` | 19 passed, 0 failed, exit 0 |
| Required combined run (`egress`, `gateway`, `dispatch`, `repo-config`) | 4 files, 117 passed, 0 failed, exit 0 |
| `npm run typecheck` | exit 0 |
| After review-3 | `egress`, `run-record`, `runner`, `gateway`: 4 files, 183 passed, 0 failed, exit 0; typecheck exit 0. The sweeper now skips a token file over its 64 KiB read bound or a short read instead of deleting it; the new large-token test fails on the previous library |
| AC-005 grep | 3 matching lines in `INSTALL-GUIDE.md` |
| T002 grep | 3 matching lines in `goal.md` |
| CHK-011 / CHK-013 / CHK-030 | No added code/comment match; CHK-011 only diff header; CHK-013 and CHK-030 no output |

### NFR Achievement

| NFR | Target | Result |
|-----|--------|--------|
| NFR-P01 | Proxy adds under 10 ms on loopback | Not separately timed; tunnel is a direct loopback pipe with no buffering beyond socket piping |
| NFR-S01 | Proxy binds only 127.0.0.1; exact hosts, wildcard only `*.example.com` | Bind and matcher cases pass |
| NFR-R01 | Proxy restart refuses new connections, never direct | Managed by gateway close/start; enforced dispatch refuses when endpoint/proxy missing |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **`USER-GUIDE.md` key count is stale.** The coordinator added the `egress.allow` pointer for CHK-041. The guide's sentences that call the `BOT.md` key set 25 names were already behind the code before this phase (the set holds 33 with `egress`) and are left for a docs pass.
2. **Whole bots suite not run.** The worker brief bans whole-suite vitest runs. The four required files passed 117 tests, and the type check passed; the coordinator's merge gate runs the whole suite.
3. **Proxy variables are advisory for tools that ignore them.** The guide names the nftables owner-match recipe as the host-level boundary for the VM executor account; bots does not apply it.
4. **Per-run proxy tokens live under the state root.** Like the gateway token table, their integrity depends on the state root staying outside a run's writable sandbox.
5. **The proxy only handles CONNECT.** Plain HTTP absolute-form proxy requests get 405; the spec covers CONNECT only.
6. **Refusal evidence is capped.** The refusal file stops growing at 1 MiB, a line over 1 KiB is dropped, and a read returns at most 1000 refusals, so a flood of refused CONNECTs is recorded only up to the cap. The file lives beside the proxy tokens, under `<identity state>/egress/refusals/<runId>.jsonl`, not in the run folder, so its integrity is the token table's (limitation 4). A symlink or non-regular file there is refused and the record carries `evidence.egressRefusalsTampered: true`. One file is kept per refused run and nothing sweeps them yet: run-folder retention does not reach the state root, so on an always-on host they grow by up to 1 MiB per refused run until retention is extended to them (review-3 R3-002, accepted as a residual).
7. **The proxy token assumes one trusted account.** It reaches the child through a `/usr/bin/env` wrapper, so it sits in the process table until that wrapper starts the child and in the child's environment for the run. The INSTALL-GUIDE states the assumption.
<!-- /ANCHOR:limitations -->

---

## Deviations from Plan

| Planned | Built | Why |
|---------|-------|-----|
| Files list in spec.md | Also modified `definition.ts`, `run-record.ts` and `runner.ts` | Tasks T006 names `definition.ts`; run-record/runner are needed to store and read refusals in the run record evidence as the spec's deliverables require |
| `USER-GUIDE.md` check (CHK-041) | Added by the coordinator after the worker run | Worker allowed write paths excluded `USER-GUIDE.md` |
| Whole-suite gates (T001, T008) | Named required test files plus typecheck | Worker brief bans whole-suite runs; baseline and final counts recorded for the required files |
| Fixed proxy port | Free loopback port recorded in endpoint file; `EGRESS_PORT` constant exported | Avoids test/worktree collisions while keeping the endpoint discoverable by the runner |
| Child env set directly through deep-loop env | `/usr/bin/env` wrapper in `dispatch.ts` | Deep-loop filter drops proxy keys and its caller-key regex is outside allowed write paths |
| Review fix round | The proxy survives client resets on refusal paths, bounds and hardens refusal evidence, rejects empty-label hosts, closes established tunnels when their token is revoked or expires, never writes 502 into an established tunnel, validates the endpoint port, revokes a minted token on any throw, sweeps expired token files, and mints none for a delegated run | The adversarial review found two P1 and nine P2 defects; the operator chose to scope delegated runs out of REQ-003 and to keep the argv token and a same-account guide recipe |
| Second review round | The token sweeper judges only final token files, deletes nothing it could not read and never throws into a run; refusal evidence moved beside the tokens with a tamper flag; the guide shows how to extract the gateway cgroup path | The re-review found three P2 defects |
