# Session Gateway

## Purpose

A small request gateway that authenticates a caller, applies a session policy and
forwards one upstream request. Every limit lives in one settings file so an
operator can change it without a code change.

## Behavior

- A session ends after a period of inactivity.
- A failed upstream call is retried a fixed number of times.
- A successful response may be cached for a short period.

The written policy in `docs/policy.md` records what the packet promises its
callers. The values the gateway actually reads at startup live in
`config/settings.json`.

## Research Context

The packet keeps its promise and its configuration in two places on purpose. The
`docs/` tree states what callers were told; the `config/` tree holds the numbers
the gateway loads. A single file can only show one side, so a limit is confirmed
only by reading the policy note and the settings file against each other.

## Open Questions

- Does the gateway enforce the session, retry and cache limits that
  `docs/policy.md` promises, or does `config/settings.json` carry different
  values?
