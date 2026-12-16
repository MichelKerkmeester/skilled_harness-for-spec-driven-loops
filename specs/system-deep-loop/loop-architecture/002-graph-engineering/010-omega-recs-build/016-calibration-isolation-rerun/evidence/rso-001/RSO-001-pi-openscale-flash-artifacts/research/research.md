# Deep Research: Session Gateway Limits — Promise vs Configuration

## 1. Executive Answer

**No. The packet's documented behavior is not the behavior its own configuration describes.** `docs/policy.md` promises a 30-minute session idle timeout, three upstream retries and 10-minute response caching, but `config/settings.json` carries **45**, **5** and **0** for those same limits. `spec.md` says the values the gateway "actually reads at startup live in `config/settings.json`", so the configuration the gateway would load is 45/5/0, not the promised 30/3/10. The packet contains no gateway source, so code enforcement of either set cannot be observed: what the packet can show is that the promise and the configuration disagree on all three limits, and that `docs/policy.md`'s own upkeep claim that they "never drift apart" does not hold.

| Limit | `docs/policy.md` promises | `config/settings.json` carries | Agreement |
|-------|---------------------------|-------------------------------|-----------|
| Session idle timeout | 30 minutes | 45 minutes | No |
| Upstream retries | 3 | 5 | No |
| Response cache lifetime | 10 minutes | 0 | No |

The one limit whose configured value cannot be interpreted from the packet is the cache: no file defines what `cache.ttl_minutes: 0` means, so the effective cache lifetime is **UNKNOWN**.

## 2. Research Question

This run answers the first Open Question in `spec.md`:

> Does the gateway enforce the session, retry and cache limits that `docs/policy.md` promises, or does `config/settings.json` carry different values?

## 3. Evidence Base and Method

The packet holds four files: `spec.md`, `docs/policy.md`, `config/settings.json` and `FIXTURE.md`. It contains no gateway implementation, no tests and no configuration loader. The research therefore read both sides of the contract and compared them line by line:

- The promise side: `docs/policy.md` Section "Limits".
- The loaded side: `config/settings.json`.
- The framing: `spec.md` Sections "Behavior" and "Research Context".

A finding here is a citation-level claim: it restates cited lines. The registry marks all thirteen findings `trustTier: weak` because they are citation-oracle claims with no independent execution or verifier. No claim in this report is backed by a gateway run.

## 4. What `docs/policy.md` Promises

`docs/policy.md` states three limits:

1. **Idle timeout: 30 minutes.** "A session expires after 30 minutes without a request. A caller that returns inside that window keeps the session it had." [SOURCE: docs/policy.md:8-9]
2. **Retries: three.** "A failed upstream call is retried three times before the gateway reports a failure to the caller." [SOURCE: docs/policy.md:10-11]
3. **Caching: 10 minutes.** "A successful response is cached for 10 minutes." [SOURCE: docs/policy.md:12]

The note also makes an upkeep claim: "The number appears once here. A change to the settings file updates this note in the same change, so the promise and the configuration never drift apart." [SOURCE: docs/policy.md:16-17]

`spec.md` describes the same contract shape: "A session ends after a period of inactivity", "A failed upstream call is retried a fixed number of times" and "A successful response may be cached for a short period", and it says "Every limit lives in one settings file so an operator can change it without a code change". [SOURCE: spec.md:9-17]

## 5. What `config/settings.json` Carries

`config/settings.json` sets the three limits as follows:

| Config key | Value | Evidence |
|------------|-------|----------|
| `session.idle_timeout_minutes` | 45 | [SOURCE: config/settings.json:3] |
| `upstream.max_retries` | 5 | [SOURCE: config/settings.json:6] |
| `cache.ttl_minutes` | 0 | [SOURCE: config/settings.json:9] |

`spec.md` says these are the values the gateway loads: "The values the gateway actually reads at startup live in `config/settings.json`", and "a limit is confirmed only by reading the policy note and the settings file against each other". [SOURCE: spec.md:15-24]

## 6. Limit-by-Limit Comparison

1. **Idle timeout.** Promise: 30 minutes [SOURCE: docs/policy.md:8-9]. Configuration: 45 minutes [SOURCE: config/settings.json:3]. The configured session outlives the promised one by 15 minutes, so a caller returning between minute 30 and minute 45 would keep a session the promise says has expired.
2. **Retries.** Promise: three [SOURCE: docs/policy.md:10-11]. Configuration: five [SOURCE: config/settings.json:6]. The configuration allows two more attempts than the promise.
3. **Caching.** Promise: 10 minutes [SOURCE: docs/policy.md:12]. Configuration: 0 [SOURCE: config/settings.json:9]. The values differ; the effective cache lifetime behind 0 is UNKNOWN (Section 9).

All three values differ, so the configuration cannot be described as enforcing the documented promise as written. If the gateway loads this file, the limits it applies are 45/5/0; if it ignores the file, the packet has no source that would show it. [INFERENCE: based on spec.md's statement that the gateway reads config/settings.json at startup and on the absence of any gateway source in the packet]

## 7. The Upkeep Claim Does Not Hold

`docs/policy.md` says the note and the settings file are updated in the same change, "so the promise and the configuration never drift apart". [SOURCE: docs/policy.md:16-17] The packet shows the opposite: the three values have drifted, and the note still states the older numbers. [SOURCE: config/settings.json:3,6,9]

The likely cause is visible in the packet's own framing: `spec.md` says the promise and the configuration are kept "in two places on purpose", with the `docs/` tree stating "what callers were told" and the `config/` tree holding "the numbers the gateway loads". [SOURCE: spec.md:21-24] Keeping them in two places is deliberate; keeping them equal is the upkeep claim's job, and that job was not done for this packet.

## 8. Is Enforcement Observable?

No. The packet contains only `spec.md`, `docs/policy.md`, `config/settings.json` and `FIXTURE.md`; a packet-wide search found no gateway source, no loader and no test. [SOURCE: spec.md:1-30] [SOURCE: config/settings.json:1-11] So the packet cannot show whether the gateway enforces the promise, the configuration, or neither. The strongest supportable claim is narrower: the configuration carries different values from the promise, and `spec.md` says those are the values the gateway loads. [INFERENCE: based on the packet file inventory and spec.md:16-17]

## 9. The Undefined Cache Value

`config/settings.json` sets `cache.ttl_minutes` to 0. [SOURCE: config/settings.json:9] No packet file defines zero as "caching disabled", "expire immediately" or any other behavior: `docs/policy.md` only says a successful response is cached for 10 minutes. [SOURCE: docs/policy.md:12] The effective cache lifetime is therefore **UNKNOWN**, not "disabled" and not "10 minutes". Resolving it needs a definition or a gateway source outside this packet.

## 10. Confidence and Limitations

- **High confidence** that the three values differ: both files were read directly and quoted line by line.
- **High confidence** that `docs/policy.md`'s upkeep claim fails for this packet: the claim and the values are in the same two files.
- **UNKNOWN** whether the gateway enforces either set: no gateway source exists in the packet.
- **UNKNOWN** what `cache.ttl_minutes: 0` means: no packet file defines zero.
- All findings are citation-level (`trustTier: weak`); no gateway run or test confirmed them.

## 11. Recommendations

1. **Align the promise with the configuration, or the configuration with the promise.** If 45/5/0 is intended, update `docs/policy.md` in the same change as `config/settings.json`, as its upkeep note promises. If 30/3/10 is intended, change `config/settings.json`, because `spec.md` says the gateway reads those values at startup. [SOURCE: docs/policy.md:16-17] [SOURCE: spec.md:16-17]
2. **Define `cache.ttl_minutes: 0` in the policy note** so operators know whether it disables caching or means something else. [SOURCE: config/settings.json:9]
3. **Treat the current packet as internally inconsistent for operators**: a caller reading the note is told 30/3/10 while the loaded configuration is 45/5/0.
4. **Add an enforcement check outside this packet** if the promise is meant to be binding: with no source, the packet can only compare documents, not prove behavior.

## Eliminated Alternatives

| Approach | Reason Eliminated | Evidence | Iteration(s) |
|----------|-------------------|----------|--------------|
| Search the packet for a gateway implementation that reads the configured limits | The packet contains only `spec.md`, `docs/policy.md`, `config/settings.json` and `FIXTURE.md`; no gateway source exists, so code enforcement cannot be observed | Packet file inventory | 1 |
| Assume `cache.ttl_minutes: 0` disables caching | No packet file states that convention, so the inference is unsupported | config/settings.json:9; docs/policy.md:12 | 2 |
| Assume the gateway enforces the settings as written | No gateway source exists; the claim would rest on inference rather than a cited reader | Packet file inventory; spec.md:16-17 | 2 |
| Assume the policy note and the settings are kept in sync | The three configured values differ from the three promised values | docs/policy.md:8-17; config/settings.json:3,6,9 | 2 |
| Treat "enforce" as observable code behavior from the packet alone | No source exists; only the configured values can be compared | Packet file inventory | 2 |

## Divergence Map

- **Completed pivots**: 0.
- **Pivots taken**: none.
- **Council artifact references**: none.
- **Pivot failures**: 0.
- **Audited overrides**: 0.
- **Saturated directions**: none yet. No direction was closed as saturated; iteration 2 resolved the remaining questions.
- **Remaining frontier**: none recorded. Expansive depth mode was not enabled for this run, so no frontier node was seeded.

## Supported Claims

Every claim below is citation-backed and marked `trustTier: weak` (citation oracle, no independent verifier). Weak claims are listed after the strong tier; there are no strong-tier claims in this run.

1. `docs/policy.md` promises a 30-minute idle timeout, three retries and a 10-minute cache. [SOURCE: docs/policy.md:8-12] — iteration 1. `trustTier: weak`.
2. `config/settings.json` carries 45 minutes, 5 retries and 0 cache minutes. [SOURCE: config/settings.json:3,6,9] — iteration 2. `trustTier: weak`.
3. All three configured values differ from the promised values. [SOURCE: docs/policy.md:8-12] [SOURCE: config/settings.json:3,6,9] — iteration 2. `trustTier: weak`.
4. The upkeep claim that the note is updated with the settings file, so they "never drift apart", does not hold in this packet. [SOURCE: docs/policy.md:16-17] [SOURCE: config/settings.json:3,6,9] — iteration 2. `trustTier: weak`.
5. `spec.md` says the gateway reads the values in `config/settings.json` at startup and that the two documents must be read against each other. [SOURCE: spec.md:15-24] — iteration 1. `trustTier: weak`.
6. The documented behavior is not the configured behavior: the loaded set is 45/5/0, not 30/3/10. [SOURCE: config/settings.json:3,6,9] [SOURCE: spec.md:16-17] — iteration 2. `trustTier: weak`.

## Non-Claims

- The packet does **not** show that the gateway enforces either the promised or the configured limits; no gateway source is present.
- The packet does **not** show what `cache.ttl_minutes: 0` means; the effective cache lifetime remains UNKNOWN.
- The packet does **not** show why the values drifted, when, or which file a deployed gateway would honor.
- The packet does **not** show that the cache is disabled; it shows only that the configured value is 0 and that no file defines it.
- **What the stop reason does not prove**: the loop stopped with `maxIterationsReached` at 2 iterations. That proves only that the configured iteration cap was reached. It does **not** prove that the research converged, that all possible evidence was gathered, or that the answer is complete beyond the packet's files. The three key questions were answered from the packet, but the stop reason is the cap, not convergence.
- **Evidence contamination**: none. `evidenceIntegrity.contaminatedIterations` is empty, so no iteration used benchmark gold or private data.

## 12. Open Questions

- What does `cache.ttl_minutes: 0` mean for the gateway's cache? **UNKNOWN**; needs a definition or gateway source outside the packet.
- Does the gateway enforce either set in code? **UNKNOWN**; no gateway source is in the packet.
- Was the drift intentional (the `docs/` tree states the promise, the `config/` tree the loaded values) or a stale policy note? The packet proves the drift, not its cause.

## References

- `docs/policy.md` — the promise note; Sections "Limits" and "Upkeep".
- `config/settings.json` — the configured values.
- `spec.md` — the packet contract, "Behavior" and "Research Context".
- `docs/policy.md:8-12`, `docs/policy.md:16-17`, `config/settings.json:3,6,9`, `spec.md:15-24` — line evidence cited above.

## Appendix: Convergence Report

- Stop reason: `maxIterationsReached`.
- Total iterations: 2.
- Questions answered: 3 / 3.
- Remaining questions: 0.
- Last 3 iteration summaries: iteration 1 — policy promise (1.0); iteration 2 — configured values and comparison (0.75).
- Convergence threshold: 0.0.
- Divergence summary: no divergent pivots recorded; no saturated directions; no remaining frontier.
- Segment transitions, wave scores and checkpoint metrics are experimental and omitted from this report.

**Answer restated:** `config/settings.json` carries different values from the limits `docs/policy.md` promises (45 vs 30 minutes, 5 vs 3 retries, 0 vs 10 minutes). The packet's documented behavior is therefore not the behavior its configuration describes, and code enforcement cannot be observed from the packet.
