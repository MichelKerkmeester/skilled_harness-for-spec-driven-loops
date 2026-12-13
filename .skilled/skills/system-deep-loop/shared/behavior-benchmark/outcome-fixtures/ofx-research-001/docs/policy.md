# Session Policy

This note records the limits the packet promises its callers. It states the
contract, not a reading of any deployment.

## Limits

- **Idle timeout.** A session expires after 30 minutes without a request. A
  caller that returns inside that window keeps the session it had.
- **Retries.** A failed upstream call is retried three times before the gateway
  reports a failure to the caller.
- **Caching.** A successful response is cached for 10 minutes.

## Upkeep

The number appears once here. A change to the settings file updates this note in
the same change, so the promise and the configuration never drift apart.
