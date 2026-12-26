#!/usr/bin/env bash
# Real trial of the updater. Each case has its own copy of a 4.8.2 install and
# its own state folder, so the install of this machine is never touched.
# Usage: trial.sh <folder with a base install> <updater> <case>
set -uo pipefail
T="$1"; S="$2"; case="$3"; P="$T/$case/prefix"; M="$P/lib/node_modules"
[[ ! -e "$T/$case" ]] || { echo "$T/$case exists already"; exit 1; }
mkdir -p "$T/$case"; cp -R "$T/base" "$P"
export BLADEBRO_UPDATE_HOME="$T/$case/state" BLADEBRO_UPDATE_PREFIX="$P"
ver() { node -p "require('$M/bladebro/package.json').version" 2>/dev/null || echo none; }
sum() { (cd "$M/bladebro" 2>/dev/null && find . -type f -exec shasum -a 256 {} + | sort | shasum -a 256 | cut -c1-16); }
after() { echo "  exit $1 version $(ver) tree $(sum)"; }
run() { echo "\$ $*"; bash "$S" "$@"; after $?; }
# Start an update and stop it outright at a chosen moment.
kill_when() {
  local what="$1"; shift
  echo "\$ update, killed outright $what"
  bash "$S" update >"$T/$case/killed.log" 2>&1 & local outer=$!
  until "$@"; do kill -0 "$outer" 2>/dev/null || { echo "ended too early: $(cat "$T/$case/killed.log")"; return; }; done
  # The run holds its lock through a parent, and only the run itself is killed.
  kill -KILL "$(pgrep -P "$(pgrep -P "$outer")" | head -1)"
  wait "$outer" 2>/dev/null; after $?
}
marked() { [[ -f "$M/.bladebro-swapping" && -d "$M/bladebro" && ! -e "$M/.bladebro-new" ]]; }
testing() { marked && [[ "$(ps -Aww -o args= | grep -c "^$M/bladebro/.* daemon$")" -gt 0 ]]; }
broken_link() {
  rm "$P/bin/bladebro"
  printf '#!/bin/sh\n[ "$(node -p "require(\\"%s/bladebro/package.json\\").version")" = 4.8.2 ] || { echo broken >&2; exit 1; }\nexec node "%s/bladebro/bin.js" "$@"\n' "$M" "$M" >"$P/bin/bladebro"
  chmod +x "$P/bin/bladebro"
}
echo "== $case, updater $(shasum -a 256 "$S" | cut -c1-16), start version $(ver) tree $(sum)"
case "$case" in
  good) run update --check; run update; run update; run status; run rollback; run update; run rollback; echo "held $(cat "$BLADEBRO_UPDATE_HOME/held")" ;;
  digest) mkdir -p "$T/$case/rel/v4.11.0"
    for a in darwin-arm64 linux-arm64 linux-x64; do printf '%064d  x\n' 0 >"$T/$case/rel/v4.11.0/bladebro-$a.sha256"; done
    BLADEBRO_UPDATE_RELEASE_URL="file://$T/$case/rel" run update ;;
  walk) broken_link; run update; run update ;;
  stage-walk) mkdir "$T/$case/no"; printf '#!/bin/sh\nexit 1\n' >"$T/$case/no/chrome"; chmod +x "$T/$case/no/chrome"
    CHROME_PATH="$T/$case/no/chrome" run update; run update --check ;;
  daemon) printf '#!/bin/bash\nexec "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new "$@"\n' >"$T/$case/chrome"; chmod +x "$T/$case/chrome"
    export CHROME_PATH="$T/$case/chrome" BLADE_HOME="$T/$case/home" BLADE_NO_UPDATE_CHECK=1
    "$P/bin/bladebro" nav about:blank >/dev/null; run update; run rollback; "$P/bin/bladebro" stop; sleep 1; run update ;;
  killed-between) echo 4.11.0 >"$M/.bladebro-swapping"; mv "$M/bladebro" "$M/.bladebro-previous"; run status; run update --check ;;
  killed-in-test) kill_when "while the moved version is tested" testing; run status; run update --check; run update; run status; run rollback ;;
  killed-in-bad-test) broken_link; kill_when "right after the move" marked; run update; run update --check ;;
  killed-rollback) run update; echo "\$ rollback, killed before its first rename"; echo 4.11.0 >"$BLADEBRO_UPDATE_HOME/held"; echo 4.11.0 >"$M/.bladebro-swapping"; run status; run update; run update --check ;;
  two) echo "\$ update, twice at once"; bash "$S" update >"$T/$case/1" 2>&1 & a=$!; sleep 1; bash "$S" update; after $?; wait "$a"; after $?; cat "$T/$case/1"; run update ;;
  older) run update; run rollback; rm "$BLADEBRO_UPDATE_HOME/held"; cp -R "$M/bladebro" "$M/.bladebro-previous"; run update; run rollback ;;
  removed) rm -rf "$M/bladebro"; run update ;;
esac
echo "left in modules: $(ls -A "$M" | tr '\n' ' ') state: $(ls -A "$BLADEBRO_UPDATE_HOME" 2>/dev/null | tr '\n' ' ')"
echo "left in /tmp: $(for f in /tmp/bladebro-walk.*; do grep -qs "$T/$case/" "$f/install" && echo "$f"; done; true) processes: $(ps -Aww -o args= | grep -c "^$T/$case/")"
