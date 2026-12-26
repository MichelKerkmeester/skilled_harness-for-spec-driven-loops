#!/bin/bash
# Builds both old installs, then runs the cases side by side.
set -uo pipefail
export HOME=/work/home-base npm_config_cache=/work/np-cache AGENT_BROWSER_NO_VERSION_CHECK=1
mkdir -p "$HOME" "$npm_config_cache" /work/cases
base() { npm install -g --ignore-scripts --no-fund --no-audit --prefix "/work/base-$1" "$1@$2" >/out/base-$1.log 2>&1; }
base bladebro 4.8.2 & base agent-browser 0.45.0 & wait
P=/work/base-agent-browser; PATH="$P/bin:$PATH" npm_config_prefix=$P $P/bin/agent-browser --version
ls -l $P/bin /work/base-bladebro/bin; cat /out/base-*.log
one() { timeout 420 bash /in/trials.sh "$1" "$2" || echo "TIMEOUT OR FAIL $1 $2"; }
export -f one
one bladebro good & one agent-browser good & wait
{ for c in digest post-move-walk stage-walk daemon killed-between killed-in-test killed-in-bad-test killed-rollback two older older-fails chrome-weak removed install-refused install-job; do echo bladebro $c; done
  for c in attestation post-move-walk stage-walk daemon mcp-server killed-between killed-in-test killed-in-bad-test killed-rollback two older older-fails chrome-weak removed install-first install-session unrecorded-older install-cut-off install-stage-walk doctor-ok doctor-missing doctor-changed doctor-sandbox doctor-hang install-job; do echo agent-browser $c; done; } |
  xargs -P 4 -L 1 bash -c 'one "$0" "$1"'
echo ALL-ENDED
