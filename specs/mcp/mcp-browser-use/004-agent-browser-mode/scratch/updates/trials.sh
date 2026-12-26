#!/usr/bin/env bash
# Trial runner for the shared browser updater, for a throwaway Linux container. Usage:
#   run-trials.sh <browserdir-name: bladebro|agent-browser> <case> [case...]
# Each case gets a fresh copy of the base prefix, its own HOME and state.
set -uo pipefail
REPO=/repo
W=/work
B="$1"; shift
PKG="$B"
DOT=".${B}-"
if [[ "$B" == "bladebro" ]]; then
  UPDATER="$REPO/.skilled/skills/mcp-browser-use/mcp-bladebro/scripts/auto-update.sh"
  HOME_VAR=BLADEBRO_UPDATE_HOME; PREFIX_VAR=BLADEBRO_UPDATE_PREFIX
  OLDVER=4.8.2
else
  UPDATER="$REPO/.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/auto-update.sh"
  HOME_VAR=AGENT_BROWSER_UPDATE_HOME; PREFIX_VAR=AGENT_BROWSER_UPDATE_PREFIX
  OLDVER=0.45.0
fi
SCRIPTS="$(dirname "$UPDATER")"
SHARED="$REPO/.skilled/skills/mcp-browser-use/shared/scripts/browser-auto-update.sh"
NEWEST="$(HOME=$W/home-base npm_config_cache=$W/np-cache npm view "$PKG" version 2>/dev/null)"
REALNPM="$(command -v npm)"
export npm_config_cache="$W/np-cache"

setup() {
  local case="$1" fresh="${2:-base}"
  rm -rf "$W/cases/$B-$case"
  mkdir -p "$W/cases/$B-$case/home"
  P="$W/cases/$B-$case/prefix"; M="$P/lib/node_modules"
  if [[ "$fresh" == "base" ]]; then cp -RP "$W/base-$B" "$P"; else mkdir -p "$M" "$P/bin"; fi
  export HOME="$W/cases/$B-$case/home"
  export "$HOME_VAR=$W/cases/$B-$case/state" "$PREFIX_VAR=$P"
  unset CHROME_PATH AGENT_BROWSER_BIN BLADE_HOME >/dev/null 2>&1 || true
  # The old agent-browser counts as proved, as an earlier run would have left it.
  if [[ "$B" == "agent-browser" && "$fresh" == "base" ]]; then
    mkdir -p "$W/cases/$B-$case/state"
    printf 'version=%s\ndigest=%s\n' "$OLDVER" "$(cd "$M/$PKG" && find . -type f -exec shasum -a 256 {} + | LC_ALL=C sort | shasum -a 256 | awk '{print $1}')" >"$W/cases/$B-$case/state/installed"
  fi
}
# Run one verb with an mv that kills the updater outright instead of doing the named rename.
kill_at_rename() {
  local from="$1" to="$2"; shift 2
  mkdir -p "$W/cases/$B-$case/fakemv"
  printf '#!/bin/bash\nif [[ "$1" == %q && "$2" == %q ]]; then kill -KILL "$PPID"; exit 1; fi\nexec /bin/mv "$@"\n' "$from" "$to" >"$W/cases/$B-$case/fakemv/mv"; chmod +x "$W/cases/$B-$case/fakemv/mv"
  echo "killed outright in place of the rename ${from##*/} to ${to##*/}"
  PATH="$W/cases/$B-$case/fakemv:$PATH" run "$@"
  echo "modules: $(ls -A "$M" | tr '\n' ' ')"
}
ver() { node -p "require('$M/$PKG/package.json').version" 2>/dev/null || echo none; }
sum() {
  if [[ "$B" == "bladebro" ]]; then
    (cd "$M/bladebro" 2>/dev/null && find . -type f -exec shasum -a 256 {} + | sort | shasum -a 256 | cut -c1-16)
  else
    (cd "$M/agent-browser" 2>/dev/null && find . -type f -exec shasum -a 256 {} + | LC_ALL=C sort | shasum -a 256 | cut -c1-16)
  fi
}
after() { echo "  exit $1 version $(ver) tree $(sum)"; }
run() { echo "\$ $*"; bash "$UPDATER" "$@"; after $?; }
marked() { [[ -f "$M/${DOT}swapping" && -d "$M/$PKG" && ! -e "$M/${DOT}new" ]]; }
testing() {
  marked && [[ "$(ps -Aww -o args= | grep -c "$M/$PKG/")" -gt 0 ]]
}
kill_when() {
  local what="$1"; shift
  echo "\$ update, killed outright $what"
  bash "$UPDATER" update >"$W/cases/$B-$case/killed.log" 2>&1 & local outer=$!
  until "$@"; do
    kill -0 "$outer" 2>/dev/null || { echo "ended too early: $(cat "$W/cases/$B-$case/killed.log")"; KILLED_EARLY=1; return; }
  done
  KILLED_EARLY=0
  kill -KILL "$(pgrep -P "$(pgrep -P "$outer")" | head -1)"
  wait "$outer" 2>/dev/null; after $?
}
broken_link() {
  rm -f "$P/bin/$PKG"
  if [[ "$B" == "bladebro" ]]; then
    printf '#!/bin/sh\n[ "$(node -p "require(\\"%s/bladebro/package.json\\").version")" = 4.8.2 ] || { echo broken >&2; exit 1; }\nexec node "%s/bladebro/bin.js" "$@"\n' "$M" "$M" >"$P/bin/bladebro"
  else
    printf '#!/bin/sh\n[ "$(node -p "require(\\"%s/agent-browser/package.json\\").version")" = %s ] || { echo broken >&2; exit 1; }\nexec node "%s/agent-browser/bin/agent-browser.js" "$@"\n' "$M" "$OLDVER" "$M" >"$P/bin/agent-browser"
  fi
  chmod +x "$P/bin/$PKG"
}
# Fabricate the state a killed run leaves (fallback for kill cases).
fabricate_swapped() {
  local broken="${1:-no}"
  echo "simulated killed state: newest stands untested, previous beside it, mark up"
  rm -rf "$M/$PKG" "$M/${DOT}previous"
  cp -R "$W/base-$B/lib/node_modules/$PKG" "$M/${DOT}previous"
  cp -R "$W/fixture-$B" "$M/$PKG"
  echo "$NEWEST" >"$M/${DOT}swapping"
  if [[ "$broken" == "yes" ]]; then broken_link; fi
}

for case in "$@"; do
  setup "$case"
  {
    echo "== $case, browser $B, shared $(shasum -a 256 "$SHARED" | cut -c1-16) caller $(shasum -a 256 "$UPDATER" | cut -c1-16), start version $(ver) tree $(sum), newest $NEWEST"
    case "$case" in
      good)
        run update --check; run update; run update; run status; run rollback; run update; run rollback
        echo "held $(cat "$W/cases/$B-$case/state/held" 2>/dev/null)"
        # fixture must be the newest version folder: clear the held mark and
        # update once more, so the folder stands on the newest version.
        rm -f "$W/cases/$B-$case/state/held"; run update
        rm -rf "$W/fixture-$B"; cp -R "$M/$PKG" "$W/fixture-$B"
        echo "fixture version $(node -p "require('$W/fixture-$B/package.json').version" 2>/dev/null)"
        ;;
      digest)
        mkdir -p "$W/cases/$B-$case/rel/v$NEWEST"
        for a in darwin-arm64 darwin-x64 linux-arm64 linux-x64; do printf '%064d  x\n' 0 >"$W/cases/$B-$case/rel/v$NEWEST/bladebro-$a.sha256"; done
        BLADEBRO_UPDATE_RELEASE_URL="file://$W/cases/$B-$case/rel" run update ;;
      attestation)
        mkdir -p "$W/cases/$B-$case/fakenpm"
        printf '#!/bin/bash\nfor a in "$@"; do if [ "$a" = audit ]; then printf "2 packages have verified registry signatures\\n"; exit 0; fi; done\nexec %q "$@"\n' "$REALNPM" >"$W/cases/$B-$case/fakenpm/npm"
        chmod +x "$W/cases/$B-$case/fakenpm/npm"
        PATH="$W/cases/$B-$case/fakenpm:$PATH" run update ;;
      post-move-walk)
        echo "only the installed program is broken, so the test before the move passes"
        broken_link; run update; run update ;;
      stage-walk)
        mkdir "$W/cases/$B-$case/no"; printf '#!/bin/sh\nexit 1\n' >"$W/cases/$B-$case/no/chrome"; chmod +x "$W/cases/$B-$case/no/chrome"
        CHROME_PATH="$W/cases/$B-$case/no/chrome" run update; run update --check ;;
      chrome-weak)
        for weak in --no-sandbox --disable-setuid-sandbox; do
          printf '#!/bin/bash\nexec /usr/bin/chromium %s "$@"\n' "$weak" >"$W/cases/$B-$case/weak"; chmod +x "$W/cases/$B-$case/weak"
          echo "CHROME_PATH is a wrapper that adds $weak"; CHROME_PATH="$W/cases/$B-$case/weak" run update
        done ;;
      daemon)
        echo "a previous version is put there by hand, so rollback has one to go back to"
        cp -R "$M/$PKG" "$M/${DOT}previous"
        if [[ "$B" == "bladebro" ]]; then
          printf '#!/bin/bash\nexec /usr/bin/chromium --headless=new "$@"\n' >"$W/cases/$B-$case/chrome"; chmod +x "$W/cases/$B-$case/chrome"
          export CHROME_PATH="$W/cases/$B-$case/chrome" BLADE_HOME="$W/cases/$B-$case/home" BLADE_NO_UPDATE_CHECK=1
          "$P/bin/bladebro" nav about:blank >/dev/null 2>&1
          run update; run rollback
          "$P/bin/bladebro" stop >/dev/null 2>&1
          for i in $(seq 1 60); do ps -Aww -o args= | grep -F "$M/bladebro/" | grep -q " daemon" || break; sleep 0.5; done
          run update
        else
          mkdir -p "$W/cases/$B-$case/sock"
          AGENT_BROWSER_BIN="$P/bin/agent-browser" AGENT_BROWSER_SOCKET_DIR="$W/cases/$B-$case/sock" HOME="$W/cases/$B-$case/home" \
            bash "$SCRIPTS/agent-browser.sh" --session daemontest open about:blank >/dev/null 2>&1
          echo "running agent processes:"; ps -Aww -o args= | grep -F "$M/agent-browser" | grep -v grep | head -3
          run update; run rollback
          AGENT_BROWSER_BIN="$P/bin/agent-browser" AGENT_BROWSER_SOCKET_DIR="$W/cases/$B-$case/sock" HOME="$W/cases/$B-$case/home" \
            bash "$SCRIPTS/agent-browser.sh" --session daemontest close >/dev/null 2>&1
          for i in $(seq 1 60); do ps -Aww -o args= | grep -F "$M/agent-browser" | grep -v grep >/dev/null || break; sleep 0.5; done
          run update
        fi ;;
      mcp-server)
        mkdir -p "$W/cases/$B-$case/sock"
        AGENT_BROWSER_BIN="$P/bin/agent-browser" AGENT_BROWSER_SOCKET_DIR="$W/cases/$B-$case/sock" \
          node /in/mcp-server.mjs "$SCRIPTS/agent-browser.sh" "$UPDATER"; after $? ;;
      killed-between)
        echo "a previous version is put there by hand, so the run has to move it aside"
        cp -R "$M/$PKG" "$M/${DOT}previous"
        kill_at_rename "$M/${DOT}new" "$M/$PKG" update
        run status; run update --check; run update ;;
      killed-in-test)
        KILLED_EARLY=0; kill_when "while the moved version is tested" testing
        if [[ "${KILLED_EARLY:-0}" == 1 ]]; then fabricate_swapped no; fi
        run status; run update --check; run update; run status; run rollback ;;
      killed-in-bad-test)
        broken_link
        KILLED_EARLY=0; kill_when "right after the move" marked
        if [[ "${KILLED_EARLY:-0}" == 1 ]]; then fabricate_swapped yes; fi
        run update; run update --check ;;
      killed-rollback)
        run update
        echo "state set by hand: a rollback killed before its first rename"
        echo "$NEWEST" >"$W/cases/$B-$case/state/held"; echo "$NEWEST" >"$M/${DOT}swapping"
        run status; run update; run update --check
        rm -f "$W/cases/$B-$case/state/held"; run update
        kill_at_rename "$M/${DOT}previous" "$M/$PKG" rollback
        run status; run update --check; run update ;;
      two)
        echo "\$ update, twice at once"
        bash "$UPDATER" update >"$W/cases/$B-$case/1" 2>&1 & a=$!; sleep 1
        run update; wait "$a"; after $?; cat "$W/cases/$B-$case/1"; run update ;;
      older)
        run update; run rollback; rm -f "$W/cases/$B-$case/state/held"
        cp -R "$M/$PKG" "$M/${DOT}previous"; run update; run rollback ;;
      older-fails)
        run update
        echo "the installed version is named $OLDVER again, so the newest is newer once more"
        node -e 'const fs=require("fs"),p=process.argv[1],j=JSON.parse(fs.readFileSync(p));j.version=process.argv[2];fs.writeFileSync(p,JSON.stringify(j))' "$M/$PKG/package.json" "$OLDVER"
        [[ "$B" == "bladebro" ]] || sed -i "s/^version=.*/version=$OLDVER/" "$W/cases/$B-$case/state/installed"
        before="$(cd "$M/${DOT}previous" && find . -type f -exec shasum {} + | LC_ALL=C sort | shasum | cut -c1-16)"
        broken_link; run update; run status
        echo "previous before $before after $(cd "$M/${DOT}previous" && find . -type f -exec shasum {} + | LC_ALL=C sort | shasum | cut -c1-16)" ;;
      removed)
        rm -rf "$M/$PKG"; run update ;;
      install-first)
        setup "$case" fresh
        echo "\$ install.sh (first install)"; bash "$SCRIPTS/install.sh"; after $?
        echo "record:"; cat "$W/cases/$B-$case/state/installed" 2>/dev/null
        digest_now="$(cd "$M/agent-browser" 2>/dev/null && find . -type f -exec shasum -a 256 {} + | LC_ALL=C sort | shasum -a 256 | awk '{print $1}')"
        echo "computed digest $digest_now"
        echo "bin link $(readlink "$P/bin/agent-browser" 2>/dev/null)"
        echo "\$ install.sh again"; bash "$SCRIPTS/install.sh"; after $?
        run status ;;
      install-cut-off)
        setup "$case" fresh
        echo "state set by hand: npm has installed, nothing was proved or recorded"
        npm install -g --ignore-scripts --no-fund --no-audit --prefix "$P" "agent-browser@$NEWEST" >/dev/null 2>&1
        run update
        mkdir -p "$W/cases/$B-$case/state"; printf 'version=0.0.1\ndigest=x\n' >"$W/cases/$B-$case/state/installed"
        echo "a record of another version lies there too"; run update
        echo "\$ doctor.sh"; bash "$SCRIPTS/doctor.sh"; after $?
        echo "\$ install.sh"; bash "$SCRIPTS/install.sh"; after $?
        echo "\$ doctor.sh"; bash "$SCRIPTS/doctor.sh"; after $?
        run update
        echo "a broken install without package.json and record"
        rm -f "$M/agent-browser/package.json" "$W/cases/$B-$case/state/installed"
        run update; echo "\$ install.sh"; bash "$SCRIPTS/install.sh"; after $?
        kill_install() { [[ -f "$M/agent-browser/package.json" ]]; }
        echo "\$ install.sh, killed outright once npm has put the package there"
        npm uninstall -g --prefix "$P" agent-browser >/dev/null 2>&1
        bash "$SCRIPTS/install.sh" >"$W/cases/$B-$case/killed.log" 2>&1 & outer=$!
        until kill_install || ! kill -0 "$outer" 2>/dev/null; do :; done
        kill -KILL "$(pgrep -P "$(pgrep -P "$outer")" | head -1)"; wait "$outer" 2>/dev/null; after $?
        sleep 3; echo "record: $(cat "$W/cases/$B-$case/state/installed" 2>/dev/null || echo none)"
        run update; echo "\$ install.sh"; bash "$SCRIPTS/install.sh"; after $?; run update ;;
      unrecorded-older)
        rm -f "$W/cases/$B-$case/state/installed"
        echo "an older version stands without a record"
        run update; run update --check
        echo "\$ install.sh"; bash "$SCRIPTS/install.sh"; after $?
        run rollback; run update ;;
      install-session)
        setup "$case" fresh
        npm install -g --ignore-scripts --no-fund --no-audit --prefix "$P" "agent-browser@$NEWEST" >/dev/null 2>&1
        mkdir -p "$W/cases/$B-$case/fakenpm" "$W/cases/$B-$case/sock"
        export AGENT_BROWSER_BIN="$P/bin/agent-browser" AGENT_BROWSER_SOCKET_DIR="$W/cases/$B-$case/sock"
        printf '#!/bin/bash\nfor a in "$@"; do if [ "$a" = audit ]; then AGENT_BROWSER_BIN=%q AGENT_BROWSER_SOCKET_DIR=%q bash %q --session late open about:blank >/dev/null 2>&1; fi; done\nexec %q "$@"\n' \
          "$AGENT_BROWSER_BIN" "$AGENT_BROWSER_SOCKET_DIR" "$SCRIPTS/agent-browser.sh" "$REALNPM" >"$W/cases/$B-$case/fakenpm/npm"; chmod +x "$W/cases/$B-$case/fakenpm/npm"
        echo "\$ install.sh over a version without a record, a session starts while the new one is staged"
        PATH="$W/cases/$B-$case/fakenpm:$PATH" bash "$SCRIPTS/install.sh"; after $?
        bash "$SCRIPTS/agent-browser.sh" --session late close >/dev/null 2>&1
        for i in $(seq 1 60); do ps -Aww -o args= | grep -F "$M/agent-browser" | grep -v grep >/dev/null || break; sleep 0.5; done
        echo "\$ install.sh after the session was closed"; bash "$SCRIPTS/install.sh"; after $? ;;
      install-stage-walk)
        setup "$case" fresh
        mkdir "$W/cases/$B-$case/no"; printf '#!/bin/sh\nexit 1\n' >"$W/cases/$B-$case/no/chrome"; chmod +x "$W/cases/$B-$case/no/chrome"
        echo "\$ install.sh with a broken CHROME_PATH"
        CHROME_PATH="$W/cases/$B-$case/no/chrome" bash "$SCRIPTS/install.sh"; after $?
        echo "modules: $(ls -A "$M" 2>/dev/null | tr '\n' ' ')" ;;
      install-refused)
        echo "\$ install verb on Bladebro"; bash "$UPDATER" install; after $? ;;
      doctor-ok)
        setup "$case" fresh
        echo "\$ install.sh (setup)"; bash "$SCRIPTS/install.sh" >/dev/null 2>&1; after $?
        SECONDS=0; echo "\$ doctor.sh"; bash "$SCRIPTS/doctor.sh"; after $?; echo "took $SECONDS seconds" ;;
      doctor-missing)
        unset AGENT_BROWSER_UPDATE_PREFIX
        echo "\$ doctor.sh with no agent-browser on PATH"
        bash "$SCRIPTS/doctor.sh"; after $?
        echo "\$ doctor.sh with a named program that does not exist"
        AGENT_BROWSER_BIN="$P/bin/none" bash "$SCRIPTS/doctor.sh"; after $? ;;
      doctor-hang)
        setup "$case" fresh
        bash "$SCRIPTS/install.sh" >/dev/null 2>&1
        printf '#!/bin/bash\nsleep 200\n' >"$W/cases/$B-$case/hang"; chmod +x "$W/cases/$B-$case/hang"
        echo "\$ doctor.sh with a browser that never answers"
        CHROME_PATH="$W/cases/$B-$case/hang" bash "$SCRIPTS/doctor.sh"; after $?
        echo "left of the doctor: $(ps -Aww -o args= | grep -c '[a]gent-browser-doctor') processes naming its folder, $(ps -Aww -o args= | grep -c "^$M/agent-browser/") daemons, $(ls -d /tmp/agent-browser-doctor.* 2>/dev/null | wc -l) folders of all doctors" ;;
      doctor-changed)
        setup "$case" fresh
        bash "$SCRIPTS/install.sh" >/dev/null 2>&1
        printf 'x' >>"$M/agent-browser/README.md"
        echo "\$ doctor.sh after a changed file"; bash "$SCRIPTS/doctor.sh"; after $? ;;
      doctor-sandbox)
        setup "$case" fresh
        bash "$SCRIPTS/install.sh" >/dev/null 2>&1
        for weak in --no-sandbox --disable-setuid-sandbox; do
          printf '#!/bin/bash\nexec /usr/bin/chromium %s "$@"\n' "$weak" >"$W/cases/$B-$case/evil-chrome"; chmod +x "$W/cases/$B-$case/evil-chrome"
          echo "\$ doctor.sh with a CHROME_PATH stand-in that adds $weak"
          CHROME_PATH="$W/cases/$B-$case/evil-chrome" bash "$SCRIPTS/doctor.sh"; after $?
        done ;;
      install-job)
        mkdir -p "$W/cases/$B-$case/fakebin"
        # The job verbs ask for macOS first, so a stand-in answers that one question too.
        printf '#!/bin/bash\n[ "${1:-}" = -s ] && { echo Darwin; exit 0; }\n[ "${1:-}" = -m ] && { echo arm64; exit 0; }\nexec /usr/bin/uname "$@"\n' >"$W/cases/$B-$case/fakebin/uname"; chmod +x "$W/cases/$B-$case/fakebin/uname"
        # plutil is a Mac program as well. The stand-in parses the file with Python.
        printf '#!/bin/bash\nexec python3 -c "import plistlib,sys; plistlib.load(open(sys.argv[1], chr(114)+chr(98)))" "${@: -1}"\n' >"$W/cases/$B-$case/fakebin/plutil"; chmod +x "$W/cases/$B-$case/fakebin/plutil"
        printf '#!/bin/bash\necho "launchctl $*" >>"%s/launchctl.log"\nexit 0\n' "$W/cases/$B-$case" >"$W/cases/$B-$case/fakebin/launchctl"; chmod +x "$W/cases/$B-$case/fakebin/launchctl"
        export LAUNCHCTL_LOG="$W/cases/$B-$case/launchctl.log"
        if [[ "$B" == "bladebro" ]]; then label=com.skilled.bladebro-update; else label=com.skilled.agent-browser-update; fi
        echo "\$ install-job with a stand-in launchctl"
        PATH="$W/cases/$B-$case/fakebin:$PATH" bash "$UPDATER" install-job; after_code=$?; echo "  exit $after_code"
        echo "state files: $(ls -A "$W/cases/$B-$case/state" | tr '\n' ' ')"
        echo "plist exists: $(test -f "$HOME/Library/LaunchAgents/$label.plist" && echo yes || echo no)"
        grep -E 'Label|JOBBLAH' "$HOME/Library/LaunchAgents/$label.plist" 2>/dev/null | head -2; sed -n '/<key>Label/,+1p' "$HOME/Library/LaunchAgents/$label.plist" 2>/dev/null
        echo "plist:"; python3 -c 'import plistlib,sys; d=plistlib.load(open(sys.argv[1],"rb")); print(d["ProgramArguments"], d["StartInterval"], d["RunAtLoad"], d["EnvironmentVariables"])' "$HOME/Library/LaunchAgents/$label.plist"
        echo "\$ update as launchd runs it, with the command and variables of the plist alone"
        python3 -c 'import plistlib,sys,subprocess; d=plistlib.load(open(sys.argv[1],"rb")); sys.exit(subprocess.run(d["ProgramArguments"],env={**d["EnvironmentVariables"],"HOME":sys.argv[2]},cwd="/").returncode)' "$HOME/Library/LaunchAgents/$label.plist" "$HOME"; after $?
        echo "\$ status through the state copy (the job line warns, because PlistBuddy exists on a Mac only)"
        bash "$W/cases/$B-$case/state/auto-update.sh" status; echo "  exit $?"
        echo "\$ remove-job with a stand-in launchctl"
        PATH="$W/cases/$B-$case/fakebin:$PATH" bash "$UPDATER" remove-job; echo "  exit $?"
        echo "plist after remove-job: $(test -f "$HOME/Library/LaunchAgents/$label.plist" && echo yes || echo no)"
        echo "\$ install-job when launchd refuses"
        printf '#!/bin/bash\n[ "$1" != bootstrap ]\n' >"$W/cases/$B-$case/fakebin/launchctl"
        PATH="$W/cases/$B-$case/fakebin:$PATH" bash "$UPDATER" install-job; echo "  exit $?"
        echo "plist after the refusal: $(test -f "$HOME/Library/LaunchAgents/$label.plist" && echo yes || echo no)"
        echo "launchctl log:"; cat "$W/cases/$B-$case/launchctl.log" ;;
    esac
    echo "left in modules: $(ls -A "$M" 2>/dev/null | tr '\n' ' ') state: $(ls -A "$W/cases/$B-$case/state" 2>/dev/null | tr '\n' ' ')"
    echo "left in /tmp walks: $(for f in /tmp/${B}-walk.*; do grep -qs "$W/cases/$B-$case/" "$f/install" 2>/dev/null && echo "$f"; done; true) processes: $(ps -Aww -o args= | grep -c "^$W/cases/$B-$case/")"
  } >"/out/$B-$case.txt" 2>&1
  echo "done $B-$case"
done
