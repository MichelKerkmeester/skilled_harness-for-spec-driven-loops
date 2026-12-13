#!/usr/bin/env bash
# Test harness for the bots leg of the post-rewrite hook.
#
# WHY: an amend is a commit, so post-commit queues a request for the new SHA while the
# request for the old one still waits, and a rebase does the same once per replayed
# commit. The post-rewrite leg reads git's old and new pairs and supersedes the waiting
# request of each old SHA, so one live request per git-hook bot remains, for the new
# SHA. Each row rewrites through the real post-commit and post-rewrite hooks in a temp
# repository and reads what sits in the watched and quarantine folders of a temp state
# root. Nothing here touches a real repository, a real hooks folder or the real state root.
#
# Exit 0 = all pass, 1 = any failure.
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE="$(cd "$HERE/../../../.." && pwd)"
BOTS_CLI="$SOURCE/bin/bots.cjs"
NODE_BIN="$(command -v node)"
GIT_BIN="$(command -v git)"

pass=0; fail=0
chk() { # <actual> <expected> <name>
  if [[ "$1" == "$2" ]]; then echo "PASS: $3"; pass=$((pass + 1))
  else echo "FAIL: $3 (got '$1' want '$2')"; fail=$((fail + 1)); fi
}

T="$(cd "$(mktemp -d "${TMPDIR:-/tmp}/post-rewrite-leg-test.XXXXXX")" && pwd -P)"
trap 'rm -rf "$T"' EXIT

# A clean environment: temp HOME and state root, no system git config, no switch or run marker inherited.
export HOME="$T/home" GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null XDG_STATE_HOME="$T/state"
mkdir -p "$HOME" "$XDG_STATE_HOME"
unset GITHUB_REPOSITORY SKILLED_BOT_RUN_ID SKILLED_BOTS_STATE_ROOT SYSTEM_BOTS_ENQUEUE_DISABLED SYSTEM_HOOKS_DISABLED \
  MK_HOOKS_DISABLED SPECKIT_AUTOSYNC SPECKIT_LIVE_BRANCH HOOK_FLAGS_CONFIG GIT_DIR GIT_WORK_TREE AI_SESSION_CHILD

# The hooks are reached only through this temp hooks folder. post-commit is the real one too,
# so an amend queues the new SHA's request the way it does on a real machine.
mkdir -p "$T/hooks"
ln -s "$SOURCE/scripts/git-hooks/post-commit" "$T/hooks/post-commit"
ln -s "$SOURCE/scripts/git-hooks/post-rewrite" "$T/hooks/post-rewrite"
# A counting hook beside them would replace the real one, so post-commit's runs are counted from the queue instead.

mkdir -p "$T/shim"
printf '#!/bin/sh\necho called >> "%s"\n' "$T/bots-shim.log" > "$T/shim/bots"
chmod +x "$T/shim/bots"
export PATH="$T/shim:$(dirname "$NODE_BIN"):$(dirname "$GIT_BIN"):/usr/bin:/bin"

QUEUE="$XDG_STATE_HOME/system-skilled-bots/acme%2Frewritten/requests"

toolchain() { # toolchain <repo>: a source tree whose CLI and resolver are the real ones
  mkdir -p "$1/.skilled/skills/system-spec-kit" "$1/.skilled/bin" "$1/.skilled/hooks/shared" "$1/.skilled/scripts/git-hooks/lib"
  printf -- '---\nname: system-spec-kit\n---\n' > "$1/.skilled/skills/system-spec-kit/SKILL.md"
  ln -s "$BOTS_CLI" "$1/.skilled/bin/bots.cjs"
  ln -s "$SOURCE/hooks/shared/hook-flags.sh" "$1/.skilled/hooks/shared/hook-flags.sh"
  ln -s "$SOURCE/scripts/git-hooks/lib/autostash-orphan-guard.sh" "$1/.skilled/scripts/git-hooks/lib/autostash-orphan-guard.sh"
}

fixture() { # fixture <repo> <config json>: a trusted repository with two git-hook bots
  git init -q "$1"
  toolchain "$1"
  local bot
  for bot in on-commit lint-commit; do
    mkdir -p "$1/bots/$bot"
    printf -- '---\nid: %s\ntrigger: {kind: git-hook}\nruntime: {kind: cli-codex}\nisolation: shared\n---\nReview the commit.\n' "$bot" \
      > "$1/bots/$bot/BOT.md"
  done
  printf '%s\n' "$2" > "$1/bots/config.json"
  printf 'seed\n' > "$1/file.txt"
  git -C "$1" add -A
  g "$1" -c core.hooksPath=/dev/null commit -q -m seed
  git -C "$1" config --local skilled.trustRepoHooks true
  git -C "$1" config --local core.hooksPath "$T/hooks"
}

g() { # g <repo> [git args]: git in a repository under a fixed identity
  local repo="$1"; shift
  git -C "$repo" -c user.email=t@example.com -c user.name=test "$@"
}

change() { # change <repo> <file> <message> [VAR=value ...]: commit one change through the hooks
  local repo="$1" file="$2" message="$3"; shift 3
  printf '%s\n' "$RANDOM" >> "$repo/$file"
  git -C "$repo" add "$file"
  env "$@" git -C "$repo" -c user.email=t@example.com -c user.name=test commit -q -m "$message" 2>"$T/last-stderr"
  echo $?
}

amend() { # amend <repo> [VAR=value ...]: amend HEAD through the hooks; prints the exit status
  local repo="$1"; shift
  env "$@" git -C "$repo" -c user.email=t@example.com -c user.name=test commit -q --amend -m "amended $RANDOM" 2>"$T/last-stderr"
  echo $?
}

# live_for <sha> <bot>: how many waiting requests of one bot key on one SHA
live_for() {
  local count=0 file
  for file in "$QUEUE"/inbox/*.json; do
    [[ -e "$file" ]] || continue
    if grep -q "\"idempotencyKey\": \"git-commit:$1\"" "$file" && grep -q "\"workflowId\": \"$2\"" "$file"; then count=$((count + 1)); fi
  done
  echo "$count"
}
inbox_count() { ls -A "$QUEUE/inbox" 2>/dev/null | wc -l | tr -d ' '; }
superseded_count() { grep -l '"reason": "superseded"' "$QUEUE"/quarantine/*.reason.json 2>/dev/null | wc -l | tr -d ' '; }

OPTED_IN='{"identity": "acme/rewritten", "gitHookTrigger": true}'

# ── 1. an amend leaves one live request per bot, for the new SHA ──
fixture "$T/repo" "$OPTED_IN"
chk "$(change "$T/repo" file.txt first)" "0" "a commit through both hooks exits 0"
old="$(git -C "$T/repo" rev-parse HEAD)"
chk "$(live_for "$old" on-commit)$(live_for "$old" lint-commit)" "11" "the commit queues one request per git-hook bot"
chk "$(amend "$T/repo")" "0" "an amend through both hooks exits 0"
chk "$(wc -c < "$T/last-stderr" | tr -d ' ')" "0" "an amend that supersedes prints nothing on stderr"
new="$(git -C "$T/repo" rev-parse HEAD)"
chk "$(live_for "$new" on-commit)$(live_for "$new" lint-commit)" "11" "the amended commit has one live request per bot"
chk "$(live_for "$old" on-commit)$(live_for "$old" lint-commit)" "00" "the old SHA has no live request left"
chk "$(inbox_count)" "2" "exactly one live request per bot remains"
chk "$(superseded_count)" "2" "each old request sits in quarantine as superseded"
chk "$(grep -l "rewritten as $new" "$QUEUE"/quarantine/*.reason.json 2>/dev/null | wc -l | tr -d ' ')" "2" "each superseded reason names the new SHA"

# ── 2. a request a drain already claimed is left alone ──
claimed_old="$new"
mkdir -p "$QUEUE/claimed"
for file in "$QUEUE"/inbox/*.json; do mv "$file" "$QUEUE/claimed/"; done
chk "$(amend "$T/repo")" "0" "an amend of a commit whose requests are claimed exits 0"
newer="$(git -C "$T/repo" rev-parse HEAD)"
chk "$(ls -A "$QUEUE/claimed" | wc -l | tr -d ' ')" "2" "the claimed requests stay claimed"
chk "$(live_for "$newer" on-commit)$(live_for "$newer" lint-commit)" "11" "the amended commit still gets its own requests"
chk "$(superseded_count)" "2" "nothing claimed is superseded"
rm -rf "$QUEUE/claimed"
: "$claimed_old"

# ── 3. a rebase replays each commit through post-commit, and the leg supersedes every old SHA ──
base="$(git -C "$T/repo" rev-parse --abbrev-ref HEAD)"
g "$T/repo" checkout -q -b topic
for n in 1 2 3; do chk "$(change "$T/repo" "topic$n.txt" "topic $n")" "0" "topic commit $n exits 0"; done
olds="$(git -C "$T/repo" rev-list --reverse "$base"..topic)"
g "$T/repo" checkout -q "$base"
chk "$(change "$T/repo" side.txt side)" "0" "a commit on the base exits 0"
g "$T/repo" checkout -q topic
before_inbox="$(inbox_count)"
g "$T/repo" rebase -q "$base" >/dev/null 2>"$T/last-stderr"; rc=$?
chk "$rc" "0" "a rebase of three commits through both hooks exits 0"
news="$(git -C "$T/repo" rev-list --reverse "$base"..topic)"
stale=0; fresh=0
for sha in $olds; do stale=$((stale + $(live_for "$sha" on-commit) + $(live_for "$sha" lint-commit))); done
for sha in $news; do fresh=$((fresh + $(live_for "$sha" on-commit) + $(live_for "$sha" lint-commit))); done
chk "$stale" "0" "no replaced SHA keeps a live request"
chk "$fresh" "6" "every replayed SHA has one live request per bot"
chk "$(inbox_count)" "$before_inbox" "a rebase of n commits leaves n live requests per bot, not 2n"
# The replayed SHAs were queued by post-commit before the leg ran: post-commit fires once per replayed commit.
echo "NOTE: rebase replayed $(echo "$news" | wc -l | tr -d ' ') commits; live requests for them: $fresh"

# ── 4. a cherry-pick is a new commit beside the old one, and both keep their requests ──
g "$T/repo" checkout -q "$base"
picked="$(echo "$news" | tail -1)"
g "$T/repo" cherry-pick "$picked" >/dev/null 2>&1; rc=$?
chk "$rc" "0" "a cherry-pick exits 0"
copy="$(git -C "$T/repo" rev-parse HEAD)"
chk "$(live_for "$picked" on-commit)$(live_for "$copy" on-commit)" "11" "a cherry-pick keeps the picked commit's request and queues its copy's"

# ── 5. a rewrite inside a bot run, or with the leg switched off, supersedes nothing ──
chk "$(change "$T/repo" file.txt guarded)" "0" "a commit before the guarded amends exits 0"
guarded="$(git -C "$T/repo" rev-parse HEAD)"
chk "$(amend "$T/repo" SKILLED_BOT_RUN_ID=run-1)" "0" "an amend inside a bot run exits 0"
chk "$(live_for "$guarded" on-commit)" "1" "an amend inside a bot run supersedes nothing"
chk "$(amend "$T/repo" SYSTEM_BOTS_ENQUEUE_DISABLED=1)" "0" "an amend with the leg switched off exits 0"
chk "$(live_for "$guarded" on-commit)" "1" "the off switch supersedes nothing"

# ── 6. an opted-out repository starts no bots process for a rewrite ──
fixture "$T/opted-out" '{"identity": "acme/rewritten", "gitHookTrigger": false}'
chk "$(change "$T/opted-out" file.txt one)" "0" "a commit in an opted-out repository exits 0"
chk "$(amend "$T/opted-out")" "0" "an amend in an opted-out repository exits 0"
chk "$(wc -c < "$T/last-stderr" | tr -d ' ')" "0" "an opted-out amend prints nothing on stderr"

# ── 7. a refused rewrite leaves one bots: line and the amend still succeeds ──
export XDG_STATE_HOME="$T/state-refused"
mkdir -p "$XDG_STATE_HOME"
fixture "$T/refused" '{"gitHookTrigger": true}'
chk "$(change "$T/refused" file.txt one)" "0" "a commit with no identity exits 0"
chk "$(amend "$T/refused")" "0" "an amend whose supersede is refused exits 0"
chk "$(grep -c '^bots: supersede refused' "$T/last-stderr")" "1" "a refused supersede prints one bots: line"
export XDG_STATE_HOME="$T/state"

# ── 8. an untrusted clone with a planted CLI supersedes nothing and runs nothing ──
git clone -q "$T/repo" "$T/untrusted"
git -C "$T/untrusted" config --local core.hooksPath "$T/hooks"
rm "$T/untrusted/.skilled/bin/bots.cjs"
printf '#!/usr/bin/env node\nrequire("node:fs").writeFileSync("%s", "ran");\n' "$T/planted-ran" > "$T/untrusted/.skilled/bin/bots.cjs"
chk "$(amend "$T/untrusted")" "0" "an amend in an untrusted clone exits 0"
chk "$([[ -e "$T/planted-ran" ]] && echo ran || echo blocked)" "blocked" "an untrusted clone's planted CLI does not run"
chk "$([[ -e "$T/bots-shim.log" ]] && echo called || echo unused)" "unused" "a bots command on PATH is never called"

# ── 9. no row started a bot ──
chk "$(find "$T/state" -path '*/records/*' -type f | wc -l | tr -d ' ')" "0" "no row wrote a run record"

echo
echo "post-rewrite-leg: $pass passed, $fail failed"
[[ "$fail" -eq 0 ]]
