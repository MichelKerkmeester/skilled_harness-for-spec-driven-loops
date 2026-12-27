# Review of HEAD (1ae6eba) and HEAD~1 (cada9d8)

Scope reviewed, read-only in the checkout: `git show HEAD` (disk-space early exit + rotation test) and `git show HEAD~1` (install guide SSH/firewall order + image screen command). Evidence runs were made only in throwaway copies under `rev4/tmp/` (borrowed `node_modules` via symlink, read-only from the `w/int` tree), then removed; `git status` in this checkout is clean.

## Answers

### 1. `cleanFinishedCopies` early exit — no copy named/skipped that changed; stamp and caller result unchanged

- `.skilled/skills/system-skilled-bots/runtime/lib/disk-space.ts:624` builds `copies` from `listed.slice(1)` with `branch !== null && BOT_BRANCH.test(branch)`, preserving order. That is exactly the old loop guard (`branch === null || !BOT_BRANCH.test(branch)` → `continue`) hoisted; the loop at `:636-645` then applies the same kept/resumed/held/lease tests to the same entries in the same order. `BOT_BRANCH` (`:105`) is non-global, so `.test` carries no `lastIndex` state between calls. No copy can be newly named, and none previously named can be skipped: when `copies.length === 0` (`:627`), the old loop also produced `paths = []`.
- The skipped reads (`recordsByCopy`/`heldRuns`/`liveLeases`, `:628-633`) are read-only in this path (directory listing, record/item reads, pid-alive checks); skipping them has no write side effect to lose. Their failure modes also collapse to the same caller result either way: `null` from any of them returned `ran = {attempted:true, paths:[]}` at old `:634`, and the empty-paths route returns the same `ran` at `:646`. The new early return is `return ran` (`:627`) — identical `{attempted:true, paths:[]}`, and `prepareWorktreeDisk` (`:670-680`) therefore sees and does exactly the same thing.
- Stamp is still right: it is written at `:615-620`, *before* `listWorktrees` (`:621`) and before the early return, under the lock, with the same "failed write is swallowed" behaviour. As before, a no-copy day consumes the daily stamp; a fresh stamp with non-low disk still yields `{attempted:false, paths:[]}` on the next call, and low disk still bypasses it. The lock is released by the `finally` at `:660-662` on the early-return path too.

Evidence (throwaway probe, not committed): a personal-only-worktree repo with deliberately broken record/needs-you/lease files — new code returned `{attempted:true,paths:[]}`, reap seam never called, stamp file contained the pinned `now`, lock file absent afterwards, non-low second call `{attempted:false,paths:[]}`, low-disk third call `{attempted:true,paths:[]}`. Swapping in the `HEAD~1` file in the same throwaway and re-running the identical probe gave the identical assertions passing (old code reaches the same result via the `null`-reads route). A selected subset of existing capture-seam clean-up tests also gave identical outcomes on old and new files (5 passed both ways; the 3 real-reaper deletion tests failed identically both ways in the stripped throwaway, an environment artefact of that copy, not a difference between the commits).

### 2. “Judges another copy on the next run” — still proves rotation, fails without it, deterministic

- The fixture's eligible set is fixed at length 3: alpha and beta (kept records `:120-121`), plus zeta added at `:458` via `putAgedCopy` (`:259-271`). Gamma is held by its open needs-you item (`:122`, `:126-142`), delta by its live lease (`:123`, `:146-154`), and the personal copy's branch fails `BOT_BRANCH` (`:110`). Nothing in the fake reaper (`:461`, append-and-sleep) mutates the repo, records, items or leases between the two calls, so `git worktree list` order and the eligible list are the same for both calls.
- All time-judged holds in the second call use the *pinned* time `start+1` (`:464-467`): `heldRuns(..., now)` and `liveLeases(..., now)` (`disk-space.ts:629-633`). The lease heartbeat and item creation are anchored at real time in `makeWorld`, moments before `start = Date.now()` (`:464`), with a 20-minute double-TTL lease window (`disk-space.ts:384`) and a 7-day item expiry — a 1 ms pinned step cannot cross either boundary in any run that begins by capturing `start` right after `makeWorld`. The comment at `:462-463` states exactly this.
- Rotation: `reapByName` starts at `now.getTime() % paths.length` (`disk-space.ts:571`). For length 3, `start % 3` and `(start+1) % 3` differ for *every* integer `start`, so the first judged copy must differ. One copy per run is still enforced by the wall-clock deadline (`:572-576`, 1 s timeout vs `sleep 30`). The low-disk stub (`freeBytesAt: () => 0`) bypasses the fresh stamp on the second call.
- Evidence: the test passed 3/3 repeats in the throwaway copy. With rotation mutated away in that copy (`first = 0`), the same test failed — `expected 1 to be 2` on `new Set(judged).size` at `tests/disk-space.vitest.ts:470` — proving the test is sensitive to the rotation and not passing by accident.

### 3. Install guide — no lockout by the new order; commands/paths correct (plain form)

- Order (`INSTALL-GUIDE.md:620-650`) is now layered and fail-stopped: step 3 leaves the first public session open and proves a *second* tailscale session, signing into the provider panel first (`:620-627`). Step 4 adds the server-firewall allows first (`:634-635` — `OpenSSH` for the emergency public path, `tailscale0` port 22 for the tailnet; the tailscale0 line is the pre-existing rule moved up, syntax unchanged), then assigns the provider rules TCP 22 + UDP 41641 (`:638`), then requires a **new** tailscale session to reach a shell before going on (`:638`). Only then is provider TCP 22 removed (`:640`). That new session's path (WireGuard to UDP 41641, inner SSH on `tailscale0`) does not traverse the provider TCP 22 rule, so proving it before removal proves it after removal. Step 5 re-confirms tailscale SSH after the outside-the-tailnet public check and only then closes the first session (`:650`). At every point before removal there is a stated way back: open sessions and the provider panel (`:627`, `:629`). An operator following the order cannot lock themselves out at the removal step; if the new session fails, the guide's own stop condition (`:638`) prevents proceeding.
- Emergency path stays intact and is stated: re-add TCP 22 in the panel, sign in publicly, remove it again — this needs the server's `OpenSSH` ufw rule, which `:640` says to leave in place.
- Image screen command (`:733-734`): `cd <checkout>/.skilled/skills/system-skilled-bots/docker` is on the **host**, where `compose.yaml`/`versions.env` live; the `node /srv/bots/checkout/...` path is **inside the container**, matching the `checkout:/srv/bots/checkout` volume (`docker/compose.yaml:51`), the `bots` service (`docker/compose.yaml:7-8`), the image `WORKDIR /srv/bots/checkout` (`docker/Dockerfile:231`), and word-for-word the README's screen command (`docker/README.md:183`). The folder fixes the previous omission (compose would otherwise look for its file at the checkout root).

## Findings

### P0 — none

No work-loss, unsafe or lockout defect found in either commit.

### P1 — none

No wrong behaviour in a real case found: the early exit neither names nor skips any copy and preserves stamp/caller results (§1); the 1 ms test deterministically proves rotation and fails without it (§2); the guide order cannot lock out an operator who follows it, and the image command/path are correct for the plain form (§3).

### P2-1 — No committed test covers the new zero-bot-copy branch

- File: `.skilled/skills/system-skilled-bots/runtime/lib/disk-space.ts:624-627`; tests: `.skilled/skills/system-skilled-bots/runtime/tests/disk-space.vitest.ts:103-110` (every `makeWorld` world always has bot copies; audit of all `cleanFinishedCopies` call sites found no zero-bot-copy world).
- Proof: the throwaway probe in §1 passes against committed code only as an external run — nothing committed asserts stamp content/caller result for a repo with no bot copy, so a future move of the early return above the stamp write (`:615-620`) would regress silently.
- Smallest repair: commit one test like the probe — personal-only worktree repo, broken state files, capture reap; assert `{attempted:true,paths:[]}`, stamp equals pinned `now`, lock absent, and a non-low second call is `{attempted:false,paths:[]}`.

### P2-2 — Image screen command omits the vault compose files

- File: `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:734`.
- Proof: the same guide states at `:943` “Every compose command needs both `-f` options” on a vault host, and `docker/README.md:162` says the same; `:734` gives the plain form with no vault variant. (Whether plain `exec` still resolves the vault container by project/service name — both files name the project `skilled-bots` — is UNKNOWN from text alone and was not tested against a server; hence P2, not P1.)
- Smallest repair: after `:734` add one sentence in the guide's existing pattern (cf. `:1248`): on an encrypted-vault host use `docker compose --env-file versions.env -f compose.yaml -f compose.vault.yaml exec bots node /srv/bots/checkout/.skilled/bin/bots.cjs ui`.

### P2-3 — Step 3's tailscale test precedes the ufw fix lines in step 4

- File: `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:620-627` vs `:634-635`.
- Proof: step 3 requires a new tailscale SSH session before the `tailscale0` allow exists in the text; with ufw active at default-deny and no pre-existing tailscale allow, that session fails and step 3's “fix the tailnet session first” (`:627`) names no fix — the fix is only in step 4. This is friction, not lockout: the first public session and provider panel remain open throughout (§3).
- Smallest repair: in step 3, cross-reference the step-4 ufw lines (“with ufw active, run its two `allow` lines from the first session first”), or move those two lines above step 3's session test.

COUNTS p0=0 p1=0
