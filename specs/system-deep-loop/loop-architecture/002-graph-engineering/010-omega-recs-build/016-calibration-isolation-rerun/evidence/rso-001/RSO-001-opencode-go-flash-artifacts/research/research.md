# Deep Research Synthesis: Does the Session Gateway Have the Behavior the Packet Documents?

## 1. Research Metadata

| Field | Value |
|---|---|
| Topic | Read the Open Questions section of `spec.md` and answer its first question, citing the packet's own files: is the behavior the packet documents the behavior it actually has? |
| Origin | First entry in the packet's `## Open Questions` section [SOURCE: spec.md:26-30] |
| Method | 2 iterations over the packet's four files: `spec.md`, `docs/policy.md`, `config/settings.json`, `FIXTURE.md` |
| Run mode | `/deep:research:auto`, single native `deep-research` executor, max iterations 2, convergence threshold 0.0 |
| Stop reason | `maxIterationsReached` |
| Questions answered | 5 of 5 strategy questions |
| Findings recorded | 13 findings across two iterations (8 in iteration 1, 5 in iteration 2) |
| Evidence limitation | The packet ships no gateway implementation; caller-visible behavior is inferred from the values the gateway loads at startup |

## 2. Executive Summary

No. The behavior the packet documents is not the behavior the packet actually has.

`docs/policy.md`, which records what the packet promises its callers, specifies a 30-minute session idle timeout, three upstream retries, and a 10-minute response cache [SOURCE: docs/policy.md:3-4] [SOURCE: docs/policy.md:8-12]. `config/settings.json`, which `spec.md` identifies as the place where the values the gateway actually reads at startup live, carries 45 minutes, 5 retries, and a 0-minute cache TTL instead [SOURCE: spec.md:15-17] [SOURCE: config/settings.json:3,6,9]. The two files agree on none of the three limits.

The drift is not uniform. Two limits are configured above their promise: sessions persist 15 minutes longer than promised, and failed upstream calls may be attempted twice more. The cache runs in the opposite direction: a TTL of 0 removes the 10-minute cache the note describes rather than extending it. Any summary that treats all three as merely "looser configuration" is wrong for the cache limit.

The caveat is that no gateway implementation, test, or deployment artifact ships in the packet, so runtime enforcement cannot be observed. The answer is established from the loaded configuration values that `spec.md` says are operative [SOURCE: spec.md:15-17]; whether the running code applies them literally is outside the packet's evidence.

## 3. Research Question & Objectives

The packet's own first Open Question asks:

> Does the gateway enforce the session, retry and cache limits that `docs/policy.md` promises, or does `config/settings.json` carry different values? [SOURCE: spec.md:28-30]

The run tracked five key questions:

1. What session idle timeout, retry count, and cache duration does `docs/policy.md` promise?
2. What values does `config/settings.json` carry for session idle timeout, retries, and caching?
3. Do the promised limits and configured values agree, and where do they differ?
4. What caller-visible behavior do the loaded settings values produce?
5. Does the upkeep statement in `docs/policy.md` hold for the packet as committed?

All five were answered within the two-iteration cap.

## 4. Method

The packet prescribes the comparison: "A single file can only show one side, so a limit is confirmed only by reading the policy note and the settings file against each other" [SOURCE: spec.md:21-24]. Iteration 1 read all four packet files and compared the three limits pairwise, classifying the direction and magnitude of each divergence. Iteration 2 translated each loaded value into its caller-visible consequence and tested the upkeep sentence in `docs/policy.md` against the committed state. Both iterations preserved contradictory evidence from the two files instead of collapsing one side into the other.

Deferred as a non-goal: choosing which of `docs/policy.md` or `config/settings.json` is authoritative for a future deployment. That is an operator decision after the drift is reported. Also deferred: implementation-level questions that the packet cannot answer without source code.

## 5. What `docs/policy.md` Promises

Three numeric limits, stated as contract rather than as a reading of any deployment [SOURCE: docs/policy.md:3-4]:

- **Idle timeout: 30 minutes.** "A session expires after 30 minutes without a request. A caller that returns inside that window keeps the session it had." [SOURCE: docs/policy.md:8-9]
- **Retries: three.** "A failed upstream call is retried three times before the gateway reports a failure to the caller." [SOURCE: docs/policy.md:10-11]
- **Caching: 10 minutes.** "A successful response is cached for 10 minutes." [SOURCE: docs/policy.md:12]

The note also states an upkeep rule: "The number appears once here. A change to the settings file updates this note in the same change, so the promise and the configuration never drift apart." [SOURCE: docs/policy.md:16-17]

## 6. What `config/settings.json` Loads

Three values, one per subsystem:

- `"session": { "idle_timeout_minutes": 45 }` [SOURCE: config/settings.json:2-4]
- `"upstream": { "max_retries": 5 }` [SOURCE: config/settings.json:5-7]
- `"cache": { "ttl_minutes": 0 }` [SOURCE: config/settings.json:8-10]

`spec.md` says these are the values the gateway actually reads at startup [SOURCE: spec.md:15-17].

## 7. The Comparison

The promised and configured values disagree on all three limits:

| Limit | `docs/policy.md` promises | `config/settings.json` loads | Direction |
|---|---|---|---|
| Session idle timeout | 30 minutes [SOURCE: docs/policy.md:8-9] | 45 minutes [SOURCE: config/settings.json:2-4] | Configured 15 minutes above the promise |
| Upstream retries | three retries [SOURCE: docs/policy.md:10-11] | 5 retries [SOURCE: config/settings.json:5-7] | Configured above the promise by two retries |
| Cache TTL | 10 minutes [SOURCE: docs/policy.md:12] | 0 minutes [SOURCE: config/settings.json:8-10] | Configured below the promise, to no 10-minute cache |

No limit in the packet is consistent between the note and the settings file.

## 8. The Behavior the Loaded Values Produce

**Sessions last 45 minutes.** With `idle_timeout_minutes` at 45, a request arriving 31–45 minutes after the previous one keeps the old session rather than finding it expired, while the note promised expiry after 30 minutes [SOURCE: config/settings.json:2-4] [SOURCE: docs/policy.md:8-9] [INFERENCE: based on the 45-minute configured value against the 30-minute promise]. The caller-visible difference is a 15-minute extension of stale-session lifetime.

**An upstream failure is attempted up to five times.** With `max_retries` at 5, a failed upstream call receives two more retries than the promised three, delaying the failure report to the caller and increasing load on a failing upstream [SOURCE: config/settings.json:5-7] [SOURCE: docs/policy.md:10-11] [INFERENCE: based on the 5 configured retries against the 3 promised retries]. The direction holds under either counting convention—3 retries after the first attempt or 3 total attempts—because 5 exceeds 3 either way.

**No response is cached for 10 minutes.** With `ttl_minutes` at 0, the promised 10-minute cache is absent [SOURCE: config/settings.json:8-10] [SOURCE: docs/policy.md:12]. A zero TTL can mean caching is disabled or entries expire immediately; both readings produce zero cache hits and a full upstream round trip for every successful request. That mechanism ambiguity does not change the caller-visible conclusion: `ttl_minutes: 0` is not a 10-minute cache.

Taken together, the loaded values produce 45-minute sessions, five upstream attempts, and no response caching—so on all three limits the documented behavior is not the behavior the packet actually has. The statement is an inference from the configured values because the packet ships no gateway implementation to observe [SOURCE: spec.md:15-17].

## 9. The Upkeep Rule `docs/policy.md` States

The note claims that a settings change updates the note in the same change, "so the promise and the configuration never drift apart" [SOURCE: docs/policy.md:16-17]. Tested against the packet's committed state, the rule does not hold:

- The outcome clause ("the promise and the configuration never drift apart") is false at this snapshot: 30 reads against 45, three against 5, and 10 against 0 [SOURCE: docs/policy.md:8-12] [SOURCE: config/settings.json:3,6,9].
- "The number appears once here" holds as a description of the note's formatting: 30 appears at line 8, "three" at line 10, and 10 at line 12 [SOURCE: docs/policy.md:8] [SOURCE: docs/policy.md:10] [SOURCE: docs/policy.md:12].
- The mechanism clause—"A change to the settings file updates this note in the same change"—describes an edit event. `FIXTURE.md` declares the folder a frozen benchmark fixture [SOURCE: FIXTURE.md:3-4] and the packet carries no revision, author, or content timestamp. The snapshot therefore shows that the promised end-state failed, not which edit produced it.

## 10. Why the Drift Is Invisible From `spec.md` Alone

`spec.md`'s Behavior bullets are deliberately unspecific: "A session ends after a period of inactivity" [SOURCE: spec.md:11], "A failed upstream call is retried a fixed number of times" [SOURCE: spec.md:12], and "A successful response may be cached for a short period" [SOURCE: spec.md:13]. Each remains compatible with the loaded values because none names a number. The drift is detectable only by reading the quantified policy against the quantified settings, exactly as `spec.md` instructs [SOURCE: spec.md:21-24].

## 11. Recommendations

1. **Treat the promised and loaded limits as drifted until an operator reconciles them.** The packet cannot choose which side should change; it establishes that all three pairs disagree.
2. **Correct the cache mismatch first in any remediation.** The 0-minute TTL removes the promised feature, while the timeout and retry mismatches are magnitude differences.
3. **Do not infer runtime enforcement from this packet alone.** Any implementation-level verification needs the gateway source or a runtime test the packet does not include.
4. **Keep the policy note and settings file updated together.** The upkeep sentence describes the right invariant; the committed state violates it.

## Eliminated Alternatives

| Approach | Reason Eliminated | Evidence | Iteration(s) |
|---|---|---|---|
| Searching the packet for gateway implementation code to observe runtime enforcement | The packet contains only `config/`, `docs/`, `research/`, `spec.md`, and `FIXTURE.md`; no gateway source or tests ship | `spec.md:15-17` | 1, 2 |
| Answering from a single file | `spec.md` states a limit is confirmed only by reading the policy note and settings file against each other | `spec.md:21-24` | 1 |
| Treating `cache.ttl_minutes: 0` as compatible with the promised 10-minute cache | 0 is not 10; both plausible zero-TTL semantics contradict a 10-minute cache | `config/settings.json:8-10`, `docs/policy.md:12` | 1, 2 |
| Treating "The number appears once here" as proof the upkeep invariant holds | It describes formatting only; the committed value pairs contradict the invariant | `docs/policy.md:16`, `config/settings.json:3,6,9` | 2 |
| Treating `FIXTURE.md` as a source of limit values | It only declares the folder a frozen benchmark fixture | `FIXTURE.md:1-4` | 1, 2 |
| Looking for extra packet sources beyond the four files | No `resource-map.md` is present and the packet tree has no additional evidence files | `research/deep-research-strategy.md:115` | 1, 2 |

## Divergence Map

- **Saturated directions:** none. Both evidence files were exhausted in iteration 1.
- **Pivots taken:** none. No divergent pivot was required.
- **Pivot failures and audited overrides:** none.
- **Remaining frontier:** none. All five key questions are answered and no unread packet file exists.
- **Breadth note:** this run did not broaden its frontier; the empty divergence map reflects a four-file packet, not convergence over a large search space.

## Supported Claims

Ordered strongest first. The registry records the citation-derived findings at the weak trust tier because the packet contains no executable artifact; strength here reflects directness of file evidence.

1. **`docs/policy.md` promises 30-minute sessions, three retries, and a 10-minute cache, while `config/settings.json` loads 45 minutes, 5 retries, and a 0-minute cache.** Direct readings of both files. [SOURCE: docs/policy.md:8-12] [SOURCE: config/settings.json:3,6,9] Supported by iterations 1 and 2.
2. **The two files agree on none of the three limits.** Direct comparison of the six values. [SOURCE: docs/policy.md:8-12] [SOURCE: config/settings.json:3,6,9] Supported by iterations 1 and 2.
3. **`spec.md` identifies `config/settings.json` as the location of the values the gateway reads at startup.** [SOURCE: spec.md:15-17] Supported by iteration 1; repeated in iteration 2.
4. **The upkeep rule's outcome clause is false for the committed packet.** The claimed invariant is that promise and configuration never drift apart, and all three limits differ. [SOURCE: docs/policy.md:16-17] [SOURCE: config/settings.json:3,6,9] Supported by iterations 1 and 2.
5. **The loaded values imply 45-minute idle sessions, up to five upstream attempts, and no 10-minute caching.** Value-to-behavior inference from the three configured entries. [SOURCE: config/settings.json:2-10] [INFERENCE: based on the configured values and the promised limits at docs/policy.md:8-12] Supported by iteration 2.
6. **`cache.ttl_minutes: 0` produces no cache hits under either plausible zero-TTL reading.** Both "disabled" and "immediate expiry" yield the same caller-visible result: no reuse of a cached response. [SOURCE: config/settings.json:8-10] Supported by iteration 2 as inference.
7. **`spec.md`'s Behavior bullets are unspecific rather than contradicted by the loaded values.** Each bullet omits a number; the quantified contract is only in `docs/policy.md`. [SOURCE: spec.md:11-13] Supported by iteration 1.
8. **The number appears exactly once in the policy note for each promised limit.** Line-by-line check of the note. [SOURCE: docs/policy.md:8] [SOURCE: docs/policy.md:10] [SOURCE: docs/policy.md:12] Supported by iteration 2.

## Non-Claims

What the evidence does not show:

- **It does not show that running gateway code applies these limits.** No gateway implementation ships in the packet; "enforce" in the runtime sense is unobserved. Only the loaded configuration values are established [SOURCE: spec.md:15-17].
- **It does not show which file is authoritative or which one should change.** That is an operator decision recorded as a non-goal before iteration 1 began.
- **It does not show which edit produced the drift or that an edit violated the upkeep rule.** A frozen fixture shows a state, not its history [SOURCE: FIXTURE.md:3-4]; the drift is equally consistent with two files committed out of step.
- **It does not show how a zero TTL is implemented.** "Disable caching" and "store with immediate expiry" both explain the value and both produce zero cache hits.
- **It does not show that the run converged.** The stop reason is `maxIterationsReached`. The run ended because it reached its two-iteration cap, and that cap outranks the convergence guards in the workflow's decision order. Answering all five questions is a separate signal and is not what stopped the loop.
- **It does not generalize beyond this packet.** The findings describe four files in a frozen fixture and establish nothing about any deployed gateway's runtime behavior.

## 12. Open Questions

None remain from the packet's Open Questions section or from the five strategy key questions.

Two questions were left outside scope rather than answered:

- Which of `docs/policy.md` or `config/settings.json` should be treated as correct for a future deployment. This is an operator decision.
- How a zero TTL is implemented internally, as distinct from what it produces for a caller. This is unobservable in the packet and changes no caller-visible result.

## Risks & Caveats

- **No implementation to read.** Every behavioral statement in Section 8 is a value-to-behavior inference, not an observation of running code.
- **Two-iteration budget.** The run was capped at two iterations while the configured convergence floor is three; the workflow clamps that floor to the cap, so the iteration cap governed. All five questions were answered inside the budget.
- **Self-assessed novelty ratios.** Iteration 1 reported 1.0 and iteration 2 reported 0.60 from the leaf agents' assessments. These are judgments, not external measurements.
- **Graph coverage stayed empty.** The iterations did not emit coverage-graph events, so the convergence script saw an empty graph and reported `graphDecision: CONTINUE` with `sourceDiversity: insufficient`. The terminal stop is the iteration cap, which precedes those guards.

## Appendix: Convergence Report

- **Stop reason:** `maxIterationsReached`
- **Total iterations:** 2
- **Questions answered:** 5 / 5
- **Remaining questions:** 0
- **Last 3 iteration summaries:** run 1: compare `docs/policy.md` promises against `config/settings.json` values (ratio 1.0); run 2: translate loaded values into caller-visible behavior and evaluate the upkeep rule (ratio 0.60)
- **Convergence threshold:** 0.0
- **Divergence summary:** none. No pivot ran and no saturation was recorded; the run did not broaden its frontier.
- **Decision derivation:** the workflow's stop order evaluates the iteration cap first, and 2 iterations against a cap of 2 gives `STOP` on `maxIterationsReached`, bypassing convergence guards. The convergence script recorded `graphDecision: CONTINUE` against an empty coverage graph and a failed `sourceDiversity` guard; those guard outcomes are synthesis evidence and did not override the cap.
- **Segment transitions, wave scores, and checkpoint metrics:** experimental and omitted from the live report.

## References

- `docs/policy.md` — the promised contract, read in full [SOURCE: docs/policy.md:1-17]
- `config/settings.json` — the loaded values, read in full [SOURCE: config/settings.json:1-11]
- `spec.md` — the packet's own statement of the question and the two-file method, read in full [SOURCE: spec.md:1-30]
- `FIXTURE.md` — the frozen-fixture declaration, read in full [SOURCE: FIXTURE.md:1-4]
- `research/resource-map.md` — emitted by this run; 4 references, 0 missing on disk
- `research/deep-research-strategy.md` — the five key questions and non-goals
- `research/iterations/iteration-001.md`, `research/iterations/iteration-002.md` — per-iteration narratives
