SUMMARY

The bots runtime has substantial, valuable integration coverage, but its default test run spends too much effort on repeated process startup, stress testing and performance measurement. The strongest opportunities are the 50-round drain race, the lease contention loops, repeated Git initialization and performance budgets mixed into functional suites. Most safety-layer regression tests deserve to stay, although two have assertions that can pass without exercising the intended failure. I found 148 Vitest files containing 86,772 lines and 3,217 direct `it()` declarations. I did not run Vitest, so all runtime savings below are ESTIMATED.

The requested uncommitted diff was empty. Both `git diff --stat -- '*.vitest.ts'` and the comparison against HEAD returned no changes. I recovered and reviewed the six matching safety-layer changes from `HEAD~5..HEAD`. Their correspondence to the requested changes is supported by `implementation-summary.md:58–66` in the supplied spec folder.

FINDINGS

1. P1 — The drain race performs 100 driver starts and 50 executor runs by default.

Evidence: race.vitest.ts:52–57,99–140.

The test runs 50 rounds with two competing child processes per round. It verifies that every request produces exactly one execution and requires reported lost claims in more than half the rounds.

The exactly-once invariant is essential. The statistical frequency of a losing claimant is sensitive to scheduling, machine load and filesystem speed.

Keep a synchronized two-process contention test in the default suite. Use a stronger rendezvous immediately before acquisition and run three to five rounds. Preserve the 50-round version in a stress command.

ESTIMATED saving: 90–94 driver starts, 45–47 executor starts and roughly 10–40 seconds of cumulative execution. Zero behavioral scenarios removed.

2. P1 — Lease contention consumes approximately nine seconds of deliberate busy looping.

Evidence: lease-refresh-window.vitest.ts:29,39–51,75,94–112,118–124.

The parent repeatedly attempts acquisition for four seconds. The spawned holder continuously refreshes for 4.5 seconds. Both scenarios repeat this arrangement, including the deliberately aged lease.

The test also requires more than 100 acquisition attempts and ten refreshes. Those counts are throughput-dependent.

Retain both fresh and aged lease scenarios. Replace the duration-driven loops with a synchronized bounded number of overlapping refresh/acquisition attempts. Keep a generous deadline solely to detect hangs. Preserve the longer stress variant separately.

ESTIMATED saving: 6–8 seconds and substantial CPU/filesystem contention. Zero scenarios removed.

3. P1 — Performance measurements are distributed across functional projects despite the dedicated timing project.

Evidence: vitest.config.ts:8–16,43,69–93.

The configuration isolates only spend-window-timing. Other performance checks remain in the light and process projects.

The most expensive examples are:

- shared-lease.vitest.ts:327–347 measures the 99th percentile over 500 acquisitions and 500 renewals.
- gateway.vitest.ts:427–439 performs 100 direct HTTP calls and 100 routed calls.
- sandbox.vitest.ts:409–415 measures an entire sandbox dispatch against three seconds.
- spend-window-timing.vitest.ts:41–105 writes 5,000 records and 1,000 ledger files before taking the best of five CPU measurements.
- runner.vitest.ts:257–267 measures pre-dispatch overhead.

Additional timing assertions occur in action-kind.vitest.ts:130–143, channel-imessage.vitest.ts:534–548, channel-sms.vitest.ts:281, conversation.vitest.ts:754–758, cron-translator.vitest.ts:77–80, fixture-candidate.vitest.ts:387–399, run-cost.vitest.ts:209–219, seatbelt.vitest.ts:591–606 and slot-lister.vitest.ts:115–117.

Create an opt-in performance project or script. Keep deterministic correctness assertions in the default suite. Run performance budgets serially on a controlled machine, recording the distribution and a baseline.

The sandbox measurement also needs correction. Its title claims incremental overhead over a host run, but it never measures a host run.

Keep operational deadlines that detect hangs, missed acknowledgements or unbounded processing. Injection-scan.vitest.ts:51–57 and tool-result-scan.vitest.ts:248–254 exercise adversarial input sizes and deserve a functional large-input check even if their tight throughput thresholds move.

ESTIMATED saving: 12–16 default performance cases moved, at least 1,200 HTTP calls and 6,000 fixture writes avoided. Roughly 3–15 seconds. The larger benefit is fewer load-dependent failures.

4. P1 — The new bridge fencing test can pass when the competing bridge claims nothing.

Evidence: bridge.vitest.ts:559–598, especially 583–589.

After advancing the clock, the test asserts that `taken.ok` is true. It then returns if `taken.value` is null.

A successful empty claim therefore skips the assertions about the claimed run ID, abort latency, fenced result and local record. It can also leave the original execution outstanding.

Require a non-null claim before continuing. Ensure the running bridge settles or is explicitly cleaned up if an assertion fails.

Keep the real competing claim and local record check. They establish that bridge-level fencing reaches the runner.

ESTIMATED saving: zero tests and negligible normal runtime. This is a material improvement in regression detection and failure cleanup.

5. P1 — The new shared-lease first-write failure test can succeed for the wrong failure.

Evidence: shared-lease.vitest.ts:42–54,530–583 and existing unreachable-service coverage at 381–395.

The test constructs a second HTTP server, buffers each request, copies headers, forwards traffic and returns 503 for `/v1/write`. Its final assertions check `state-service-unavailable` and zero executor starts.

A failure before the first write can satisfy those same assertions. The proxy even converts unrelated forwarding exceptions into a 502 response.

Record successful acquisition and count intercepted writes. Require a successful acquisition followed by the expected write refusal. Prefer a narrowly scoped service fault injection mechanism if the existing service supports one. Otherwise, retain the proxy and reduce its responsibilities.

This test protects a different failure stage from the unreachable-service test and should stay.

ESTIMATED saving: 25–45 lines and one extra listening server if a suitable fault injection mechanism exists. Runtime saving UNKNOWN. The primary gain is a trustworthy failure condition.

6. P1 — Repeated Git initialization remains a significant cost outside the runner fixture.

Evidence: support.ts:48–56,70–71, runner-support.ts:49–86, status-support.ts:47–85, installer.vitest.ts:177–182 and first-run-setup.vitest.ts:206–544.

`botWorld()` already builds a committed repository template once per file and copies it into isolated directories. This is a sound optimization.

`tempRepo()` still invokes real Git for every call. `statusWorld()` creates a Git-backed Skilled tree, and `statusCheckout()` creates another repository. Installer and first-run setup repeatedly construct them.

Extend the existing template technique to empty repositories and commonly repeated ignored Skilled trees. Apply origin configuration separately. Preserve fresh directories, independent Git metadata and isolated environments.

Do not share a mutable checkout between tests or replace actual Git in tests exercising Git behavior.

ESTIMATED saving: tens to hundreds of Git invocations across the suite and roughly 5–30 seconds of cumulative execution. Actual savings depend on Git startup and filesystem copy costs.

7. P1 — The shared-lease suite has load tests embedded in ordinary correctness tests.

Evidence: shared-lease.vitest.ts:136–146,165–185,327–347.

The suite acquires 1,000 distinct leases in sequence, performs 100 two-host races and separately benchmarks another 1,000 calls.

The important contracts are independent keys, token initialization, single-winner acquisition and correct reporting of the losing holder. A thousand keys and 100 races add stress confidence but little new functional coverage.

Use a handful of distinct keys and five synchronized races by default. Preserve the maximum-input and extended race scenarios in the stress run.

ESTIMATED saving: approximately 1,180 service calls beyond the separate performance-budget change. Roughly 1–8 seconds. Zero functional scenarios removed.

8. P1 — Fixed sleeps in heartbeat and output-control tests spend time without establishing the relevant event.

Evidence: lease-heartbeat.vitest.ts:42–69,73–98, run-control.vitest.ts:184–216 and runner-support.ts:209–216.

The heartbeat test runs a sleeping child for three seconds while collecting timestamps every 50 ms. It needs three distinct heartbeat observations with a 200 ms heartbeat interval.

The output-control tests wait 600 ms after a working row appears. A working row does not establish that the child has written the intended number of bytes or that the ceiling poll has examined them.

Use a controllable child that exits when the required heartbeat count has been observed. For output limits, wait for the intended log size and a confirmed subsequent poll. Use fake time for isolated arithmetic and scheduling logic.

ESTIMATED saving: 2–5 seconds, with stronger evidence that the one-byte boundary was exercised.

9. P1 — The new gateway concurrency regression uses a delay to manufacture overlap.

Evidence: gateway.vitest.ts:103–145,284–330,359–380,619–653.

The new settled-spend test adds a 400 ms upstream delay. Related cases use 400 ms and 600 ms delays.

The settled-spend case is genuinely distinct from concurrent calls against an initially empty ledger. It catches an error in calculating available headroom after previous spending.

Replace the artificial delay with a deferred upstream response. Observe the first admitted call, submit the competing call, confirm its refusal and release the first response in cleanup.

Use the same controllable upstream mechanism for the cut-off and unsettled-call tests where applicable.

ESTIMATED saving: approximately 0.4–1.4 seconds of configured delays, depending on how quickly the existing tests abort. Zero cases removed.

10. P2 — The new sandbox start-report test repeats two existing dispatch scenarios.

Evidence: sandbox.vitest.ts:348–408,418–470.

The existing stdout/activity test already creates a fake sandbox, runs the same executor prompt, observes activity and verifies cleanup. The existing egress test already exercises refusal before dispatch.

The new test repeats both setups to establish that `onCommitted` fires exactly once before activity and never during refusal.

Add those assertions to the existing successful dispatch and egress refusal cases. Keep the ordering assertion and the zero-callback negative control.

ESTIMATED saving: one test, two dispatch attempts, one sandbox fixture and approximately 40–50 lines. Roughly 0.2–1 second.

11. P2 — The new sandbox approved-config test does not directly establish where execution occurred.

Evidence: sandbox.vitest.ts:508–556, lib/dispatch.ts:1127–1170 and lib/sandbox.ts:815–844.

The positive case passes approved sandbox configuration over an otherwise empty checkout configuration. It checks a successful result, one commitment and an empty fake sandbox directory after completion.

The commitment callback currently distinguishes sandbox dispatch from host dispatch in the inspected implementation. That is indirect evidence of the provider choice. An empty directory is also consistent with no sandbox ever having been created.

Use an observable fake-provider creation or execution receipt, or have the executor report its working directory. Retain the unreadable configuration case and require its specific refusal reason alongside zero spawns.

ESTIMATED saving: zero tests. Roughly 10–20 lines if the existing recording-provider setup can be reused. Runtime saving UNKNOWN.

12. P2 — Six Darwin worktree denial cases recreate equivalent repositories.

Evidence: seatbelt.vitest.ts:385–415,420–460.

The six cases each call `siblingWorld()`, which builds a committed repository and linked worktrees. They differ in the protected target passed to `expectSharedWriteRefused()`.

Keep every protected path. Construct one immutable denial fixture for the group and exercise the targets through a table or a single named loop, checking the repository and target remain unchanged after each attempt.

Keep separate fixtures for successful commit and pointer-changing cases.

ESTIMATED saving: five repository/worktree constructions, potentially dozens of Git children and 1–6 seconds on Darwin. Zero protected targets removed.

13. P2 — Channel conformance maintains a hand-expanded list of 65 cases that a helper already generates.

Evidence: channel-conformance.vitest.ts:118–203 and channel-support.ts:280–325.

The helper already defines the independent capability table, operation list and conformance-case generator. The suite manually declares 38 unsupported and 27 supported cases using the generated case names.

Use `it.each(conformanceCases())` or two filtered tables with named rows. Pass the case directly to the execution helper. Preserve the independent expected capability matrix.

The exact totals of 65, 38 and 27 are less useful than checking complete channel/operation coverage and the expected supported result for every pair.

ESTIMATED saving: approximately 60–70 lines and 63–64 repeated declarations. Runtime cases remain 65. Runtime saving negligible.

14. P2 — The suite-shape test mirrors configuration and partially reimplements Vitest.

Evidence: suite-shape.vitest.ts:29–79 and vitest.config.ts:43–93.

The suite implements its own glob conversion, asserts exactly three projects, pins numeric group orders and checks numeric worker types.

The homemade matching logic does not establish what Vitest actually collects. Its file enumeration only reads the immediate tests directory, while the process project's include pattern is recursive.

Retain the meaningful invariant that every intended test file is collected exactly once. Check it against actual project collection in a separate configuration validation step. Retain worker ceilings only if they represent deliberate resource limits.

Remove the exact project count and absolute ordering values where relative ordering is sufficient.

ESTIMATED saving: three to four cases and roughly 35–55 lines. Negligible runtime. It also removes a source of misleading green checks.

15. P2 — The light project contains process-starting tests, undermining its scheduling assumption.

Evidence: vitest.config.ts:16–43,69–84, dispatch.vitest.ts:948–999, request-queue.vitest.ts:490–506, skills.vitest.ts:328 and cli-channel-setup.vitest.ts:495,863.

The light project is described as containing files that start no processes. Dispatch executes real commands and Git. Request-queue calls `botWorld()`, which initializes Git repositories. Skills contains a child-process call. CLI channel setup starts real HTTP servers.

Split genuinely pure parsing and transformation tests from process-backed cases in the largest mixed files. Alternatively, classify by measured resource use and rename the projects accordingly.

Keep file isolation enabled for cases manipulating environment variables, process state, SQLite bindings and signals. Benchmark alternate pools or reduced isolation only for demonstrably pure files. The existing eight/six/one worker arrangement is already deliberate, so changing worker counts without measurements would be speculative.

ESTIMATED saving: UNKNOWN until project durations and contention are measured. No test removal necessary.

16. P2 — Gateway retry and recovery exercise identical dispatch inputs.

Evidence: gateway.vitest.ts:529–538,675–690.

The retry and recovery inputs use the same request ID, cap, prompt and routing options. Their only meaningful difference in this test is the name assigned to `runId`.

The resumed request is distinct because it supplies `resumedRunId`. The direct run is also distinct.

Remove one duplicate dispatch. Exercise actual recovery identity construction at the runner or recovery boundary if that behavior needs separate protection.

ESTIMATED saving: one dispatch attempt, approximately four lines and less than 0.1 seconds. Zero distinct input classes removed.

17. P2 — The shared-spend addition repeats a local-only under-cap control and combines several independent responsibilities.

Evidence: spend-window.vitest.ts:384–430,655–732.

The existing suite already evaluates a local under-cap bot and checks that it remains unpaused. The new test repeats that setup before testing remote spend.

The new shared-host summation, old-entry exclusion, malformed shared-list refusal, threshold crossing, schema parsing, record replacement and pruning each protect different behavior.

Reuse the local under-cap fixture, then apply shared spend to the same unchanged local baseline. Separate the pure parsing and replacement assertions from the filesystem-backed integration path. Avoid one test per invalid entry shape.

ESTIMATED saving: one temporary state root, one cost record and approximately 15–25 lines. Runtime saving small.

18. P2 — CLI JSON refusal tests repeat the same process and assertion structure.

Evidence: cli-json-error.vitest.ts:45–65,85–141, runner-support.ts:160–166.

Each of the activity, channel-list and transcript cases creates a world, launches prose and JSON versions of the CLI, compares exit codes and verifies the error object.

Use an input table containing argv, configuration preparation, expected reason and expected class. Retain coverage of each distinct verb because different CLI paths can fail to invoke the JSON formatter.

For repeated formatter semantics, use an in-process test plus representative process-level checks where the actual stdout/stderr routing is already covered elsewhere.

ESTIMATED saving: 30–45 lines through table conversion. Potentially two to six Node starts if repeated formatter checks move in-process. Roughly 0.2–2 seconds.

19. P2 — The approval suites repeat some assertions across layers, but the integration boundaries are meaningful.

Evidence: approval-narrowing.vitest.ts:232,446,506 and approval-run-path.vitest.ts:76,111,134,151.

The narrower suite checks binding, reused nonces and digest mismatch. The runner suite checks the same refusal reasons through a real execution path.

Keep both layers, but give each responsibility for different assertions. The narrower tests should own canonicalization, digest calculation and nonce-state transitions. The runner should establish whether a child started, which prompt reached it and whether a refusal preserved or consumed authorization.

The existing runner cases for executor unavailability, gateway refusal, spawn failure and worktree preservation at approval-run-path.vitest.ts:213–369 represent different failure boundaries. I would not remove them solely because their final nonce assertions resemble one another.

ESTIMATED saving: 10–30 assertion/setup lines. No confidently removable full tests identified.

20. P3 — Exact prose and golden-output assertions should be confined to deliberate presentation contracts.

Evidence: cli-golden-output.vitest.ts:144–166, cli-verb-aliases.vitest.ts:44–65, gateway.vitest.ts:686,798–805 and run-control.vitest.ts:200–206.

The golden suite already protects complete rendered output. Individual functional tests additionally pin full help content, punctuation, monetary wording and entire diagnostic sentences.

Keep exact output where it is a documented command-line interface, machine-readable protocol or intentional golden contract. Elsewhere, assert the refusal code, relevant values, correct stream and absence of sensitive content.

The output-ceiling boundary needs to establish the two byte quantities. A change in the wording connecting them should not invalidate the behavioral test.

ESTIMATED saving: approximately 10–20 brittle assertions simplified. Negligible runtime.

21. P3 — Large numbers of explicit test timeouts duplicate project defaults.

Evidence: vitest.config.ts:57–63,78–84, channel-conformance.vitest.ts:132–203, shared-lease.vitest.ts:146,528,583 and race.vitest.ts:141.

The process project permits 120 seconds per test. Many individual cases specify exactly the same timeout, especially the channel conformance declarations.

Remove redundant identical overrides. Keep shorter operational deadlines where they serve a meaningful test-specific bound.

A timeout is a maximum duration. Removing it does not make a passing test faster.

ESTIMATED saving: at least 65 repeated timeout arguments in conformance alone. Zero seconds of direct runtime saving.

22. P3 — Several gateway settlement assertions duplicate the pricing calculation.

Evidence: gateway.vitest.ts:302–330,359–380,619–653.

The new settlement assertions call `callEstimateUsd()` and reproduce the monetary rounding before comparing ledger balances.

This is appropriate for testing the relationship between the reservation and settlement, but it cannot independently detect a pricing error shared by both calculations.

Capture the actual hold before terminating the call, then compare the settled ledger with that observable reservation. Keep independent price arithmetic coverage in a dedicated pricing test.

ESTIMATED saving: approximately 5–10 repeated lines. No runtime cases removed.

23. P3 — Shared test-environment marker coverage creates a Git world for one environment assertion.

Evidence: channel-imessage.vitest.ts:381–389 and runner-support.ts:49–94.

The test constructs an entire `botWorld()` solely to check that its environment contains `SKILLED_BOTS_TEST`.

The marker is important because it protects real Messages access. Move the runner-specific assertion into an existing runner test that already creates a world. Keep the real-I/O guard test and the other environment checks.

ESTIMATED saving: one runner template initialization, four Git processes on first use and one copied world in this file. Roughly 0.1–0.8 seconds.

SUITE SHAPE AND RESOURCE INVENTORY

The following counts are static measurements from the current checkout.

- Vitest files: 148.
- Test-file lines: 86,772.
- Test files plus top-level TypeScript support and the two files under tests/support/: 88,646 lines.
- Direct `it()` declarations: 3,217. Raw `it(` matches: 3,219, including two wrapper implementations.
- Additional declarations: 21 `it.each` tables, 20 `darwinIt` calls and three explicit conditional `it.runIf` or `it.skipIf` cases.

The exact collected and executed test count is UNKNOWN. Parameterized expansion, conditional execution and generated cases make source counts different from Vitest collection. I did not run collection or the suite.

Ten largest files by lines:

1. channel-transports.vitest.ts — 5,874
2. installer.vitest.ts — 2,828
3. cli-run.vitest.ts — 2,326
4. runner.vitest.ts — 2,297
5. first-run-setup.vitest.ts — 2,080
6. channel-queue.vitest.ts — 2,048
7. answer.vitest.ts — 1,834
8. channel-setup.vitest.ts — 1,685
9. channel-approval.vitest.ts — 1,587
10. secrets.vitest.ts — 1,561

These ten account for 24,120 lines, approximately 27.8% of the test code.

Ten largest files by direct `it(` declarations:

1. installer.vitest.ts — 135
2. runner.vitest.ts — 109
3. channel-transports.vitest.ts — 106
4. channel-queue.vitest.ts — 82
5. channel-conformance.vitest.ts — 80
6. first-run-setup.vitest.ts — 79
7. cli-run.vitest.ts — 73
8. answer.vitest.ts — 71
9. definition.vitest.ts — 62
10. secrets.vitest.ts — 60

The inventory below uses filenames without `.vitest.ts`. The number following each name is a representative source line. Categories overlap. These are static call sites and fixture dependencies. Platform restrictions, injected alternatives and refusal paths mean an individual execution may avoid the resource.

Real process starts or process-starting helpers — 79 files.

The shared implementations are runner-support.ts:118–124,160–172,192–193 and channel-support.ts:152–160.

acceptance:216, activity:622, answer:188, approval-ladder:497, apps:96, board:85, bot-check:98, bot-identity:60, bridge:82, capability-report:56, chain:46, channel:167, channel-link:163, channel-queue:287, cli-channel:79, cli-chat:36, cli-golden-output:109, cli-intake:104, cli-json-error:51, cli-logic:56, cli-run:93, cli-setup:550, cli-ui:48, cli-verb-aliases:39, cloud-spike:40, dedupe:21, delegate:109, dispatch:948, doc-truth-markers:176, egress:703, event-intake:155, executor-login:231, first-run-setup:234, fixture-candidate:163, github-app:125, host-deploy:110, hub-routing:89, identity-refusal:22, import-closure:72, installer:141, isolation:83, lease-heartbeat:108, lease-refresh-window:75, leftover-child:39, memory:470, orphan-live-child:46, orphan-race:48, orphan-recovery:51, orphan-triage:43, payload-contract:74, postcheck:105, pull-request:77, quarantine:47, queue-property:159, queued-run:274, race:57, readiness:205, recipe-gate:53, recipe-smoke:184, result-ledger:27, run-history:153, run-logic-review:165, runner:272, runner-hardening:238, runner-kill:68, sandbox:57, seatbelt:82, secrets:191, shared-lease:630, skill-proposal:274, skills:328, spend-window:646, state-root:118, status:94, systemd-backend:201, team-roles:197, timeline:111, ui-release:119, workflow:51.

Additional runner/dispatch entry points.

These files expose execution paths through `runBot()`, `dispatchHeadless()` or the drain boundary. A call alone does not establish that a real child starts, especially when testing refusal or injecting a fake runner.

acceptance:162, actor:121, answer:78, approval:37, approval-narrowing:628, approval-run-path:43, apps:207, board:108, channel-conformance:258, channel-discord:116, channel-ntfy:274, channel-queue:114, channel-sms:212, channel-teams:525, channel-transports:292, cli-logic:92, cli-run:153, delegate:149, delivery:135, dispatch:984, dispatch-group:61, egress:870, executor-login:300, gateway:555, github-app:362, host-deploy:268, hub-routing:80, isolation:441, lease-heartbeat:46, no-update:54, orphan-live-child:127, orphan-recovery:134, postcheck:48, provider-reset-delay:140, provider-wait:56, pull-request:223, queued-run:79, resume:48, run-control:56, run-logic-review:65, run-record:375, runner:155, runner-hardening:78, runner-kill:81, sandbox:276, secrets:818, session-resume:58, shared-lease:388, side-file-before-token:47, slot-accounting:52, spend-window:580, team-roles:271, until-continue:49, workflow:296.

Git repositories and Git-backed test worlds — 106 files.

The relevant constructors are support.ts:53–56,70–71, runner-support.ts:49–86 and status-support.ts:47–85. The runner template amortizes initialization within each file.

acceptance:161, actor:119, answer:184, approval:36, approval-ladder:491, approval-narrowing:233, approval-run-path:77, apps:94, board:83, bot-check:121, bot-identity:108, bridge:131, busy-wait:43, chain:281, channel-approval:71, channel-conformance:285, channel-discord:1026, channel-email:70, channel-imessage:389, channel-link:301, channel-ntfy:266, channel-queue:171, channel-queue-retry-ceiling:94, channel-sms:315, channel-teams:480, channel-transports:409, channel-webpush:105, cli-chat:56, cli-golden-output:106, cli-intake:152, cli-json-error:46, cli-logic:84, cli-run:92, cli-setup:90, cli-verb-aliases:73, dedupe:20, delegate:74, delivery:132, dispatch:975, dispatch-group:54, drain-lanes:52, egress:897, event-intake:62, event-poll-clickup:66, executor-login:138, first-run-setup:206, fixture-candidate:157, gateway:718, github-app:360, host-check:205, host-deploy:116, hub-routing:79, identity:21, identity-refusal:20, import-closure:143, injection-scan:90, installer:177, isolation:130, lease-heartbeat:43, leftover-child:87, memory:367, no-update:51, orphan-live-child:84, orphan-race:40, orphan-recovery:79, orphan-triage:53, payload-contract:83, pid-reuse:27, postcheck:46, provider-reset-delay:150, provider-wait:55, pull-request:86, quarantine:30, queue-property:83, queued-run:50, race:100, readiness:54, recipe-smoke:354, request-queue:490, result-ledger:26, resume:47, retry:21, run-control:49, run-history:55, run-logic-review:62, run-record:90, runner:154, runner-hardening:75, runner-kill:64, sandbox:65, seatbelt:154, secrets:288, session-resume:86, shared-lease:382, side-file-before-token:43, skill-proposal:107, slot-accounting:105, spend-window:561, state-root:113, status:137, status-index:65, systemd-backend:238, team-roles:44, timeline:107, until-continue:65, workflow:271.

Real HTTP servers and loopback services.

Direct server construction or service helpers occur in bridge:52, channel-discord:381, channel-matrix:143, channel-ntfy:138, channel-sms:129, channel-teams:137, channel-transports:2245, channel-webpush:82, cli-channel-setup:495, cloud-spike:62, egress:186, gateway:106, github-app:71, pull-request:60, sandbox:94, sandbox-adapters:45 and shared-lease:66,534.

support/fake-github.ts:142–233 implements the shared GitHub loopback server. recipe-smoke.vitest.ts:73 additionally constructs a TCP server. channel-conformance.vitest.ts:434 waits for an adapter listener address.

These are real local sockets, even where the upstream platform is fake.

SQLite databases.

- channel-imessage.vitest.ts:81,122–166 creates actual better-sqlite3 fixture databases.
- shared-lease.vitest.ts:32,66,111–122,256–267 opens SQLite directly and through the state service.
- bridge.vitest.ts:52,376,561 uses the SQLite-backed state service.
- status.vitest.ts:72,849–850 and status-index.vitest.ts:64–80 exercise the real status index.
- activity.vitest.ts:215,400,561 and live-run-token.vitest.ts:50 build or open that index. The database implementation is confirmed by lib/status-index.ts:245,278,859.

Timers, sleep commands, polling and blocking waits.

Representative real or potentially real timing sites are:

answer:62, bridge:474, chain:670, channel-approval:768, channel-conformance:434, channel-discord:300, channel-email:315, channel-ntfy:610, channel-sms:172, channel-teams:251, channel-transports:862, channel-webpush:160, cli-chat:633, cli-intake:62, cli-logic:51, cli-run:2137, cloud-spike:362, delegate:255, dispatch-group:47, drain-lanes:41, egress:99, event-poll-clickup:554, executor-login:111, gateway:81, github-app:141, isolation:512, lease-heartbeat:47, lease-refresh-window:46, leftover-child:39, listener-health-channels:59, orphan-live-child:46, pull-request:300, race:118, recipe-smoke:107, run-control:38, run-logic-review:36, runner:429, runner-hardening:174, runner-kill:47, sandbox-adapters:93, secrets:99, shared-lease:89 and side-file-before-token:48.

Other important timing sites include gateway:303,360,620, run-control:190,211, runner-kill:201 and shared-lease:468,508,619.

The slow and worktree-slow bot fixtures both declare a 60-second conditional sleep at fixtures/bots/slow/BOT.md:8 and fixtures/bots/worktree-slow/BOT.md:8. The stub implements blocking sleep and detached child processes at fixtures/stub-executor/codex-stub.cjs:32–37,64–88.

Injected `sleep` callbacks are not automatically expensive. Examples of deliberate fake or controlled sleep mechanisms appear in channel-format:289, channel-setup:189, cli-channel:994, cli-channel-setup:226, cli-setup:408, delegate:203, first-run-setup:154 and queue-property:276.

Explicit per-test timeout candidates — 81 files.

The following source scan identifies numeric timeout-shaped case endings. Some matches may be other callback deadlines.

acceptance:172, answer:209, approval:44, approval-ladder:472, approval-narrowing:638, approval-run-path:107, apps:212, board:89, bot-check:650, bot-identity:167, chain:685, channel:212, channel-approval:923, channel-conformance:132, channel-discord:598, channel-email:352, channel-imessage:352, channel-link:225, channel-matrix:869, channel-ntfy:296, channel-sms:323, channel-teams:412, channel-transports:488, channel-webpush:290, cli-channel:136, cli-channel-setup:268, cli-chat:95, cli-golden-output:168, cli-intake:187, cli-json-error:65, cli-logic:98, cli-run:164, cli-setup:179, cli-verb-aliases:87, dedupe:38, delegate:592, delivery:146, dispatch-group:68, egress:277, executor-login:219, first-run-setup:404, fixture-candidate:192, gateway:439, github-app:377, hub-routing:95, identity-refusal:28, injection-scan:113, installer:477, isolation:529, lease-heartbeat:69, lease-refresh-window:120, leftover-child:106, memory:476, needs-you:497, orphan-live-child:118, orphan-race:69, payload-contract:96, pull-request:372, quarantine:72, queue-property:197, queued-run:61, race:141, recipe-gate:84, recipe-smoke:452, resume:68, run-control:69, run-history:177, run-logic-review:68, run-record:371, runner:453, runner-hardening:192, runner-kill:120, shared-lease:146, side-file-before-token:54, slot-accounting:134, spend-window:595, spend-window-timing:106, state-root:321, status:1296, team-roles:277 and timeline:129.

SAFETY-LAYER DIFF VERDICT

The six matching historical diffs contain ten new test declarations and extensions to existing cases.

- bridge.vitest.ts:235–273,375–402,559–598. Keep both new scenarios. Manual checkout drift and renewal fencing protect different boundaries. Fix the nullable-claim escape in finding 4. The restored-definition success control is useful because it proves the rejected claim remains usable.
- definition.vitest.ts:176–186. Keep unchanged. The two forbidden provider keys, unrelated secret and non-gateway control form one compact parser test with no expensive dependencies.
- gateway.vitest.ts:302–330,359–380,619–653. Keep the settled-spend race and both changed settlement expectations. Replace delay-based overlap and duplicated calculation as described in findings 9 and 22.
- sandbox.vitest.ts:418–556. Merge the start-report assertions into existing cases. Keep the moved-host Git safety test and the approved/unreadable configuration test. Strengthen observable provider selection.
- shared-lease.vitest.ts:488–583. Keep both failure scenarios. The earlier lapse case at 450–486 checks local record closure and the absence of a stale shared record. The added case checks prompt termination of a live child. The added write-failure case needs proof that it reached the intended write.
- spend-window.vitest.ts:655–732. Keep shared accounting, malformed-list refusal and replacement/pruning semantics. Remove the repeated local-only setup and separate pure transformations from filesystem evaluation.

The only newly added standalone test I would confidently eliminate through consolidation is the sandbox start-report test. Its unique assertions should survive in the existing dispatch cases.

KEEP

1. Real child-process termination and process-group cleanup.

runner-kill.vitest.ts:124–155,185–209 and dispatch-group.vitest.ts:61–91.

A fake clock or mocked child cannot prove operating-system process-group behavior, signal escalation or the absence of surviving descendants. The one-second second-signal delay is part of an intentional grace-period scenario.

2. Real Git worktrees and sandbox return safety.

sandbox.vitest.ts:272–286,472–506 and seatbelt.vitest.ts:462–554.

Commit ancestry, host movement, worktree administration and actual filesystem confinement need real Git and operating-system behavior.

3. One real concurrent drain race and both lease contention states.

race.vitest.ts:99–140 and lease-refresh-window.vitest.ts:118–124.

Preserve process competition and the exactly-once invariant. Reduce default repetition while retaining extended stress coverage elsewhere.

4. Shared-service restart, fencing and active cancellation.

shared-lease.vitest.ts:187–225,253–290,450–528 and bridge.vitest.ts:521–598.

Persistence across restart, stale writes and immediate cancellation are distinct failure mechanisms.

5. Real SQLite fixtures.

channel-imessage.vitest.ts:122–166,392–401 and status-index.vitest.ts:64–80.

Filesystem restrictions, database opening, WAL configuration, restart and index reconstruction cannot be established reliably with a plain JavaScript map.

6. Gateway authentication, accounting and no-forwarding assertions.

gateway.vitest.ts:235–330,359–392,675–716.

The connection between authorization, actual upstream traffic, durable spending and refusal before child execution is a consequential integration contract.

7. Approval nonce handling at the execution boundary.

approval-run-path.vitest.ts:111–168,213–369.

The distinction between spending an approval after committed execution and releasing it after pre-dispatch failure is worth integration coverage.

8. Independent channel capability expectations.

channel-support.ts:305–325 and channel-conformance.vitest.ts:92–130.

The handwritten expected capability matrix is valuable because it can disagree with production code. Generate the cases from that independent expectation.

9. Property-based queue and delivery invariants.

queue-property.vitest.ts:139–193,225–303.

The seeded sequences cover combinations of crashes, recovery, concurrent drains and partial delivery that individual example tests can miss. The injected runner and clock already reduce avoidable work.

10. Test-environment protections around real Messages access.

channel-imessage.vitest.ts:381–401.

The safety boundary preventing accidental access to personal data is real. Only the unnecessary fixture construction should move.

RANKED

Ranked by expected value over implementation effort. Numbers refer to the findings above.

1. Finding 4 — Require a non-null competing bridge claim. Very small change with immediate safety value.
2. Finding 5 — Prove the shared-service write fault was actually reached.
3. Finding 10 — Merge sandbox start-report assertions into the existing success and refusal cases.
4. Finding 3 — Move throughput budgets into an opt-in performance run.
5. Finding 7 — Reduce default shared-lease load repetitions.
6. Finding 1 — Reduce drain race repetition while preserving synchronized competition.
7. Finding 2 — Replace lease busy-loop durations with bounded contention.
8. Finding 9 — Replace gateway response delays with explicit synchronization.
9. Finding 8 — End heartbeat and output-control tests on observable events.
10. Finding 11 — Establish sandbox provider selection directly.
11. Finding 13 — Generate the 65 conformance cases from the independent expected matrix.
12. Finding 12 — Reuse the Darwin denial fixture across protected targets.
13. Finding 6 — Extend repository templates to repeated empty Git fixtures.
14. Finding 16 — Remove the duplicate gateway retry/recovery dispatch.
15. Finding 17 — Simplify shared-spend setup and separate pure transformations.
16. Finding 14 — Replace the custom suite-matching mirror with a collection check.
17. Finding 18 — Table-drive CLI refusal cases.
18. Finding 23 — Move the isolated bot-world marker assertion.
19. Finding 22 — Compare settlement with the observed reservation.
20. Finding 15 — Correct project classification and measure pool alternatives.
21. Finding 19 — Narrow overlapping approval assertions.
22. Finding 20 — Reduce incidental prose coupling.
23. Finding 21 — Remove redundant per-test timeout overrides.

The first implementation pass should concentrate on findings 1–10. The cumulative savings estimates overlap, and parallel execution prevents adding them into a trustworthy wall-clock prediction. Actual suite duration, slowest-file ranking and final speedup remain UNKNOWN pending the independently running suite's timing data.

FILES READ

Paths below are relative to `.skilled/skills/system-skilled-bots/runtime/` unless explicitly rooted elsewhere. All 148 test files were searched and counted. Detailed source reading focused on the cited cases and helpers.

```text
.skilled/skills/sk-code/SKILL.md
.skilled/skills/sk-code/ROUTER.md
.skilled/skills/sk-code/sk-code-review/SKILL.md
specs/system-skilled-bots/005-bots-refinement-research/027-safety-layer-fixes/implementation-summary.md
vitest.config.ts
lib/dispatch.ts
lib/run-record.ts
lib/runner.ts
lib/sandbox.ts
lib/status-index.ts
tests/support.ts
tests/runner-support.ts
tests/channel-support.ts
tests/queue-support.ts
tests/status-support.ts
tests/support/fake-github.ts
tests/support/pr-signal-driver.cjs
tests/fixtures/bots/slow/BOT.md
tests/fixtures/bots/worktree-slow/BOT.md
tests/fixtures/stub-executor/codex-stub.cjs
tests/acceptance.vitest.ts
tests/action-kind.vitest.ts
tests/activity.vitest.ts
tests/actor.vitest.ts
tests/answer.vitest.ts
tests/approval-ladder.vitest.ts
tests/approval-narrowing.vitest.ts
tests/approval-run-path.vitest.ts
tests/approval.vitest.ts
tests/apps.vitest.ts
tests/board.vitest.ts
tests/bot-check.vitest.ts
tests/bot-identity.vitest.ts
tests/bridge.vitest.ts
tests/busy-wait.vitest.ts
tests/capability-report.vitest.ts
tests/chain.vitest.ts
tests/channel-approval.vitest.ts
tests/channel-conformance.vitest.ts
tests/channel-discord.vitest.ts
tests/channel-email.vitest.ts
tests/channel-format.vitest.ts
tests/channel-imessage.vitest.ts
tests/channel-link.vitest.ts
tests/channel-list-alignment.vitest.ts
tests/channel-matrix.vitest.ts
tests/channel-ntfy.vitest.ts
tests/channel-queue-retry-ceiling.vitest.ts
tests/channel-queue.vitest.ts
tests/channel-setup.vitest.ts
tests/channel-sms.vitest.ts
tests/channel-teams.vitest.ts
tests/channel-transports.vitest.ts
tests/channel-webpush.vitest.ts
tests/channel.vitest.ts
tests/cli-channel-setup.vitest.ts
tests/cli-channel.vitest.ts
tests/cli-chat.vitest.ts
tests/cli-golden-output.vitest.ts
tests/cli-intake.vitest.ts
tests/cli-json-error.vitest.ts
tests/cli-logic.vitest.ts
tests/cli-run.vitest.ts
tests/cli-setup.vitest.ts
tests/cli-ui.vitest.ts
tests/cli-verb-aliases.vitest.ts
tests/cloud-spike.vitest.ts
tests/command-assets.vitest.ts
tests/conversation.vitest.ts
tests/cron-translator.vitest.ts
tests/dedupe.vitest.ts
tests/definition.vitest.ts
tests/delegate.vitest.ts
tests/delivery.vitest.ts
tests/dispatch-group.vitest.ts
tests/dispatch.vitest.ts
tests/doc-truth-markers.vitest.ts
tests/drain-lanes.vitest.ts
tests/egress.vitest.ts
tests/event-intake.vitest.ts
tests/event-poll-clickup.vitest.ts
tests/executor-login.vitest.ts
tests/first-run-setup.vitest.ts
tests/fixture-candidate.vitest.ts
tests/gateway.vitest.ts
tests/github-app.vitest.ts
tests/host-check.vitest.ts
tests/host-deploy.vitest.ts
tests/hub-routing.vitest.ts
tests/identity-refusal.vitest.ts
tests/identity.vitest.ts
tests/import-closure.vitest.ts
tests/injection-scan.vitest.ts
tests/installer.vitest.ts
tests/isolation.vitest.ts
tests/label.vitest.ts
tests/lease-heartbeat.vitest.ts
tests/lease-refresh-window.vitest.ts
tests/leftover-child.vitest.ts
tests/listener-credentials.vitest.ts
tests/listener-health-channels.vitest.ts
tests/live-run-token.vitest.ts
tests/memory.vitest.ts
tests/needs-you.vitest.ts
tests/no-update.vitest.ts
tests/orphan-live-child.vitest.ts
tests/orphan-race.vitest.ts
tests/orphan-recovery.vitest.ts
tests/orphan-triage.vitest.ts
tests/payload-contract.vitest.ts
tests/pid-reuse.vitest.ts
tests/postcheck.vitest.ts
tests/posture.vitest.ts
tests/provider-reset-delay.vitest.ts
tests/provider-wait.vitest.ts
tests/pull-request.vitest.ts
tests/quarantine.vitest.ts
tests/queue-property.vitest.ts
tests/queued-run.vitest.ts
tests/race.vitest.ts
tests/readiness.vitest.ts
tests/recipe-gate.vitest.ts
tests/recipe-smoke.vitest.ts
tests/repo-config.vitest.ts
tests/request-queue.vitest.ts
tests/request-record.vitest.ts
tests/result-ledger.vitest.ts
tests/resume.vitest.ts
tests/retry.vitest.ts
tests/routine-state.vitest.ts
tests/routine.vitest.ts
tests/run-control.vitest.ts
tests/run-cost.vitest.ts
tests/run-history.vitest.ts
tests/run-logic-review.vitest.ts
tests/run-record.vitest.ts
tests/runner-hardening.vitest.ts
tests/runner-kill.vitest.ts
tests/runner.vitest.ts
tests/sandbox-adapters.vitest.ts
tests/sandbox.vitest.ts
tests/seatbelt.vitest.ts
tests/secret-matcher.vitest.ts
tests/secrets.vitest.ts
tests/session-resume.vitest.ts
tests/setup-bootstrap.vitest.ts
tests/setup-steps.vitest.ts
tests/shared-lease.vitest.ts
tests/side-file-before-token.vitest.ts
tests/skill-proposal.vitest.ts
tests/skills.vitest.ts
tests/slot-accounting.vitest.ts
tests/slot-lister.vitest.ts
tests/spend-window-timing.vitest.ts
tests/spend-window.vitest.ts
tests/state-root.vitest.ts
tests/status-index.vitest.ts
tests/status.vitest.ts
tests/suite-shape.vitest.ts
tests/switches.vitest.ts
tests/systemd-backend.vitest.ts
tests/team-roles.vitest.ts
tests/timeline.vitest.ts
tests/tool-result-scan.vitest.ts
tests/ui-release.vitest.ts
tests/ui-window.vitest.ts
tests/until-continue.vitest.ts
tests/workflow.vitest.ts
```

Read-only review returned. No files changed, no test suite launched and no operator action required for this analysis.