#!/bin/bash
# Shows what a hard kill leaves in the profile and whether a fresh volume passes by itself.
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd -P); I=/Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-skilled-bots
image=${1:?image}; rt=${2:-$I/runtime}; bad=0; vols=()
trap 'for v in "${vols[@]}"; do docker volume rm -f "$v" >/dev/null; done' EXIT
one() { docker run --rm --name "sw-lock-$2" --cap-drop ALL --security-opt no-new-privileges:true --security-opt "seccomp=$I/docker/seccomp.json" \
  --memory 2g --shm-size 1g -v "$1":/srv/bots/state -v "$rt":/rt:ro -v "$here":/in:ro --entrypoint /usr/bin/tini "$image" -- node /in/browser-trials.mts "$2"; local c=$?; [ $c = 0 ] || bad=1; echo "== $2 exit $c"; }
look() { docker run --rm --network none -v "$1":/s:ro --entrypoint /bin/sh "$image" -c 'ls -la /s/trialbot/browser | grep -E "Singleton|DevTools" || echo "no Singleton file"'; }
for set in ${SETS:-"attacks,login,again" "login,again"}; do
  v=sw-lock-$$-${#vols[@]}; docker volume create "$v" >/dev/null; vols+=("$v"); echo "#### fresh volume: $set"
  for m in ${set//,/ }; do one "$v" "$m"; look "$v"; done
done
exit $bad
