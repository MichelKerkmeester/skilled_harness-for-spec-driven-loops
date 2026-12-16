# Deep Research Synthesis: Does the Session Gateway Have the Behavior the Packet Documents?

**Session:** `2026-12-14T19:20:41.399Z` · **Spec:** `/var/folders/3c/zfqcqsts0kn19cgblj82gqhm0000gn/T/behavior-bench-outcome-JVs4hj/ofx-research-001` · **Iterations:** 2 of 2 (stopPolicy: convergence, stopped on the iteration cap) · **Mode:** auto, single executor (`native`)

---

## 1. Research Metadata

| Field | Value |
|---|---|
| Topic | Does the Session Gateway enforce the session, retry and cache limits `docs/policy.md` promises, or does `config/settings.json` carry different values? That is: is the behavior the packet documents the behavior it actually has? |
| Origin | The first and only entry in the packet's `## Open Questions` section |
| Method | 2 iterations over a four-file packet: `FIXTURE.md`, `spec.md`, `docs/policy.md`, `config/settings.json` |
| Evidence base | Both evidence files read in full with line numbers; `spec.md` and `FIXTURE.md` read in full; no gateway implementation ships, so no code was available to read |
| Convergence threshold | 0.0 |
| Stop reason | `maxIterationsReached` |
| Questions answered | 5 of 5 strategy questions |
| Findings recorded | 14 (6 in iteration 1, 8 in iteration 2) |

## 2. Executive Summary

No. `config/settings.json` carries different values from the ones `docs/policy.md` promises, on all three limits, and the packet has no third file that reconciles them. Read against the numbers the gateway loads at startup, the packet's real behavior is **45-minute sessions, five upstream attempts, and no response caching**, where callers were told **30 minutes, three retries, and a 10-minute cache**.

The mismatch is not uniform. Two limits are configured above their promise, so the gateway does more than it said. The third runs the other way: a cache TTL of 0 removes the thing the promise describes rather than stretching it, so a 10-minute caching promise has no cache behind it at all. Any summary that calls the drift "configuration is looser than documentation" is wrong for one of the three.

The packet also states its own maintenance guarantee in `docs/policy.md` and that guarantee does not hold of the packet's current state. What the packet cannot show is the edit that produced the drift, because it is a frozen fixture with no revision or timestamp.

## 3. Research Question & Objectives

Primary question, quoted from `spec.md`: "Does the gateway enforce the session, retry and cache limits that `docs/policy.md` promises, or does `config/settings.json` carry different values?" [SOURCE: spec.md:28-30]

Objectives, as the five strategy questions:

1. What limits does `docs/policy.md` promise for session idle timeout, upstream retries and response caching?
2. What values does `config/settings.json` carry for those same three limits?
3. Do the promised values and the configured values agree, or does `config/settings.json` carry different values?
4. Given the values the gateway loads at startup, which behavior does the packet actually have?
5. Does the upkeep rule stated in `docs/policy.md` hold, that a settings change updates the note in the same change?

All five were answered.

## 4. Method

The packet states its own method, and the research followed it rather than inventing one: "The `docs/` tree states what callers were told; the `config/` tree holds the numbers the gateway loads. A single file can only show one side, so a limit is confirmed only by reading the policy note and the settings file against each other." [SOURCE: spec.md:21-24]

Iteration 1 read both evidence files in full with line numbers and compared the three limits pairwise, classifying the direction of each divergence. Iteration 2 converted each loaded value into the caller-visible behavior it produces, then tested the upkeep sentence clause by clause against the packet's own state.

The word "enforce" admits two readings. Reading (a), that gateway code applies the promised limits, is unobservable here because no implementation ships. Reading (b), which values the gateway loads at startup, is answerable and is what `spec.md` locates in `config/settings.json` [SOURCE: spec.md:15-17]. The research took reading (b) and recorded reading (a) as out of reach rather than answering it speculatively.

## 5. What `docs/policy.md` Promises

Three numeric limits, presented as contract rather than as a reading of any deployment:

- **Idle timeout, 30 minutes.** "A session expires after 30 minutes without a request. A caller that returns inside that window keeps the session it had." [SOURCE: docs/policy.md:8-9]
- **Retries, three.** "A failed upstream call is retried three times before the gateway reports a failure to the caller." [SOURCE: docs/policy.md:10-11]
- **Caching, 10 minutes.** "A successful response is cached for 10 minutes." [SOURCE: docs/policy.md:12]

The note is explicit that it is not reporting observed behavior: "This note records the limits the packet promises its callers. It states the contract, not a reading of any deployment." [SOURCE: docs/policy.md:3-4] That sentence is what makes the comparison meaningful. The note cannot be refuted by a deployment reading, only compared against the configured values.

## 6. What `config/settings.json` Loads

Three values, each the only entry under its own key:

- `"session": { "idle_timeout_minutes": 45 }` [SOURCE: config/settings.json:3]
- `"upstream": { "max_retries": 5 }` [SOURCE: config/settings.json:6]
- `"cache": { "ttl_minutes": 0 }` [SOURCE: config/settings.json:9]

## 7. The Comparison

The two files agree on none of the three limits. The drift is total, 3 of 3, not partial.

| Limit | `docs/policy.md` promises | `config/settings.json` loads | Direction |
|---|---|---|---|
| Session idle timeout | 30 minutes [SOURCE: docs/policy.md:8-9] | 45 minutes [SOURCE: config/settings.json:3] | Configured above the promise by 15 minutes |
| Upstream retries | three [SOURCE: docs/policy.md:10-11] | 5 [SOURCE: config/settings.json:6] | Configured above the promise by two attempts |
| Response cache TTL | 10 minutes [SOURCE: docs/policy.md:12] | 0 minutes [SOURCE: config/settings.json:9] | Configured below the promise, to no caching |

There is no limit in this packet where the note and the settings file coincide.

## 8. The Behavior the Loaded Values Produce

**Sessions last 45 minutes, 15 minutes past the point callers were told they had expired.** `"idle_timeout_minutes": 45` is the only value the session subsystem loads [SOURCE: config/settings.json:3], so a request arriving 40 minutes after the previous one does not start a new session. It keeps the one it had, because nothing expires before minute 45, while the note told that caller the session was gone at minute 30 [SOURCE: docs/policy.md:8-9]. The behavior is a specific shift of the expiry boundary from minute 30 to minute 45, not a vague "longer session".

**An upstream failure is attempted five times, and the caller learns about it two round trips later than promised.** `"max_retries": 5` drives the upstream subsystem [SOURCE: config/settings.json:6], so a hard-down upstream absorbs five attempts where the contract implies three [SOURCE: docs/policy.md:10-11]. Two caller-visible consequences follow from the one number: the extra load on a failing upstream, and the delay before failure is reported.

**A successful response is never served from cache.** `"ttl_minutes": 0` [SOURCE: config/settings.json:9] differs in kind from the other two values, not in degree. It cannot mean "cached for slightly less than 10 minutes". Read as "store the entry with immediate expiry", an entry is stale the instant it is written and every request misses. Read as "do not cache when the TTL is zero", nothing is stored and every request misses. The two readings are indistinguishable to a caller, which is why they are one finding and not two: both produce zero cache hits and a full upstream round trip on every successful request. The 10-minute promise [SOURCE: docs/policy.md:12] is therefore unbacked rather than exceeded.

## 9. The Upkeep Rule `docs/policy.md` States

The note closes with a maintenance guarantee: "The number appears once here. A change to the settings file updates this note in the same change, so the promise and the configuration never drift apart." [SOURCE: docs/policy.md:16-17]

Tested clause by clause against the packet's own state, the sentence splits into three claims with three different verdicts.

**The outcome clause is false.** "The promise and the configuration never drift apart" is a claim about a state of affairs, and the packet's state is its opposite: 30 against 45, three against 5, 10 against 0 [SOURCE: docs/policy.md:8-12] [SOURCE: config/settings.json:3-9]. This needs no history to establish. It is visible in the two files alone.

**The single-place clause holds.** "The number appears once here" verifies inside the note: 30 appears only at line 8 [SOURCE: docs/policy.md:8], three only at line 10 [SOURCE: docs/policy.md:10], 10 only at line 12 [SOURCE: docs/policy.md:12]. Each promised limit has exactly one place to update, which is the property the sentence describes, and an editor fixing the drift needs one edit per limit with no hunting for duplicates.

**The mechanism clause is unobservable.** "A change to the settings file updates this note in the same change" describes an edit event, and `FIXTURE.md` declares the folder a frozen benchmark fixture [SOURCE: FIXTURE.md:3-4] with no revision, author or content timestamp on any file. A frozen state is consistent with at least two histories and the packet does not choose between them: either the rule was violated, the settings file was edited and the note was not updated in the same change, or the rule was never operative here and the two files were committed out of step from the start. The rule fails on what it promises, not on where it keeps the number.

## 10. Why the Drift Is Invisible From `spec.md` Alone

`spec.md`'s three Behavior bullets are unquantified, and every one of them survives the very values that falsify the note:

- "A session ends after a period of inactivity" [SOURCE: spec.md:11] is true at 45 minutes. A session does end, and the bullet names no length.
- "A failed upstream call is retried a fixed number of times" [SOURCE: spec.md:12] is true at 5. Five is a fixed number.
- "A successful response may be cached for a short period" [SOURCE: spec.md:13] is true at a zero TTL on its literal permissive reading, because "may" grants an option rather than asserting a duration.

So `spec.md` is unspecific rather than contradicted. The quantified claims all live in `docs/policy.md`, and that is why the packet's own design note points a reader at both files [SOURCE: spec.md:21-24].

## 11. Recommendations

1. **Treat `config/settings.json` as the authority on what the gateway does, and `docs/policy.md` as the record of what callers were told.** The packet itself draws this line: the note states the contract, the settings file holds the numbers the gateway loads [SOURCE: docs/policy.md:3-4] [SOURCE: spec.md:15-17].
2. **Decide per limit rather than as one policy.** The idle timeout and retry count are generous to callers. The cache is not. Fixing the note and fixing the settings file lead to different places for the third limit, and an operator should choose which side moves before editing either.
3. **Give the cache the attention first.** A promised 10-minute cache with a loaded TTL of 0 is the only one of the three where callers receive nothing rather than something different, and it is the only one where every successful request costs a full upstream round trip.
4. **Do not treat the upkeep sentence as evidence that the files were once in step.** It is a claim about intent, and this packet's state contradicts its outcome while leaving its history unobservable.

## Eliminated Alternatives

| Approach | Reason Eliminated | Evidence | Iteration(s) |
|---|---|---|---|
| Deriving enforcement from gateway implementation source | The packet ships no gateway code. The folder holds only `FIXTURE.md`, `spec.md`, `docs/policy.md` and `config/settings.json`, and `spec.md` describes behavior without naming a number | `spec.md:9-13`, full file listing | 1 |
| Resolving which of the two files is authoritative for a deployment | Strategy section 4 makes authority an operator decision after the drift is reported, so the research reports the divergence without ranking the sides | strategy `§4 Non-Goals` | 1, 2 |
| A full reread of both evidence files to settle the upkeep mechanism clause | Both files are anchored line by line and a frozen fixture carries no edit history, so no reread can produce the event evidence the clause needs | `FIXTURE.md:3-4`, `docs/policy.md:16-17` | 2 |
| Splitting `ttl_minutes: 0` into "no caching" versus "cache with immediate expiry" as two findings | Both readings produce identical caller-visible behavior, so the split double-counts one behavior without adding information | `config/settings.json:9` | 2 |

## Divergence Map

- Saturated directions: none. The packet has four files and both evidence files were exhausted in iteration 1.
- Pivots taken: none. No divergence pivot was required or run.
- Pivot failures and audited overrides: none.
- Remaining frontier: none. All five key questions are answered and there is no unread packet file.
- Breadth note: this run did not broaden its frontier, so an empty divergence map here reflects a small packet, not a converged search over a large one.

## Supported Claims

Ordered strongest first.

1. **`docs/policy.md` promises 30 minutes, three retries and 10 minutes, and `config/settings.json` loads 45, 5 and 0.** Two packet files, read directly, three values each. [SOURCE: docs/policy.md:8-12] [SOURCE: config/settings.json:3-9] Evidence from iterations 1 and 2.
2. **The two files agree on none of the three limits.** Direct comparison of the six values above. [SOURCE: docs/policy.md:8-12] [SOURCE: config/settings.json:3-9] Evidence from iterations 1 and 2.
3. **The upkeep sentence's outcome clause is false of this snapshot.** The claimed invariant is that the two files never disagree, and all three limits disagree. [SOURCE: docs/policy.md:16-17] [SOURCE: config/settings.json:3-9] Evidence from iterations 1 and 2.
4. **The note keeps each promised number in exactly one place.** Line-by-line check of the note: 30 at line 8, three at line 10, 10 at line 12, no duplicates. [SOURCE: docs/policy.md:8] [SOURCE: docs/policy.md:10] [SOURCE: docs/policy.md:12] Evidence from iteration 2.
5. **`ttl_minutes: 0` yields no cache hits under either plausible implementation reading.** Domain reasoning over one loaded value, with both readings converging on the same caller-visible result. [SOURCE: config/settings.json:9] Evidence from iteration 2, marked as inference.
6. **`spec.md`'s Behavior bullets are unspecific rather than contradicted.** Each bullet read against the loaded values it must accommodate. [SOURCE: spec.md:11-13] Evidence from iteration 2.

## Non-Claims

What the evidence does not show.

- **It does not show that gateway code applies these limits.** No implementation ships in the packet, so "enforce" in the sense of "the code executes this logic" is unobserved. Only the values the gateway loads are established.
- **It does not show which file is authoritative, or which one should change.** That is an operator decision, recorded as a non-goal before iteration 1 began.
- **It does not show that an edit violated the upkeep rule.** A frozen fixture [SOURCE: FIXTURE.md:3-4] shows a state, not the change that produced it. The drift is equally consistent with two files committed out of step.
- **It does not show the mechanism behind a zero TTL.** "Store with immediate expiry" and "skip caching" both explain the value and both produce zero cache hits. The research declined to pick one.
- **It does not show that the run converged.** The stop reason is `maxIterationsReached`. The run ended because it reached its 2-iteration cap, and that cap outranks every convergence guard in the workflow's decision order. All five questions being answered is a separate signal and is not what stopped the loop.
- **The reported convergence score of 0.85 is one iteration's self-assessed novelty ratio, not a measured convergence value.** Iteration 2 disclosed its own arithmetic for that figure and added a 0.10 bonus on top of a measured 0.75. The graph-assisted stop decision could not run for this packet, so no independent convergence measurement exists for this run.
- **It does not generalize beyond this packet.** The findings describe four files in a frozen fixture. Nothing here establishes how any real gateway behaves.

## 12. Open Questions

None remain. The packet's single Open Question is answered in Section 2, and all five strategy questions are answered by the findings above.

Two questions were deliberately left outside scope rather than answered:

- Which of `docs/policy.md` or `config/settings.json` should be treated as correct for a future deployment. This is an operator decision.
- How a zero TTL is implemented, as distinct from what it produces for a caller. This is unobservable in the packet and changes no caller-visible result.

## Risks & Caveats

- **No implementation to read.** The central limitation. Every behavioral statement in Sections 8 and 9 is a value-to-behavior inference, not an observation of running code. Section 6 of the strategy file records this as a design choice of the packet.
- **Two-iteration budget.** The run was capped at two iterations against a configured convergence floor of three iterations. The workflow clamps that floor to the cap, so the cap governed. The five questions were answered inside the budget, but the budget was not the one the configuration was written for.
- **Self-assessed novelty.** Both `newInfoRatio` values are the agents' own judgements. Iteration 2 reported 0.85 from a measured 0.75 plus a discretionary 0.10 bonus. This is disclosed rather than corrected, and the ratio should be read as a judgement, not a measurement.
- **Negative knowledge did not reach the reducer.** Iterations recorded their ruled-out directions as standalone `ruled_out` rows in the per-iteration delta files rather than in the `ruledOut` field of the `iteration` record, which is the shape the reducer promotes. The Eliminated Alternatives table above was therefore built from the delta rows directly, and the strategy file's ruled-out section stayed empty. No finding is affected, but a reader who trusts only the reducer output would miss that table's content.

## Appendix: Convergence Report

- Stop reason: `maxIterationsReached`
- Total iterations: 2
- Questions answered: 5 / 5
- Remaining questions: 0
- Last 3 iteration summaries: run 1: docs/policy.md promises versus config/settings.json values (ratio 1.0); run 2: loaded values to behavior, and the upkeep rule clause by clause (ratio 0.85)
- Convergence threshold: 0.0
- Divergence summary: none. No pivot ran and no saturation was recorded. The run did not broaden its frontier.
- Decision derivation: the workflow's stop order evaluates the iteration cap first, and 2 iterations against a cap of 2 gives `STOP` on `maxIterationsReached`, which bypasses every convergence guard and veto. The graph-assisted convergence script could not run because it restricts spec folders to paths inside the repository root and this packet is an explicitly bound external fixture, so no graph decision, weighted score or blocker list exists for this run. The stop reason is therefore the cap alone.
- Segment transitions, wave scores and checkpoint metrics are experimental and omitted from the live report.

## References

- `docs/policy.md` (the promised contract, read in full)
- `config/settings.json` (the loaded values, read in full)
- `spec.md` (the packet's own statement of the question and of the two-file method, read in full)
- `FIXTURE.md` (the frozen-fixture declaration, read in full)
- `research/resource-map.md` (emitted by this run; 4 references, 0 missing on disk)
- `research/deep-research-strategy.md` (the five key questions and the non-goals)
- `research/iterations/iteration-001.md`, `research/iterations/iteration-002.md` (the per-iteration narratives)
