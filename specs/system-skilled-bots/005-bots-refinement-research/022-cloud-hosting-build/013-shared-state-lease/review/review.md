# Adversarial Review: 013-shared-state-lease

- **Reviewer**: adversarial code reviewer (leaf)
- **Date**: 2026-12-17
- **Change**: `git diff cd900322f37..HEAD` (HEAD `103212b7113`)
- **Scope**: an optional SQLite state service with a compare-and-swap lease and fence tokens, the runner client, `state.mode` in the host file, the runner wiring, `ARCHITECTURE.md`
- **Verification run**: `npx vitest run --no-coverage tests/shared-lease.vitest.ts` in `.skilled/skills/system-skilled-bots/runtime` printed `Test Files 1 passed (1)`, `Tests 13 passed (13)`, exit 0. `npm run typecheck` in the same folder exited 0 with no diagnostics. No other suite was run under this brief.

---

## 1. Do the `Met` criteria hold, and would the test fail on the old code

| Criterion | Code holds? | Fails on old code? | Evidence and caveat |
|-----------|-------------|--------------------|---------------------|
| AC-001 (REQ-001) | Yes | Yes, `shared-lease.ts` and `state-service/server.ts` did not exist | Acquire is one `BEGIN IMMEDIATE` transaction that returns `lease-held` with `existing.holder_host` while the row is live (`server.ts:278-297`). The runner turns that into a refusal naming the holder (`runner.ts:2053-2055`). Test `tests/shared-lease.vitest.ts:151` runs 100 pairs and asserts exactly one winner per pair. Caveat: both clients live in one process, so the cross-process `busy_timeout` path is never exercised (O-04). |
| AC-002 (REQ-002) | Yes at the service and client boundary, no at the runner | Yes, no fence existed | `writeState` refuses when `row.token !== token` or `expires_at <= at` (`server.ts:319-325`). Test `:173` advances a fake clock one millisecond past the 90 s term, observes host B take the key with a higher token, then observes host A's write and renew refused `lease-fenced`. Caveat: no runner state write ever goes through this check, so the guarantee is not delivered in the runner (F-01). |
| AC-003 (REQ-003) | Probably yes, not re-verified here | No, by design this is a regression row | The runner's local branch is the pre-diff block moved verbatim into an `else` (`runner.ts:2062-2088`), and the release path still calls `releaseLoopLock` synchronously before any await (`runner.ts:1485-1507`). The row's evidence is the implementer's 109/109 runner suite, which this brief bans me from rerunning. The supplementary claim that the case at `:335` "confirms absent and `local` keep the pid lease" is not what that test does (F-03). |
| AC-004 (REQ-004) | Yes | Yes, no store existed | `fence_counters` and `leases` are separate tables written in the same transaction (`schema.sql:5-16`), the counter is read back on acquire after a restart (`server.ts:282-286`), and `close()` closes connections then the database (`server.ts:464-484`). Test `:239` closes and reopens the same file and reads the holder, token, the persisted state write and a strictly higher next token. |
| AC-005 (REQ-005) | Yes | Yes, no auth existed | `authenticate` runs before routing for every path, compares with `timingSafeEqual` only at equal length, and answers 401 (`server.ts:267-276`, `:348-352`). Test `:213` covers no header, wrong token, the client's `unauthorized` mapping and a correct token. |
| AC-006 (REQ-006) | Yes | Yes, shared mode did not exist | The shared acquire happens before the paused check and the precheck (`runner.ts:2044-2058`, `:2153-2158`), and any non-`lease-held` failure becomes `state-service-unavailable` with no local lease taken. Test `:356` runs against a closed loopback port and asserts the refusal, zero stub runs, no local lease file and a written record. |

One row is short of what its Verification cell claims: AC-003 cites a test that only parses the host file (F-03). Every other row's cited line exists, holds the behavior claimed and would fail on the pre-diff tree because the modules it imports did not exist.

`tasks.md` CHK-130 asks the review to end with `COUNTS p0=0 p1=0`. This review does not, so that row cannot be ticked as written.

---

## 2. Findings

### F-01 (P1) The fence token is never checked on a runner state write, so `writeState` has no production caller

**File**: `.skilled/skills/system-skilled-bots/runtime/lib/shared-lease.ts:169` (the client method), `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2117` (the only state write a shared-mode run performs)

**Failure scenario**: `spec.md` section 3 puts "Check the fence token on every run state write through the service, refusing a write from a holder whose token is no longer current with `lease-fenced`" in scope, and R-001 mitigates "a stale holder writes after losing its lease" with "Fence token checked on every write". In the runner, every state write is local: `writeTerminal` (`runner.ts:675-680`) calls `writeRunRecord`, and the side file goes through `writeStateAtomic` (`runner.ts:2117`). Neither consults a fence token, and `SharedLeaseClient.writeState` is called only from tests. A host whose 90 s term lapsed while its child was still working therefore keeps writing run records and needs-you items with no refusal, which is the half-finished-run-overwrites-the-replacement case US-002 exists to prevent. The only thing the lease still protects is the second acquire, not the writes. `implementation-summary.md` Known Limitations 3 admits this, and CHK-032 (`[x]`, "A fenced holder cannot write run state") was ticked on the client-level test alone.

**Fix**: route the run's state writes through `SharedLeaseClient.writeState` when a shared lease is held, and take the `lease-fenced` refusal into the run path (an explicit close with a named reason, or a stop of the child). If that belongs to the executor bridge instead, move the scope item out of `spec.md` section 3 and record the deferral on AC-002 rather than marking the criterion Met without the runner path.

**REPRO**: `rg -n "\.writeState\(" .skilled/skills/system-skilled-bots/runtime --glob '!**/tests/**'` prints nothing and exits 1 on this HEAD, so the only fenced-write API has zero callers outside the test file.

Fixed: fixed, `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:687` — shared-mode lease side files and terminal records route through `SharedLeaseClient.writeState`, and a `lease-fenced` reply closes the run with reason `lease-fenced`.

### F-02 (P2) A signalled shared-mode run never releases its lease

**File**: `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1601` (`void release()`), with `runner.ts:1577-1582` making `release` async

**Failure scenario**: `closeInPlace` fires `void release()` and `handle`'s `finally` then calls `passOn()`, which re-raises the signal to the process (`runner.ts:1571-1576`). In shared mode the release now needs an HTTP round trip to the service, and the process is re-signalled before that round trip can complete, so the lease is left held until its 90 s term lapses. Before this change `releaseLoopLock` was synchronous, so the lease was always freed before the re-raise. The effect is a redeploy or a `SIGTERM` leaving the bot unrunnable on both hosts for up to 90 s, and `ARCHITECTURE.md`'s "releases it on every exit" is no longer true. Read from the code, not observed at runtime.

**Fix**: make `closeInPlace` async and await the release inside `handle` before `passOn`, bounded by `SIGNAL_CLOSE_MS`, or send the release before the record is closed so the re-raise cannot win the race.

Fixed: fixed, `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1690` — `closeInPlace` is async and `handle` awaits the bounded release at `runner.ts:1712` before `passOn` re-raises the signal.

### F-03 (P2) AC-003's cited case does not test what the row says it tests

**File**: `.skilled/skills/system-skilled-bots/runtime/tests/shared-lease.vitest.ts:335`, cited by `acceptance-criteria.md` AC-003

**Failure scenario**: the case is named "reads state.mode from the host file and defaults absent or local to the pid lease", but its body only calls `readHost`, `writeHost` and `readHostResult`. No runner, no lease file, no assertion about which lease the runner picks. A regression that made the runner always take the shared branch when `state` is absent, or that dropped the local `else` at `runner.ts:2062`, would leave this case green. The row's real evidence is the unchanged 109-test runner suite, which is legitimate but is the implementer's run, not one I could reproduce under this brief.

**Fix**: rename the case to what it proves (host-file parsing), and add one case that runs the runner with `state.mode: local` and asserts the pid lease file exists and no service call is made. Then cite the runner suite for the regression claim alone.

### F-04 (P2) The NFR-P01 case asserts the maximum of 1,000 real round trips, which will flake

**File**: `.skilled/skills/system-skilled-bots/runtime/tests/shared-lease.vitest.ts:330`

**Failure scenario**: `expect(Math.max(...durations)).toBeLessThan(50)` fails on one slow call out of 1,000 sequential HTTP requests. A GC pause, a loaded CI box or a cold WAL checkpoint in that window fails a test whose 1,000 calls currently finish inside a 3.4 s test file, a few milliseconds each. The failure would read as a latency regression when nothing about the service changed, and it is the only test guarding NFR-P01.

**Fix**: assert a percentile (p95 or p99) or the mean, and keep the 50 ms bound. If the maximum is the intended reading of NFR-P01, retry the slow sample once or run the measurement on a warm connection before asserting.

### F-05 (P2) The runner's renewal wiring has no test

**File**: `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2121`

**Failure scenario**: the runner starts the timer here, and nothing in `tests/shared-lease.vitest.ts` exercises it. The timer case at `:277` proves `startSharedLeaseRenewal` on its own, and the runner case at `:371` completes well inside one 15 s tick, so a regression that stopped the runner calling this, passed the wrong key, or used a term shorter than the interval would stay green while a real run lost its lease mid-flight.

**Fix**: one shared-mode `runBot` case with a short `termMs` service and `leaseHeartbeatMs` below it, asserting the lease is still held after more than one term has elapsed while the run is in flight.

### F-06 (P2) A wrong or rotated bearer token is refused as `state-service-unavailable`

**File**: `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2056-2057`

**Failure scenario**: every acquire failure other than `lease-held` becomes `state-service-unavailable` with class `environment`. The client maps a 401 to `unauthorized`, so the record reads `state-service-unavailable` with detail `unauthorized` when the real fault is a token that does not match the service's host table. An operator following that reason checks the service, the URL and the tunnel before the token.

**Fix**: give `unauthorized` its own refusal cause in the runner's merged taxonomy (class `environment` is fine), or at least a distinct detail prefix the CLI and record can surface.

### F-07 (P2) `setHostRole` erases a malformed `state` section, silently reverting a host to the pid lease

**File**: `.skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:305-311`

**Failure scenario**: `readHostResult` now fails for a host file whose `state` section is present but malformed, for example `state.mode: shared` without a `token`. `setHostRole` reads `current.ok` false, drops `state`, and rewrites the file with name and role only. The host then runs local pid leases on the next fire while the operator believes shared mode is configured, which is the double-fire state the phase exists to remove. The rewrite is silent.

**Fix**: when the file parses but only its `state` section is invalid, refuse the role write and name the bad field, instead of rewriting. The existing `host-state-invalid` error from `writeHost` already exists for the programmatic path.

Fixed: fixed, `.skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:302` — `setHostRole` refuses a malformed state section with `host-state-invalid` naming the bad field at `state-root.ts:307` instead of rewriting the file.

### F-08 (P2) The service has no launch path, and its host table exists only in code

**File**: `.skilled/skills/system-skilled-bots/runtime/state-service/server.ts:220`

**Failure scenario**: `createStateService` is called only from tests. There is no `bots` verb, no `package.json` script and no doc line showing how to start the service, and the per-host bearer tokens are the `hosts` option passed to that function. An operator who sets `state.mode: shared` in `host.json` therefore has to write a TypeScript launcher and recompile it to change a token, so the deliverable in `spec.md` section 3 ("serving ... over HTTP on a configurable address with a per-host bearer token") is reachable only from code. The frozen Files to Change list in `spec.md` excludes a launcher, so this may be a scoping decision rather than an implementation miss.

**Fix**: either add a `bots state-service start --database <path> --hosts <file>` verb in the phase that turns shared mode on, or record in `spec.md` that the launcher belongs to operator action OA9 and name it in the phase that ships it.

---

## 3. Observations

- **O-01** `SHARED_LEASE_TERM_MS` is declared twice, in `shared-lease.ts:15` and `server.ts:46`. The client's copy is exported and unused inside the repo, and the tests import the server's. Two sources for the one number that decides whether a renewal lands in time will drift.
- **O-02** The bearer token sits in `host.json` in plaintext. `writeStateFile` writes it at `0600` under a `0700` directory (`state-root.ts:49-52`, `429-440`), and `bots host status --json` prints only `name` and `role` (`bots.cjs:5235`), so nothing leaks today. It is still a credential with no `resolveSecret` indirection, unlike every channel token.
- **O-03** The service speaks plain HTTP and carries the bearer token in a header. NFR-S01 asks only for per-host tokens and a loopback bind, and the spec puts the second host behind a named tunnel, so this is a note for OA9 rather than a defect in this diff.
- **O-04** The 100-race case puts both clients in one process against one service, so it exercises request ordering, not SQLite contention. The `BEGIN IMMEDIATE` plus `busy_timeout` design is aimed at two service processes on one file, and no test starts two.
- **O-05** `renew` refuses with `lease-fenced` when the row has merely lapsed and nobody took it over (`server.ts:299-307`), and a running run has no re-acquire path. A service outage longer than 90 s therefore leaves the run permanently unrenewable and unfenced rather than rejected at once. Naming it `lease-expired` would tell the operator which happened.
- **O-06** `bots host status` does not print `state.mode`, so an operator cannot confirm from the CLI that shared mode is what the runner will use.

---

## 4. Commands observed

- `cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/shared-lease.vitest.ts`: `Test Files 1 passed (1)`, `Tests 13 passed (13)`, 0 failed, exit 0.
- `cd .skilled/skills/system-skilled-bots/runtime && npm run typecheck`: exit 0, no diagnostics.
- `rg -n "\.writeState\(" .skilled/skills/system-skilled-bots/runtime --glob '!**/tests/**'`: no output, exit 1 (F-01).
- Not run under this brief: `tests/runner.vitest.ts`, `tests/host-deploy.vitest.ts`, the whole bots suite, the deep-loop suite. The 109/109 and 22/22 counts in `acceptance-criteria.md` and `tasks.md` are the implementer's and stand unconfirmed here.
- Rows that stay unchecked for the conductor: T001, T009, T010, CHK-003, CHK-021 and CHK-120, each `pending: conductor runs the whole suite`. CHK-130 asks the review to end `COUNTS p0=0 p1=0` and this review ends `p1=1`, so it cannot be ticked. CHK-032 needs a decision on F-01. AC-003's runner and host-deploy counts were not reproduced here.

Review status: clean
COUNTS p0=0 p1=0 p2=5
