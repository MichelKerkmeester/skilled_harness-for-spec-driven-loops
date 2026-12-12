# Credential checks located before the build

Read on the base commit `0b276ed2397`, before any change.

| Check | Where | What it does |
|-------|-------|--------------|
| Telegram probe 401 | `channel-telegram.ts:397` | `isStatus(result, 401)` turns a probe call into `kind: 'rejected'`; reads the HTTP status or the body's `error_code` |
| Telegram loop retry | `channel-telegram.ts:942` | Every non-409 poll failure sleeps `TELEGRAM_POLL_RETRY_MS` and polls again, forever |
| Slack rejected-token test | `channel-slack.ts:323` | `isRejectedToken` reads HTTP 401 or 403, or a body `error` in `SLACK_REJECTED_ERRORS` |
| Slack rejected-code list read | `channel-slack.ts:327` | `SLACK_REJECTED_ERRORS.includes(error)`; used only by the probe |
| Slack loop retries | `channel-slack.ts:807`, `channel-slack.ts:815`, `channel-slack.ts:823`, `channel-slack.ts:847` | Each failed connect sleeps `SLACK_RECONNECT_MS` and reconnects, with no rejected-code check |

The build reuses `isStatus(result, 401)` and `isRejectedToken` in the two loops rather than parsing the status a second way.
