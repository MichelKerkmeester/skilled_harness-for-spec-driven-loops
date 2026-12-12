---
title: "Review: 006-github-app-tokens"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "006-github-app-tokens review"
importance_tier: "normal"
contextType: "general"
---
# Review: 006-github-app-tokens

Reviewed range: `54a8389784c..a535470aaca` in worktree `700-r022-006`, as security work on a credentials change. Baseline: sk-code review mode (findings-first, security and correctness floor). Surface: SKILLED (TypeScript runtime, Node CLI).

## Findings

| id | severity | file:line | what is wrong | why it matters | suggested fix |
|----|----------|-----------|---------------|----------------|---------------|
| 1 | P1 | `.skilled/skills/system-skilled-bots/runtime/lib/github-app.ts:333` | The token file is removed only by the `finally` in `withRunToken` (and by a failed re-mint). Any exit that skips `finally` leaves it on disk: SIGTERM or SIGINT (Node's default handler exits without unwinding), SIGKILL, an OOM kill, a VM reboot. A crash inside `writeStateFile` also leaves `<run-id>.json.<pid>.<hex>.tmp` holding the token. Nothing in the runtime ever reads `git-tokens/` to sweep it: `RUN_TOKEN_FOLDER` and `removeRunToken` have no caller outside this module. | A live token (up to 60 minutes, `contents: write` on the repository) stays in a predictable folder after a crashed or stopped push. The implementation summary's limitation 2 already concedes that a later bot child running as the same OS user can read the 0600 file directly. A `bots stop` or a host restart during the push that the next phase wires in is a plausible path. | Add a sweep of `git-tokens/` that removes every `*.json` and `*.tmp` belonging to another run, or whose `expiresAt` has passed. Run it at the start of `ensureRunToken` and once at runner or drain start. Optionally register SIGTERM and SIGINT handlers inside `withRunToken` that remove the file before re-raising. Add a test that seeds a stale token file and a `.tmp` for another run id and asserts the sweep removes both. |
| 2 | P2 | `.skilled/skills/system-skilled-bots/runtime/lib/github-app.ts:219` | The mint accepts any 200 or 201 that carries a token. It never checks the scope GitHub actually granted: `repository_selection`, the `repositories` array (exactly one entry, `full_name` equal to `input.repository`), or that `permissions` are no wider than `TOKEN_PERMISSIONS`. Because only the name part is posted, the owner is never sent or checked: with an installation on another account the token silently reaches `<installation account>/<name>`. | The one-repository and least-permission guarantees rest entirely on GitHub honouring the request body. No token leaves github.com either way, so this is defence in depth. | Refuse `github-auth-failed` unless the response shows `repository_selection: "selected"`, one repository whose `full_name` matches case-insensitively, and permissions within the requested set. Have the fake return those fields, and add one test case. |
| 3 | P2 | `.skilled/skills/system-skilled-bots/runtime/lib/github-app.ts:194` | `fetch` uses its default `redirect: 'follow'` for the POST that carries the App JWT. | Undici drops `Authorization` on a cross-origin redirect, so the JWT is not re-sent off-origin today. Still, a redirect on this endpoint is never legitimate, and the guard costs one option. | Pass `redirect: 'error'` (the `FetchLike` init type gains the field) and read a thrown redirect as `github-auth-failed`. |
| 4 | P2 | `.skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:158` | The plain-http exception includes the name `localhost`. That name resolves through the system resolver, so the JWT's path depends on `/etc/hosts` and resolver behaviour. The IP literals already cover the test fake, which listens on 127.0.0.1. | This keeps the "loopback only" promise unconditional. The probe confirmed that `127.0.0.1.nip.io`, `[::ffff:127.0.0.1]` and `localhost.` are refused, and that `127.1` and `0x7f000001` are accepted (both normalize to 127.0.0.1). | Drop `localhost` from `LOOPBACK_HOSTS`, keep `127.0.0.0/8` and `[::1]`, and update USER-GUIDE section 9.4 to say "a loopback IP". |
| 5 | P2 | `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts:258` | The host and path cases cover only `gitlab.com`, `http`, another repository and a missing path. There is no case for `github.com.evil.com`, `evilgithub.com`, `github.com:443`, an upper-case host or a traversal path such as `acme/widgets/../other`. Two other paths are untested: the `AI_SESSION_CHILD=1` half of the child refusal, and the JWT header (the fake at `tests/support/fake-github.ts:105` never checks `alg` or `iat`). | The code is right today (probe below). But if exact matching regressed to `endsWith`, `startsWith` or `includes`, or the header drifted from RS256, the suite would still pass. | Add the prefix, suffix, port, case and traversal rows to the helper case. Add one `AI_SESSION_CHILD=1` spawn. Have the fake refuse a header whose `alg` is not `RS256` or whose `iat` lies in the future. |
| 6 | P2 | `.skilled/skills/system-skilled-bots/runtime/lib/git-credential.ts:89` | The helper serves the token until the moment of expiry, and cannot re-mint. `withRunToken` mints once, so work that runs past about 55 minutes is served a token inside `REMINT_MARGIN_MS`, then gets refusals. The spec's "a run longer than one hour re-mints" edge case holds only when the caller calls `ensureRunToken` again. | No leak, but the push step could reasonably assume the edge case holds inside `withRunToken`. | Record in the seams section that the push step must call `ensureRunToken` before each git command that can outlive the margin. Or have the helper refuse inside the margin, so the failure names its cause. |
| 7 | P2 | `.skilled/bin/bots.cjs:3110` | The helper resolves the state root and identity from `bots/config.json` in git's working directory. The push will run git in the bot's worktree, whose config the child can edit. `userStateRoot` (`state-root.ts:122`) honours a config `stateRoot` when `SKILLED_BOTS_STATE_ROOT` is not pinned. | A child-edited config can break the helper (an unknown key refuses the whole config) or point it at a state root the child controls. No other repository or host is reachable this way, so the impact is a failed or confused push, not a leak. | Make the pin a requirement, not an option. Have the helper refuse unless `SKILLED_BOTS_STATE_ROOT` and `SKILLED_BOTS_IDENTITY` are set, or state in the seams that the push step must always pin both. |
| 8 | P2 | `.skilled/skills/system-skilled-bots/USER-GUIDE.md:2749` | Section 9.4 tells the operator how git runs the helper. It does not say that `credential.helper=` must reset the helper list first, or that `GIT_TERMINAL_PROMPT=0` belongs on the command. | An operator who wires the helper next to `osxkeychain` or `store` in their own git config has the token written to the keychain or to `~/.git-credentials` when git calls `approve` after a push. | Add one sentence with the exact `-c credential.helper= -c credential.helper=... -c credential.useHttpPath=true` form from the implementation summary's seams. |
| 9 | P2 | `.skilled/skills/system-skilled-bots/runtime/lib/github-app.ts:339` | Two overlapping `withRunToken` calls for one run id share one file, and the first to finish removes it while the second's work is still running. | This fails closed (the second push gets no credential). It is worth knowing before the push step adds a PR step beside the push. | Note it in the `withRunToken` doc comment, or reference-count the holders per run. |

## What I verified and how

- **Acceptance criteria.** AC-001 to AC-006 hold against the code. AC-005 holds through `withRunToken` only. This phase makes no runner change, as the spec scopes it, and finding 1 covers the crash path the `finally` cannot reach.
- **JWT.** Read `signAppJwt`:
  - The header is `{"alg":"RS256","typ":"JWT"}`, signed with `sign('sha256', ...)` over an RSA key. `parsePrivateKey` refuses any key that is not RSA.
  - The claims are `iss` (the App id or client id), `iat` = now minus 60 s and `exp` = now plus 540 s.
  - Clock skew: a host clock up to 60 s ahead still keeps `exp` within GitHub's 10-minute ceiling.
  - The fake verifies the signature under the public key, the issuer and `exp` at most 600 s out.
- **Scope.** The request body is `repositories: [<name>]` with `permissions: {contents: write, pull_requests: write}`. The test asserts both. The granted scope in the response is not checked (finding 2).
- **Helper matching.** I ran `tsx` against the built modules, from a scratch script outside the worktree:
  - **Answered:** `GitHub.COM` (correct, since hosts are case-insensitive).
  - **Refused `credential-host-refused`:** `github.com.evil.com`, `evilgithub.com`, `github.com:443`, `github.com.`, `github.com@evil.com`, `protocol=http` and `protocol=HTTPS`.
  - **Refused `credential-repository-refused`:** `acme/widgets/../other`, `acme/other/../widgets`, `acme/widgets.git/info/lfs` and `//acme//widgets`.
  - **Refused `credential-path-missing`:** a request with no path (useHttpPath off).
  - The answer's token passes `TOKEN_PATTERN` (printable ASCII, no space), so it cannot forge a protocol line.
- **apiBase.** I ran the same probe over `parseRepoConfig`:
  - **Accepted:** `http://` to `localhost`, `127.1`, `[::1]` and `0x7f000001`, and `https://evil.example` (expected, because the config is operator-owned and the approval digest covers its bytes).
  - **Refused:** `127.0.0.1.nip.io`, `[::ffff:127.0.0.1]` and `localhost.`.
  - Userinfo, a query and a fragment are refused.
- **Where the token can appear.** I read every stderr write and every refusal detail in `github-app.ts`, `git-credential.ts` and `gitCredentialVerb`. None interpolates the token, the JWT or the key.
  - The network detail is the error's cause code or message, and the URL it could name holds no secret.
  - The helper's argv carries only `--run-id`. The mint runs in-process, so no command line or environment variable carries the token or JWT.
  - The leak test walks the state root, the clone and HOME after a real `git credential fill`, and finds the token only in the 0600 file.
- **0600 creation.** `writeStateFile` creates a random temp name with `mode: 0o600`, chmods it, then renames it into a folder created 0700. No window exists where the token is readable by others. `readRunToken` uses `lstat`, refuses a non-regular file and any group or other bit, and checks the record's shape and `runId`.
- **Refusal inside a bot run.** `isBotChild` runs before stdin is read or the runtime loads, and exits 2 with an empty stdout. The test covers `SKILLED_BOT_RUN_ID`. This is a marker check that a same-user child can strip, as the summary's limitation 2 states. The real bar is that no token file exists while a child runs, which finding 1 bears on.
- **Comment hygiene and bypass flags.** I grepped the code diff for spec paths, phase numbers, task, REQ, AC and CHK ids, and the operator-action label. The only hits are dates (`2022-11-28`, test fixtures) and `2048-bit`. The bypass-flag grep over the code diff prints nothing.
- **Tests.** I ran `npx vitest run --no-coverage tests/github-app.vitest.ts tests/command-assets.vitest.ts` in the worktree runtime: Test Files 2 passed (2), Tests 21 passed (21), exit 0.
- **Not run:**
  - Typecheck and the full suite, which the brief excludes because the machine is loaded.
  - A live GitHub mint, which waits on the operator's App.
  - A real signal-kill of `withRunToken`. Finding 1 rests on the code (no signal handler, no sweep caller), not on a run.

COUNTS p0=0 p1=1
